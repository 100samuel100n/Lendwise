import { Injectable } from '@nestjs/common';
import { COUNTRY_BY_CODE } from '@lending/shared';
import { generateSchedule } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { LedgerService } from '../accounting/ledger.service';
import { TreasuryService } from '../treasury/treasury.service';
import { ProductsService } from '../products/products.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { CustomersService } from '../customers/customers.service';
import { PAYMENT_RAIL, PaymentRailPort, RAILS_BY_COUNTRY } from '../../integrations/adapters';
import { priceLoan } from '../products/pricing';
import { persistSchedule } from '../loan-servicing/schedule.util';
import { DomainError, forbidden, notFound, num, today, toDate } from '../../common/http';
import { referenceCode, sha256Hex } from '../../infrastructure/encryption/envelope';
import { postDisbursement, postFeeCharge, postFxRealization } from '@lending/engine';
import { Inject } from '@nestjs/common';
import type { AuthContext, RequestMeta } from '../../common/types';

@Injectable()
export class OriginationService {
  constructor(
    private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly outbox: OutboxService, private readonly policy: PolicyService, private readonly twoPerson: TwoPersonService,
    private readonly ledger: LedgerService, private readonly treasury: TreasuryService, private readonly products: ProductsService, private readonly notify: NotificationService, private readonly rt: RealtimePublisher,
    private readonly customers: CustomersService, @Inject(PAYMENT_RAIL) private readonly rail: PaymentRailPort,
  ) {}

