import { Injectable } from '@nestjs/common';
import { generateSchedule, postChargeOff, postRecovery, JournalDraft, ACCOUNTS, addPeriods } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { LedgerService } from '../accounting/ledger.service';
import { PaymentsService } from '../repayment/payments.service';
import { DomainError, dec, forbidden, notFound, num, today, toDate } from '../../common/http';
import { outstandingOf, persistSchedule } from './schedule.util';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly twoPerson: TwoPersonService, private readonly ledger: LedgerService, private readonly payments: PaymentsService) {}

  private brief(l: any) {
    return { id: l.id, loanNumber: l.loanNumber, status: l.status, currency: l.currency, country: l.country, originalPrincipalMinor: num(l.originalPrincipalMinor), outstandingPrincipalMinor: num(l.outstandingPrincipalMinor), annualRatePct: dec(l.annualRatePct), aprPct: dec(l.aprPct), frequency: l.frequency, termPeriods: l.termPeriods, nextDueDate: l.nextDueDate?.toISOString().slice(0, 10) ?? null, nextDueAmountMinor: num(l.nextDueAmountMinor), maturityDate: l.maturityDate?.toISOString().slice(0, 10) ?? null, dpd: l.dpd, autopay: l.autopay, product: l.product?.name };
  }

  async myLoans(customerId: string) {
    const rows = await this.prisma.loan.findMany({ where: { customerId, status: { not: 'PENDING_ACTIVATION' } }, include: { product: { select: { name: true } } }, orderBy: { createdAt: 'desc' } });
    return rows.map((l) => this.brief(l));
  }

  async myLoan(customerId: string, id: string) {
    const l = await this.prisma.loan.findFirst({ where: { id, customerId }, include: { product: { select: { name: true, category: true } } } });
    if (!l) throw notFound('Loan');
    const [insts, payments, arrears] = await Promise.all([
      this.prisma.installment.findMany({ where: { loanId: id, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } }),
      this.prisma.paymentTransaction.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 50 }),
      this.prisma.installment.findMany({ where: { loanId: id, status: 'OVERDUE' } }),
    ]);
    const held = (await this.prisma.paymentAllocation.findMany({ where: { loanId: id, bucket: 'UNAPPLIED', reversed: false } })).reduce((a, x) => a + num(x.amountMinor), 0);
    const hardship = await this.prisma.hardshipRequest.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 5 });
    return {
      ...this.brief(l), category: l.product.category, rateType: l.rateType, aprConvention: l.aprConvention, commencementDate: l.commencementDate, arrearsMinor: arrears.reduce((a, i) => a + Object.values(outstandingOf(i)).reduce((x, y) => x + y, 0), 0), unappliedFundsMinor: held,
      schedule: insts.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), principalMinor: num(i.principalMinor), interestMinor: num(i.interestMinor), feeMinor: num(i.feeMinor), penaltyMinor: num(i.penaltyMinor), totalMinor: num(i.principalMinor + i.interestMinor + i.feeMinor + i.taxMinor + i.penaltyMinor), paidMinor: num(i.paidPrincipalMinor + i.paidInterestMinor + i.paidFeeMinor + i.paidTaxMinor + i.paidPenaltyMinor), status: i.status })),
      payments: payments.map((p) => ({ id: p.id, reference: p.reference, amountMinor: num(p.amountMinor), status: p.status, method: p.method, intent: p.intent, createdAt: p.createdAt })),
      hardshipRequests: hardship.map((h) => ({ id: h.id, status: h.status, requestedRelief: h.requestedRelief, createdAt: h.createdAt })),
      earlyRepayment: (l.earlyRepayment as any) ? { allowed: (l.earlyRepayment as any).allowed, feeType: (l.earlyRepayment as any).feeType } : null,
    };
  }

  async statement(customerId: string, id: string, from?: string, to?: string) {
    const l = await this.prisma.loan.findFirst({ where: { id, customerId } });
    if (!l) throw notFound('Loan');
    const entries = await this.prisma.journalLine.findMany({ where: { loanId: id, entry: { valueDate: { gte: from ? toDate(from) : undefined, lte: to ? toDate(to) : undefined } }, account: { logicalCode: { in: ['LOAN_PRINCIPAL_RECEIVABLE', 'INTEREST_RECEIVABLE', 'FEES_RECEIVABLE', 'PENALTY_RECEIVABLE'] } } }, include: { entry: true, account: true }, orderBy: { entry: { seq: 'asc' } } });
    return { loanNumber: l.loanNumber, currency: l.currency, lines: entries.map((e) => ({ date: e.entry.valueDate.toISOString().slice(0, 10), kind: e.entry.kind, memo: e.entry.memo, account: e.account.logicalCode, debitMinor: num(e.debitMinor), creditMinor: num(e.creditMinor) })) };
  }

  async setAutopay(customerId: string, loanId: string, enabled: boolean, bankAccountId?: string) {
    const loan = await this.prisma.loan.findFirst({ where: { id: loanId, customerId } });
    if (!loan) throw notFound('Loan');
    if (enabled) {
      const bank = await this.prisma.bankAccount.findFirst({ where: { id: bankAccountId ?? '', customerId, status: 'VERIFIED' } });
      if (!bank) throw new DomainError('BANK_REQUIRED', 'Choose a verified bank account', 422);
      await this.prisma.directDebitMandate.create({ data: { loanId, customerId, bankAccountId: bank.id, reference: referenceCode('MND') } });
    } else await this.prisma.directDebitMandate.updateMany({ where: { loanId, status: 'ACTIVE' }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
    await this.prisma.loan.update({ where: { id: loanId }, data: { autopay: enabled } });
    await this.audit.record({ event: enabled ? 'AUTOPAY_ENABLED' : 'AUTOPAY_DISABLED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'UPDATE' });
  }

  // ------------------------------------------------------------------- staff
  async staffList(auth: AuthContext, q: { status?: string; country?: string; q?: string; take: number; skip: number }) {
    this.policy.assert(auth, 'loan:read');
    const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
    const rows = await this.prisma.loan.findMany({ where: { ...scope, ...(q.status ? { status: q.status as any } : {}), ...(q.country ? { country: q.country } : {}), ...(q.q ? { loanNumber: { contains: q.q, mode: 'insensitive' } } : {}) }, include: { product: { select: { name: true } }, customer: { select: { legalFirstName: true, legalLastName: true } } }, orderBy: { createdAt: 'desc' }, take: q.take, skip: q.skip });
    return rows.map((l) => ({ ...this.brief(l), customerId: l.customerId, customer: `${l.customer.legalFirstName ?? ''} ${l.customer.legalLastName ?? ''}`.trim() }));
  }
  async staffDetail(auth: AuthContext, meta: RequestMeta, id: string) {
    const l = await this.prisma.loan.findUnique({ where: { id }, include: { customer: { select: { id: true, legalFirstName: true, legalLastName: true, vulnerable: true } }, product: true } });
    if (!l) throw notFound('Loan');
    this.policy.assert(auth, 'loan:read', { country: l.country });
    await this.audit.record({ event: 'LOAN_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: l.customerId, resource: 'loan', resourceId: id, action: 'VIEW' });
    const view = await this.myLoan(l.customerId, id);
    const [mods, terms, hist, recon, liens] = await Promise.all([this.prisma.loanModification.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' } }), this.prisma.loanTerms.findMany({ where: { loanId: id }, orderBy: { version: 'desc' } }), this.prisma.loanStatusHistory.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 30 }), this.ledger.reconcileLoan(id), this.prisma.collateralLien.findMany({ where: { loanId: id }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } } } })]);
    return { ...view, customer: l.customer, modifications: mods, terms, statusHistory: hist, ledgerReconciliation: recon, collateral: liens.map((x) => ({ id: x.id, type: x.asset.type, description: x.asset.description, valueMinor: num(x.asset.valuations[0]?.valueMinor), registeredAt: x.registeredAt })) };
  }

  /** Restructure / rate reset / term extension / hardship relief. Two-person approval + a new schedule version + immutable modification record. */
  async restructure(auth: AuthContext, meta: RequestMeta, loanId: string, d: { kind: 'RATE_RESET' | 'RESTRUCTURE' | 'TERM_EXTENSION' | 'PAYMENT_HOLIDAY'; newAnnualRatePct?: number; newRemainingPeriods?: number; holidayPeriods?: number; capitalizeArrears?: boolean; reason: string }) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    this.policy.assert(auth, d.kind === 'RATE_RESET' ? 'loan:modify_terms' : 'loan:restructure', { country: loan.country });
    const payload = { loanId, ...d };
    let approvalId: string;
    try { approvalId = await this.twoPerson.consume(auth.user.id, 'LOAN_TERMS_MODIFICATION', 'loan', loanId, payload); }
    catch (e) { if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e; const r = await this.twoPerson.request(auth, { action: 'LOAN_TERMS_MODIFICATION', resourceType: 'loan', resourceId: loanId, payload }); return { pendingApproval: true, approvalRequestId: r.id }; }
    await this.policy.assertSegregation('loan', loanId, auth.user.id, 'TERMS_MODIFY');
    const before = { annualRatePct: dec(loan.annualRatePct), outstandingPrincipalMinor: num(loan.outstandingPrincipalMinor), maturityDate: loan.maturityDate?.toISOString().slice(0, 10) };
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loanId}`);
      const insts = await tx.installment.findMany({ where: { loanId, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } });
      const settled = insts.filter((i) => i.status === 'PAID');
      const open = insts.filter((i) => i.status !== 'PAID');
      const lastPaid = settled[settled.length - 1];
      let principal = num(loan.outstandingPrincipalMinor);
      if (d.capitalizeArrears) {
        const past = open.filter((i) => i.dueDate <= new Date());
        const it = past.reduce((a, i) => a + num(i.interestMinor - i.paidInterestMinor), 0), fe = past.reduce((a, i) => a + num(i.feeMinor - i.paidFeeMinor), 0), pe = past.reduce((a, i) => a + num(i.penaltyMinor - i.paidPenaltyMinor), 0);
        const add = it + fe + pe;
        if (add > 0) {
          const j: JournalDraft = { kind: 'CAPITALISATION', currency: loan.currency, memo: `Capitalise arrears ${loan.loanNumber}`, lines: [{ account: ACCOUNTS.LOAN_PRINCIPAL, debitMinor: add, creditMinor: 0 }, ...(it ? [{ account: ACCOUNTS.INTEREST_RECEIVABLE, debitMinor: 0, creditMinor: it }] : []), ...(fe ? [{ account: ACCOUNTS.FEES_RECEIVABLE, debitMinor: 0, creditMinor: fe }] : []), ...(pe ? [{ account: ACCOUNTS.PENALTY_RECEIVABLE, debitMinor: 0, creditMinor: pe }] : [])] };
          await this.ledger.post(tx, j, { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `cap:${loanId}:${approvalId}`, loanId, createdBy: auth.user.id });
          principal += add;
        }
      }
      const unpaidPast = open.filter((i) => i.dueDate <= new Date()).some((i) => num(i.interestMinor - i.paidInterestMinor) > 0) && !d.capitalizeArrears;
      if (unpaidPast) throw new DomainError('ARREARS_PRESENT', 'Arrears must be paid or capitalised before restructuring', 422);
      const remaining = (d.newRemainingPeriods ?? open.length) + (d.kind === 'PAYMENT_HOLIDAY' ? d.holidayPeriods ?? 0 : 0);
      const start = (lastPaid?.dueDate ?? loan.commencementDate!).toISOString().slice(0, 10);
      const holiday = d.kind === 'PAYMENT_HOLIDAY' ? d.holidayPeriods ?? 0 : 0;
      const firstDue = addPeriods(start, loan.frequency as any, 1 + holiday, new Date(start + 'T00:00:00Z').getUTCDate());
      const sched = generateSchedule({ principalMinor: principal, currency: loan.currency, annualRatePct: d.newAnnualRatePct ?? loan.annualRatePct.toNumber(), termPeriods: remaining, frequency: loan.frequency as any, startDate: start, firstDueDate: firstDue, method: loan.interestMethod === 'FLAT_RATE' ? 'ANNUITY' : (loan.interestMethod as any), dayCount: loan.dayCount as any, numberOffset: lastPaid?.number ?? 0 });
      await persistSchedule(tx, loanId, sched, d.kind, auth.user.id);
      const v = (await tx.loanTerms.findFirst({ where: { loanId }, orderBy: { version: 'desc' } }))?.version ?? 0;
      await tx.loanTerms.updateMany({ where: { loanId, supersededAt: null }, data: { supersededAt: new Date() } });
      await tx.loanTerms.create({ data: { loanId, version: v + 1, effectiveFrom: toDate(today()), annualRatePct: d.newAnnualRatePct ?? loan.annualRatePct, remainingPeriods: remaining, frequency: loan.frequency, interestMethod: loan.interestMethod, reason: d.kind, approvedBy: auth.user.id, twoPersonRequestId: approvalId } });
      await tx.loan.update({ where: { id: loanId }, data: { annualRatePct: d.newAnnualRatePct ?? undefined, outstandingPrincipalMinor: BigInt(principal), maturityDate: toDate(sched.maturityDate), nextDueDate: toDate(sched.installments[0].dueDate), nextDueAmountMinor: BigInt(sched.installments[0].totalMinor), status: d.kind === 'PAYMENT_HOLIDAY' ? 'FORBEARANCE' : 'RESTRUCTURED', version: { increment: 1 }, escalationHold: false } });
      await tx.loanModification.create({ data: { loanId, kind: d.kind, requestedBy: auth.user.id, approvedBy: auth.user.id, twoPersonRequestId: approvalId, before: before as any, after: { annualRatePct: d.newAnnualRatePct ?? before.annualRatePct, remainingPeriods: remaining, maturityDate: sched.maturityDate, principal } as any, effectiveDate: toDate(today()), reason: d.reason } });
      await tx.loanStatusHistory.create({ data: { loanId, fromStatus: loan.status, toStatus: d.kind === 'PAYMENT_HOLIDAY' ? 'FORBEARANCE' : 'RESTRUCTURED', reason: d.reason, actorId: auth.user.id } });
    }, { timeout: 30_000 });
    await this.audit.record({ event: 'DUTY_TERMS_MODIFY', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'TERMS_MODIFY', reason: d.reason, details: { kind: d.kind, approvalId } });
    return { pendingApproval: false };
  }

  /** Waivers/write-downs of interest, fees or penalties. Two-person. Posts a correcting entry — never edits history. */
  async waive(auth: AuthContext, meta: RequestMeta, loanId: string, d: { bucket: 'PENALTY' | 'FEE' | 'INTEREST'; amountMinor: number; reason: string }) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    this.policy.assert(auth, 'loan:adjust_balance', { country: loan.country });
    const payload = { loanId, ...d };
    let approvalId: string;
    try { approvalId = await this.twoPerson.consume(auth.user.id, 'LOAN_BALANCE_ADJUSTMENT', 'loan', loanId, payload); }
    catch (e) { if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e; const r = await this.twoPerson.request(auth, { action: 'LOAN_BALANCE_ADJUSTMENT', resourceType: 'loan', resourceId: loanId, payload }); return { pendingApproval: true, approvalRequestId: r.id }; }
    const col = { PENALTY: ['penaltyMinor', 'paidPenaltyMinor', ACCOUNTS.PENALTY_INCOME, ACCOUNTS.PENALTY_RECEIVABLE], FEE: ['feeMinor', 'paidFeeMinor', ACCOUNTS.FEE_INCOME, ACCOUNTS.FEES_RECEIVABLE], INTEREST: ['interestMinor', 'paidInterestMinor', ACCOUNTS.INTEREST_INCOME, ACCOUNTS.INTEREST_RECEIVABLE] }[d.bucket] as [string, string, any, any];
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loanId}`);
      const insts = await tx.installment.findMany({ where: { loanId, status: { in: ['DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, orderBy: { dueDate: 'asc' } });
      let left = d.amountMinor;
      for (const i of insts) {
        const open = num((i as any)[col[0]] - (i as any)[col[1]]);
        const w = Math.min(open, left);
        if (w > 0) { await tx.installment.update({ where: { id: i.id }, data: { [col[0]]: { decrement: BigInt(w) } } }); left -= w; }
        if (!left) break;
      }
      if (left > 0) throw new DomainError('WAIVER_EXCEEDS_OUTSTANDING', 'Waiver exceeds outstanding amount', 422);
      await this.ledger.post(tx, { kind: 'WAIVER', currency: loan.currency, memo: `Waiver ${d.bucket} ${loan.loanNumber}`, lines: [{ account: col[2], debitMinor: d.amountMinor, creditMinor: 0 }, { account: col[3], debitMinor: 0, creditMinor: d.amountMinor }] }, { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `waive:${loanId}:${approvalId}`, loanId, createdBy: auth.user.id });
      await tx.loanModification.create({ data: { loanId, kind: 'WAIVER', requestedBy: auth.user.id, approvedBy: auth.user.id, twoPersonRequestId: approvalId, before: {}, after: d as any, effectiveDate: toDate(today()), reason: d.reason } });
    });
    await this.audit.record({ event: 'LOAN_BALANCE_ADJUSTED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'ADJUST', reason: d.reason, details: { bucket: d.bucket, amountMinor: d.amountMinor, approvalId } });
    return { pendingApproval: false };
  }

  async chargeOff(auth: AuthContext, meta: RequestMeta, loanId: string, reason: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    this.policy.assert(auth, 'collections:legal_refer', { country: loan.country });
    const pol = loan.delinquencyPolicy as any;
    if (!pol?.chargeOffFromDays || loan.dpd < pol.chargeOffFromDays) throw new DomainError('NOT_ELIGIBLE', `Charge-off requires ${pol?.chargeOffFromDays ?? 'a configured threshold of'}+ days past due`, 422);
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loanId}`);
      const lines = await tx.journalLine.findMany({ where: { loanId }, include: { account: true } });
      const bal = (c: string) => Number(lines.filter((l) => l.account.logicalCode === c).reduce((a, l) => a + l.debitMinor - l.creditMinor, 0n));
      await this.ledger.post(tx, postChargeOff({ currency: loan.currency, principalMinor: bal('LOAN_PRINCIPAL_RECEIVABLE'), interestMinor: bal('INTEREST_RECEIVABLE'), feesMinor: bal('FEES_RECEIVABLE'), penaltyMinor: bal('PENALTY_RECEIVABLE'), loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `chargeoff:${loanId}`, loanId, createdBy: auth.user.id });
      await tx.loan.update({ where: { id: loanId }, data: { status: 'CHARGED_OFF', lastStatusChangeAt: new Date() } });
      await tx.loanStatusHistory.create({ data: { loanId, fromStatus: loan.status, toStatus: 'CHARGED_OFF', reason, actorId: auth.user.id } });
    });
    await this.audit.record({ event: 'LOAN_CHARGED_OFF', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'CHARGE_OFF', reason });
  }

  async recordRecovery(auth: AuthContext, meta: RequestMeta, loanId: string, amountMinor: number, source: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    this.policy.assert(auth, 'payment:post', { country: loan.country });
    if (loan.status !== 'CHARGED_OFF') throw new DomainError('NOT_CHARGED_OFF', 'Recoveries are recorded only on charged-off loans', 409);
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.post(tx, postRecovery({ currency: loan.currency, amountMinor, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `recovery:${loanId}:${Date.now()}`, loanId, createdBy: auth.user.id });
      await tx.recoveryRecord.create({ data: { loanId, amountMinor: BigInt(amountMinor), currency: loan.currency, source } });
    });
    await this.audit.record({ event: 'RECOVERY_RECORDED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'CREATE', details: { amountMinor, source } });
  }
}