  // ------------------------------------------------------------------ customer accepts the offer
  async acceptOffer(auth: AuthContext, meta: RequestMeta, applicationId: string, signatureId: string) {
    const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId: auth.customerId } });
    if (!app) throw notFound('Application');
    if (app.status !== 'OFFER_ISSUED') throw new DomainError('NO_OPEN_OFFER', 'There is no open offer', 409);
    if (app.expiresAt && app.expiresAt < new Date()) { await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'EXPIRED' } }); throw new DomainError('OFFER_EXPIRED', 'This offer has expired', 410); }
    const sig = await this.prisma.agreementSignature.findFirst({ where: { id: signatureId, signerUserId: auth.user.id, document: { applicationId, type: 'LOAN_AGREEMENT', customerId: auth.customerId } } });
    if (!sig) throw new DomainError('AGREEMENT_NOT_SIGNED', 'Please sign the loan agreement to accept', 422);
    await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status: 'OFFER_ACCEPTED' } }), this.prisma.applicationEvent.create({ data: { applicationId, kind: 'OFFER_ACCEPTED', fromStatus: 'OFFER_ISSUED', toStatus: 'OFFER_ACCEPTED', actorType: 'CUSTOMER', actorId: auth.user.id, detail: { signatureId } } })]);
    await this.audit.record({ event: 'OFFER_ACCEPTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: applicationId, action: 'ACCEPT', details: { signatureId } });
    return this.checkReadiness(applicationId);
  }
  async declineOffer(auth: AuthContext, meta: RequestMeta, applicationId: string) {
    const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId: auth.customerId, status: 'OFFER_ISSUED' } });
    if (!app) throw notFound('Offer');
    await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'WITHDRAWN', withdrawnReason: 'OFFER_DECLINED' } });
    await this.audit.record({ event: 'OFFER_DECLINED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: applicationId, action: 'UPDATE' });
  }

  // ------------------------------------------------------------------ readiness gate (conditions, KYC, bank, security, guarantors)
  async checkReadiness(applicationId: string) {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: true } });
    if (!['OFFER_ACCEPTED', 'CONDITIONS_PENDING'].includes(app.status)) return { ready: false, blockers: ['Application is not awaiting disbursement'], status: app.status };
    const blockers: string[] = [];
    const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
    const conds = ((dec?.conditions as { code: string; description: string; satisfiedAt?: string }[] | null) ?? []).filter((c) => !c.satisfiedAt);
    conds.forEach((c) => blockers.push(`Condition outstanding: ${c.description}`));
    if (app.customer.identityStatus !== 'VERIFIED') blockers.push('Identity not verified');
    const answer = await this.prisma.applicationAnswer.findUnique({ where: { applicationId_stepKey: { applicationId, stepKey: 'FINANCIAL_PROFILE' } } });
    const bankId = (answer?.data as any)?.bank?.bankAccountId as string | undefined;
    const bank = bankId ? await this.prisma.bankAccount.findFirst({ where: { id: bankId, customerId: app.customerId } }) : await this.prisma.bankAccount.findFirst({ where: { customerId: app.customerId, status: 'VERIFIED' }, orderBy: { createdAt: 'desc' } });
    if (!bank) blockers.push('No payout bank account');
    else { if (bank.status !== 'VERIFIED') blockers.push('Payout bank account not verified'); if (bank.cooldownUntil && bank.cooldownUntil > new Date()) blockers.push(`Payout account cooling-off until ${bank.cooldownUntil.toISOString().slice(0, 16)}`); }
    const cfg = await this.products.configByVersion(app.productVersionId);
    if (cfg.secured) { const liens = await this.prisma.collateralLien.count({ where: { applicationId, registeredAt: { not: null } } }); if (!liens) blockers.push('Security not yet registered'); }
    const gs = await this.prisma.guarantor.count({ where: { applicationId, status: { notIn: ['VERIFIED'] } } });
    if (gs) blockers.push('Guarantor not yet verified');
    const status = blockers.length ? 'CONDITIONS_PENDING' : 'READY_FOR_DISBURSEMENT';
    if (status !== app.status) {
      await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status } }), this.prisma.applicationEvent.create({ data: { applicationId, kind: status, fromStatus: app.status, toStatus: status, actorType: 'SYSTEM' } })]);
      await this.rt.toUser(app.customer.userId, 'application_status', { applicationId, status });
    }
    if (!blockers.length) await this.createDisbursementPlan(applicationId, bank!.id);
    return { ready: !blockers.length, blockers, status };
  }

  async satisfyCondition(auth: AuthContext, meta: RequestMeta, applicationId: string, code: string) {
    this.policy.assert(auth, 'application:conditional_offer');
    const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
    if (!dec) throw notFound('Decision');
    const conds = ((dec.conditions as any[]) ?? []).map((c) => (c.code === code ? { ...c, satisfiedAt: new Date().toISOString(), satisfiedBy: auth.user.id } : c));
    // decisions are append-only: record satisfaction as an event rather than mutating the decision row
    await this.prisma.applicationEvent.create({ data: { applicationId, kind: 'CONDITION_SATISFIED', actorType: 'STAFF', actorId: auth.user.id, detail: { code } } });
    await this.audit.record({ event: 'CONDITION_SATISFIED', ...this.audit.fromAuth(auth, meta), resource: 'application', resourceId: applicationId, action: 'UPDATE', details: { code } });
    void conds;
    return this.checkReadiness(applicationId);
  }

  // ------------------------------------------------------------------ plan: loan (pending activation) + disbursement
  async createDisbursementPlan(applicationId: string, bankAccountId: string) {
    const existing = await this.prisma.loan.findUnique({ where: { applicationId } });
    if (existing) return existing;
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: true } });
    const cfg = await this.products.configByVersion(app.productVersionId);
    const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
    if (!dec) throw new DomainError('NO_DECISION', 'No approval on record', 409);
    const profile = await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId ?? '' } });
    const c = COUNTRY_BY_CODE[app.country];
    const principal = num(dec.approvedAmountMinor ?? app.amountMinor);
    const term = dec.approvedTermPeriods ?? app.termPeriods;
    const rate = dec.approvedRatePct ? dec.approvedRatePct.toNumber() : (await this.products.rateFor(app.productId, cfg, undefined, principal, term)).ratePct;
    const { quote, fees } = priceLoan({ cfg, principalMinor: principal, termPeriods: term, frequency: app.frequency as any, annualRatePct: rate, startDate: today(), aprConvention: (profile?.aprConvention as any) ?? c.aprConvention, dayCount: (profile?.dayCount as any) ?? c.defaultDayCount });
    const entity = await this.ledger.defaultEntity(app.country);
    const bank = await this.prisma.bankAccount.findUniqueOrThrow({ where: { id: bankAccountId } });
    const loanPrincipal = principal + fees.financedMinor;
    return this.prisma.$transaction(async (tx) => {
      const loanId = crypto.randomUUID();
      const src = await this.treasury.reserve(tx, { loanId, amountMinor: principal - fees.upfrontDeductedMinor, currency: app.currency, country: app.country, category: app.product.category });
      const loan = await tx.loan.create({ data: { id: loanId, loanNumber: referenceCode('LN'), customerId: app.customerId, businessId: app.businessId, applicationId, productId: app.productId, productVersionId: app.productVersionId, legalEntityId: entity.id, fundingSourceId: src.id, country: app.country, region: app.region, currency: app.currency, originalPrincipalMinor: BigInt(loanPrincipal), outstandingPrincipalMinor: 0n, annualRatePct: rate, rateType: cfg.rateType, aprPct: quote.aprDisplay, aprConvention: (profile?.aprConvention as string) ?? c.aprConvention, interestMethod: cfg.interestMethod, dayCount: (profile?.dayCount as string) ?? c.defaultDayCount, frequency: app.frequency, termPeriods: term, allocationPolicy: { order: cfg.allocationOrder, allowPrepayment: cfg.earlyRepayment.allowed, overpayment: 'UNAPPLIED', prepaymentEffect: 'REDUCE_INSTALLMENT' } as any, delinquencyPolicy: cfg.delinquencyPolicy as any, earlyRepayment: { ...cfg.earlyRepayment, lateFee: cfg.lateFee, taxRatePct: cfg.taxRatePct ?? 0, fees: cfg.fees } as any } });
      const d = await tx.disbursement.create({ data: { reference: referenceCode('DSB'), loanId, applicationId, beneficiaryAccountId: bankAccountId, amountMinor: BigInt(principal), netAmountMinor: BigInt(principal - fees.upfrontDeductedMinor), currency: app.currency, settlementCurrency: bank.currency, fundingSourceId: src.id, status: 'PENDING_CHECKS', loanApprovedAt: dec.createdAt, agreementAcceptedAt: new Date() } });
      await tx.loan.update({ where: { id: loanId }, data: { disbursementId: d.id } });
      await this.audit.record({ event: 'DISBURSEMENT_PLANNED', actorType: 'SYSTEM', customerId: app.customerId, resource: 'disbursement', resourceId: d.id, action: 'CREATE', details: { loanId, principal } }, tx);
      return loan;
    });
  }

  // ------------------------------------------------------------------ finance workflow: checks → authorize → execute → settle
  queue(status?: string) {
    return this.prisma.disbursement.findMany({ where: status ? { status: status as any } : { status: { in: ['PENDING_CHECKS', 'PENDING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED'] } }, orderBy: { createdAt: 'asc' }, include: { beneficiary: { select: { holderName: true, accountLast4: true, bankName: true, status: true, cooldownUntil: true, currency: true } } }, take: 200 })
      .then((rows) => rows.map((d) => ({ ...d, amountMinor: num(d.amountMinor), netAmountMinor: num(d.netAmountMinor), fxRate: d.fxRate?.toString() ?? null })));
  }

  /** Re-evaluates gate steps 1–4 from source data (never trusts earlier timestamps). */
  async runChecks(auth: AuthContext, meta: RequestMeta, id: string) {
    const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id }, include: { beneficiary: true } });
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId } });
    const sig = await this.prisma.agreementSignature.findFirst({ where: { document: { applicationId: d.applicationId, type: 'LOAN_AGREEMENT' } } });
    const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: app.customerId } });
    const problems: string[] = [];
    if (!['READY_FOR_DISBURSEMENT'].includes(app.status)) problems.push('Application is not ready for disbursement');
    if (!sig) problems.push('Signed agreement missing');
    if (d.beneficiary.status !== 'VERIFIED') problems.push('Beneficiary account not verified');
    if (d.beneficiary.cooldownUntil && d.beneficiary.cooldownUntil > new Date()) problems.push('Beneficiary account in cooling-off period');
    if (customer.identityStatus !== 'VERIFIED') problems.push('Customer identity not verified');
    const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
    if (!profile) problems.push('Market is not active (kill switch or expired permission)');
    const openAlert = await this.prisma.screeningResult.count({ where: { applicationId: d.applicationId, status: 'ALERT' } });
    if (openAlert) problems.push('Unresolved screening alert');
    const ok = problems.length === 0;
    await this.prisma.disbursement.update({ where: { id }, data: { status: ok ? 'PENDING_AUTHORIZATION' : 'PENDING_CHECKS', conditionsSatisfiedAt: ok ? new Date() : null, beneficiaryVerifiedAt: ok ? new Date() : null, agreementAcceptedAt: sig ? sig.signedAt : null } });
    await this.audit.record({ event: 'DISBURSEMENT_CHECKS_RUN', ...this.audit.fromAuth(auth, meta), resource: 'disbursement', resourceId: id, action: 'VERIFY', details: { ok, problems } });
    return { ok, problems };
  }

  private async highValueThreshold(currency: string): Promise<number | null> {
    const s = await this.prisma.systemSetting.findUnique({ where: { key: 'disbursement.highValueThresholds' } });
    const v = (s?.value as Record<string, number> | undefined)?.[currency];
    return v ?? null;
  }

  async authorize(auth: AuthContext, meta: RequestMeta, id: string) {
    const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
    if (d.status !== 'PENDING_AUTHORIZATION') throw new DomainError('INVALID_STATE', 'Disbursement is not awaiting authorization', 409);
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId }, include: { product: true } });
    this.policy.assert(auth, 'disbursement:authorize', { country: app.country });
    await this.policy.assertSegregation('application', d.applicationId, auth.user.id, 'DISBURSE_AUTHORIZE');
    const threshold = await this.highValueThreshold(d.currency);
    let twoPersonId: string | undefined;
    if (threshold !== null && num(d.amountMinor) >= threshold) {
      this.policy.assert(auth, 'disbursement:high_value_authorize');
      const payload = { disbursementId: id, amountMinor: num(d.amountMinor), currency: d.currency };
      try { twoPersonId = await this.twoPerson.consume(auth.user.id, 'HIGH_VALUE_DISBURSEMENT', 'disbursement', id, payload); }
      catch (e) { if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e; const r = await this.twoPerson.request(auth, { action: 'HIGH_VALUE_DISBURSEMENT', resourceType: 'disbursement', resourceId: id, payload }); return { pendingApproval: true, approvalRequestId: r.id }; }
    }
    const beneficiary = await this.customers.decryptBank(d.beneficiaryAccountId);
    const instructionHash = sha256Hex(JSON.stringify({ ref: d.reference, amt: num(d.netAmountMinor), cur: d.settlementCurrency, to: sha256Hex(beneficiary.account) }));
    await this.prisma.disbursement.update({ where: { id }, data: { status: 'AUTHORIZED', authorizedAt: new Date(), authorizedBy: auth.user.id, twoPersonRequestId: twoPersonId, instructionRecordedAt: new Date(), instructionHash } });
    await this.audit.record({ event: 'DUTY_DISBURSE_AUTHORIZE', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: d.applicationId, action: 'DISBURSE_AUTHORIZE', details: { disbursementId: id, instructionHash, highValue: !!twoPersonId } });
    return { pendingApproval: false };
  }

  /** The executor must be a DIFFERENT person from the authorizer. Payee details are decrypted only here, in memory. */
  async execute(auth: AuthContext, meta: RequestMeta, id: string) {
    const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id }, include: { beneficiary: true } });
    if (d.status !== 'AUTHORIZED') throw new DomainError('INVALID_STATE', 'Disbursement is not authorized', 409);
    this.policy.assert(auth, 'disbursement:execute');
    if (d.authorizedBy === auth.user.id) throw forbidden('The person who authorized cannot execute the payout', 'SEGREGATION_OF_DUTIES');
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId } });
    const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
    if (!profile) throw new DomainError('MARKET_INACTIVE', 'Market is not active', 409);
    const rails = RAILS_BY_COUNTRY[app.country] ?? [];
    const allowed = profile.allowedDisbursementRails.length ? profile.allowedDisbursementRails : rails;
    const rail = allowed[0];
    if (!rail) throw new DomainError('NO_RAIL', 'No payment rail configured for this market', 422);
    const acct = await this.customers.decryptBank(d.beneficiaryAccountId);
    const r = await this.rail.submitCredit({ reference: d.reference, amountMinor: num(d.netAmountMinor), currency: d.settlementCurrency, rail, beneficiary: { name: d.beneficiary.holderName, account: acct.account, routing: acct.routing, country: d.beneficiary.country }, idempotencyKey: d.id });
    if (r.status === 'REJECTED') { await this.prisma.disbursement.update({ where: { id }, data: { status: 'FAILED', failureReason: r.reason ?? 'rail rejected' } }); throw new DomainError('RAIL_REJECTED', 'The payment rail rejected the instruction', 422); }
    await this.prisma.disbursement.update({ where: { id }, data: { status: 'SUBMITTED', executedBy: auth.user.id, rail, railReference: r.railReference } });
    await this.audit.record({ event: 'DISBURSEMENT_SUBMITTED', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'disbursement', resourceId: id, action: 'DISBURSE_EXECUTE', details: { rail, railReference: r.railReference, simulated: r.simulated } });
    return { status: 'SUBMITTED', railReference: r.railReference, simulated: r.simulated };
  }

  /** Called on rail confirmation (webhook or finance after statement match). Activates the loan: schedule, ledger, funding, notifications. */
  async settle(actorId: string | null, id: string, opts: { fxRate?: number; fundingRate?: number } = {}) {
    const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
    if (d.status === 'SETTLED') return { already: true };
    if (!['SUBMITTED', 'AUTHORIZED'].includes(d.status)) throw new DomainError('INVALID_STATE', 'Disbursement is not in flight', 409);
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: d.loanId }, include: { product: true } });
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId }, include: { customer: true } });
    const cfg = await this.products.configByVersion(loan.productVersionId);
    const commence = today();
    const fees = (await import('../products/pricing')).computeFees(cfg, num(d.amountMinor));
    const principalWithFinanced = num(loan.originalPrincipalMinor);
    const sched = generateSchedule({ principalMinor: principalWithFinanced, currency: loan.currency, annualRatePct: loan.annualRatePct.toNumber(), termPeriods: loan.termPeriods, frequency: loan.frequency as any, startDate: commence, method: loan.interestMethod as any, dayCount: loan.dayCount as any, recurringFeeMinor: fees.recurringPerInstallmentMinor });
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loan.id}`);
      const entity = loan.legalEntityId!;
      // Fees settled through the loan (deducted from proceeds or financed) are recognised first, then the disbursement credits cash for the NET amount only.
      const viaLoan = fees.upfrontDeductedMinor + fees.financedMinor;
      const totalUp = viaLoan + fees.upfrontPaidMinor;
      const tax = totalUp ? Math.round((fees.taxOnUpfrontMinor * viaLoan) / totalUp) : 0;
      if (viaLoan > 0) await this.ledger.post(tx, postFeeCharge({ currency: loan.currency, amountMinor: viaLoan - tax, taxMinor: tax, loanRef: loan.loanNumber, description: 'Origination fees' }), { legalEntityId: entity, valueDate: commence, idempotencyKey: `origfee:${d.id}`, loanId: loan.id });
      const draft = postDisbursement({ currency: loan.currency, principalMinor: principalWithFinanced, feesDeductedFromProceedsMinor: viaLoan, loanRef: loan.loanNumber });
      const entry = await this.ledger.post(tx, draft, { legalEntityId: entity, valueDate: commence, idempotencyKey: `disb:${d.id}`, loanId: loan.id, disbursementId: d.id, createdBy: actorId ?? undefined });
      if (d.settlementCurrency !== loan.currency && opts.fxRate && opts.fundingRate) {
        const gain = Math.round(num(d.netAmountMinor) * (opts.fundingRate - opts.fxRate));
        await tx.fxRealization.create({ data: { loanId: loan.id, disbursementId: d.id, fundingCurrency: loan.currency, settlementCurrency: d.settlementCurrency, loanCurrency: loan.currency, rateUsed: opts.fxRate, fundingRate: opts.fundingRate, gainLossMinor: BigInt(gain) } });
        if (gain !== 0) await this.ledger.post(tx, postFxRealization({ currency: loan.currency, gainMinor: gain, loanRef: loan.loanNumber }), { legalEntityId: entity, valueDate: commence, idempotencyKey: `fx:${d.id}`, loanId: loan.id });
      }
      await persistSchedule(tx, loan.id, sched, 'ORIGINATION', actorId ?? undefined);
      await tx.loanTerms.create({ data: { loanId: loan.id, version: 1, effectiveFrom: toDate(commence), annualRatePct: loan.annualRatePct, remainingPeriods: loan.termPeriods, frequency: loan.frequency, interestMethod: loan.interestMethod, reason: 'ORIGINATION', approvedBy: actorId } });
      const first = sched.installments[0];
      await tx.loan.update({ where: { id: loan.id }, data: { status: 'CURRENT', outstandingPrincipalMinor: BigInt(principalWithFinanced), commencementDate: toDate(commence), firstDueDate: toDate(first.dueDate), maturityDate: toDate(sched.maturityDate), nextDueDate: toDate(first.dueDate), nextDueAmountMinor: BigInt(first.totalMinor), interestPaidThrough: toDate(commence), lastAccrualDate: toDate(commence), lastStatusChangeAt: new Date() } });
      await tx.loanStatusHistory.create({ data: { loanId: loan.id, fromStatus: 'PENDING_ACTIVATION', toStatus: 'CURRENT', reason: 'Disbursed', actorId } });
      await tx.disbursement.update({ where: { id }, data: { status: 'SETTLED', journalEntryId: entry.id } });
      await tx.application.update({ where: { id: app.id }, data: { status: 'DISBURSED' } });
      await tx.applicationEvent.create({ data: { applicationId: app.id, kind: 'DISBURSED', fromStatus: 'READY_FOR_DISBURSEMENT', toStatus: 'DISBURSED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId } });
      await this.outbox.add('loan.activated', 'loan', loan.id, { id: loan.id, country: loan.country, currency: loan.currency, amountMinor: principalWithFinanced, termPeriods: loan.termPeriods, category: loan.product.category }, tx);
    }, { timeout: 30_000 });
    await this.audit.record({ event: 'LOAN_ACTIVATED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId, customerId: loan.customerId, resource: 'loan', resourceId: loan.id, action: 'CREATE', details: { disbursementId: d.id, principal: principalWithFinanced } });
    await this.notify.send({ event: 'DISBURSEMENT_STATUS', userId: app.customer.userId, loanId: loan.id });
    await this.rt.toUser(app.customer.userId, 'loan_activated', { loanId: loan.id });
    return { loanId: loan.id, status: 'CURRENT' };
  }

  async fail(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
    await this.prisma.$transaction(async (tx) => { await tx.disbursement.update({ where: { id }, data: { status: 'FAILED', failureReason: reason } }); await this.treasury.release(tx, d.loanId); await tx.loan.update({ where: { id: d.loanId }, data: { status: 'CLOSED', closureReason: 'DISBURSEMENT_FAILED', closedAt: new Date() } }); });
    await this.audit.record({ event: 'DISBURSEMENT_FAILED', ...this.audit.fromAuth(auth, meta), resource: 'disbursement', resourceId: id, action: 'UPDATE', reason });
  }
}
