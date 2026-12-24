import { Inject, Injectable, Logger } from '@nestjs/common';
import { allocatePayment, AllocationPolicy, DEFAULT_ORDER, DueInstallment, PaymentIntent, postRepayment, postSuspenseApplication, postRefund, quoteSettlement, reamortizeFrom, ReceiptTotals, generateSchedule, daysBetween, addPeriods } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { LedgerService } from '../accounting/ledger.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { TreasuryService } from '../treasury/treasury.service';
import { PAYMENT_RAIL, PaymentRailPort } from '../../integrations/adapters';
import { DomainError, forbidden, notFound, num, today, toDate } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import { outstandingOf, persistSchedule } from '../loan-servicing/schedule.util';
import type { AuthContext, RequestMeta, Tx } from '../../common/types';

const ZERO: ReceiptTotals = { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 0, PRINCIPAL: 0, PRINCIPAL_PREPAYMENT: 0, UNAPPLIED: 0 };

/**
 * Repayment engine. Every receipt is allocated through an explicit, per-product waterfall into named buckets that map 1:1 to
 * ledger postings. Money is never "subtracted from a balance". Processing is idempotent (payment idempotency key + journal keys) and
 * serialised per loan with an advisory lock.
 */
@Injectable()
export class PaymentsService {
  private readonly log = new Logger('Payments');
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly outbox: OutboxService, private readonly ledger: LedgerService, private readonly notify: NotificationService, private readonly rt: RealtimePublisher, private readonly treasury: TreasuryService, @Inject(PAYMENT_RAIL) private readonly rail: PaymentRailPort) {}

  /** Customer (or staff on behalf) initiates a payment. Direct debit goes via the rail; manual reference returns bank instructions. */
  async initiate(actor: { userId: string; customerId?: string; type: 'CUSTOMER' | 'STAFF' }, meta: RequestMeta, d: { loanId: string; amountMinor: number; intent: PaymentIntent; idempotencyKey: string; method: string }) {
    const existing = await this.prisma.paymentTransaction.findUnique({ where: { idempotencyKey: d.idempotencyKey } });
    if (existing) return this.view(existing);
    const loan = await this.prisma.loan.findUnique({ where: { id: d.loanId } });
    if (!loan || (actor.type === 'CUSTOMER' && loan.customerId !== actor.customerId)) throw notFound('Loan');
    if (['CLOSED', 'PENDING_ACTIVATION', 'REFINANCED'].includes(loan.status)) throw new DomainError('LOAN_NOT_PAYABLE', 'This loan cannot accept payments', 409);
    if (d.intent === 'EARLY_SETTLEMENT') {
      const q = await this.settlementQuote(d.loanId);
      if (Math.abs(d.amountMinor - q.totalMinor) > Math.max(q.perDiemMinor * 2, 100)) throw new DomainError('SETTLEMENT_AMOUNT_MISMATCH', 'Early settlement must match the current settlement quote', 422, { quote: q });
    }
    const pay = await this.prisma.paymentTransaction.create({ data: { reference: referenceCode('PAY'), idempotencyKey: d.idempotencyKey, loanId: d.loanId, customerId: loan.customerId, method: d.method, intent: d.intent, amountMinor: BigInt(d.amountMinor), currency: loan.currency, createdBy: actor.userId } });
    await this.audit.record({ event: 'PAYMENT_INITIATED', actorType: actor.type, actorId: actor.userId, customerId: loan.customerId, resource: 'payment', resourceId: pay.id, action: 'CREATE', ip: meta.ip, details: { loanId: d.loanId, method: d.method } });
    if (d.method === 'DIRECT_DEBIT') {
      const mandate = await this.prisma.directDebitMandate.findFirst({ where: { loanId: d.loanId, status: 'ACTIVE' } });
      if (!mandate) throw new DomainError('NO_MANDATE', 'No active direct debit mandate', 422);
      const r = await this.rail.collectDebit({ reference: pay.reference, amountMinor: d.amountMinor, currency: loan.currency, mandateReference: mandate.reference, idempotencyKey: d.idempotencyKey });
      await this.prisma.paymentTransaction.update({ where: { id: pay.id }, data: { railReference: r.railReference } });
      if (r.simulated) await this.confirm(pay.id, null); // sandbox rails settle instantly; real rails settle via webhook → confirm()
    }
    return this.view(await this.prisma.paymentTransaction.findUniqueOrThrow({ where: { id: pay.id } }));
  }
  private view(p: any) { return { id: p.id, reference: p.reference, status: p.status, amountMinor: num(p.amountMinor), currency: p.currency, intent: p.intent, method: p.method, createdAt: p.createdAt, receivedAt: p.receivedAt }; }

  /** Rail confirmation / manual posting by finance. Idempotent. */
  async confirm(paymentId: string, actorId: string | null, receivedOn: string = today()) {
    const p = await this.prisma.paymentTransaction.findUniqueOrThrow({ where: { id: paymentId } });
    if (p.status === 'SUCCEEDED') return { already: true };
    if (p.status !== 'PENDING') throw new DomainError('INVALID_STATE', `Payment is ${p.status}`, 409);
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: p.loanId }, include: { customer: true } });
    const result = await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loan.id}`);
      const fresh = await tx.paymentTransaction.findUniqueOrThrow({ where: { id: paymentId } });
      if (fresh.status !== 'PENDING') return { already: true } as any;
      return this.allocateAndPost(tx, loan.id, fresh, receivedOn, actorId);
    }, { timeout: 30_000 });
    if ((result as any).already) return result;
    await this.audit.record({ event: 'PAYMENT_APPLIED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId, customerId: loan.customerId, resource: 'payment', resourceId: paymentId, action: 'UPDATE', details: result as any });
    await this.notify.send({ event: 'PAYMENT_RECEIVED', userId: loan.customer.userId, loanId: loan.id });
    await this.rt.toUser(loan.customer.userId, 'payment_applied', { loanId: loan.id });
    if ((result as any).closed) await this.notify.send({ event: 'LOAN_COMPLETED', userId: loan.customer.userId, loanId: loan.id });
    return result;
  }

  private async allocateAndPost(tx: Tx, loanId: string, p: { id: string; amountMinor: bigint; intent: string; reference: string }, receivedOn: string, actorId: string | null) {
    const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId } });
    const policy = loan.allocationPolicy as unknown as AllocationPolicy & { prepaymentEffect?: string };
    const insts = await tx.installment.findMany({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, orderBy: { dueDate: 'asc' } });
    const horizon = new Date(Date.parse(receivedOn) + 7 * 86_400_000); // advance payment of an installment due within a week is allowed
    const dueInst = insts.filter((i) => i.dueDate <= horizon || i.status === 'PARTIALLY_PAID');
    const due: DueInstallment[] = dueInst.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), outstanding: outstandingOf(i) }));
    const futurePrincipal = num(loan.outstandingPrincipalMinor) - due.reduce((a, d) => a + d.outstanding.PRINCIPAL, 0);
    let amount = num(p.amountMinor);
    const intent = (p.intent as PaymentIntent) ?? 'REGULAR';

    // existing suspense for this loan can top up the payment (customer funds already held)
    let result;
    if (intent === 'EARLY_SETTLEMENT') {
      result = allocatePayment(amount, due, { ...policy, order: policy.order ?? DEFAULT_ORDER, allowPrepayment: true, overpayment: 'APPLY_PRINCIPAL' }, Math.max(futurePrincipal, 0), 'EARLY_SETTLEMENT');
    } else {
      result = allocatePayment(amount, due, { order: policy.order ?? DEFAULT_ORDER, allowPrepayment: policy.allowPrepayment, overpayment: policy.overpayment ?? 'UNAPPLIED' }, Math.max(futurePrincipal, 0), intent);
    }
    // persist allocations & installment progress
    const byInst = new Map(dueInst.map((i) => [i.number, i]));
    for (const line of result.lines) {
      await tx.paymentAllocation.create({ data: { paymentId: p.id, loanId, installmentId: line.installmentNumber ? byInst.get(line.installmentNumber)!.id : null, bucket: line.bucket, amountMinor: BigInt(line.amountMinor) } });
      if (!line.installmentNumber) continue;
      const inst = byInst.get(line.installmentNumber)!;
      const col = ({ PENALTY: 'paidPenaltyMinor', FEE: 'paidFeeMinor', TAX: 'paidTaxMinor', INTEREST: 'paidInterestMinor', PRINCIPAL: 'paidPrincipalMinor' } as any)[line.bucket];
      if (col) await tx.installment.update({ where: { id: inst.id }, data: { [col]: { increment: BigInt(line.amountMinor) } } });
    }
    for (const i of dueInst) {
      const u = await tx.installment.findUniqueOrThrow({ where: { id: i.id } });
      const o = outstandingOf(u);
      const paid = Object.values(o).every((v) => v <= 0);
      await tx.installment.update({ where: { id: i.id }, data: { status: paid ? 'PAID' : (u.paidPrincipalMinor + u.paidInterestMinor + u.paidFeeMinor + u.paidPenaltyMinor > 0n ? 'PARTIALLY_PAID' : u.status), paidAt: paid ? new Date() : null } });
    }
    const principalPaid = result.totals.PRINCIPAL + result.totals.PRINCIPAL_PREPAYMENT;
    const totals: ReceiptTotals = { ...ZERO, ...result.totals } as ReceiptTotals;
    const jr = postRepayment({ currency: loan.currency, totals, loanRef: loan.loanNumber, paymentRef: p.reference });
    const entry = await this.ledger.post(tx, jr, { legalEntityId: loan.legalEntityId!, valueDate: receivedOn, idempotencyKey: `pay:${p.id}`, loanId, paymentId: p.id, createdBy: actorId ?? undefined });
    const newPrincipal = num(loan.outstandingPrincipalMinor) - principalPaid;
    const remainingOpen = await tx.installment.count({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } } });
    const closed = newPrincipal <= 0 && remainingOpen === 0 ? true : intent === 'EARLY_SETTLEMENT' && newPrincipal <= 0;
    await tx.paymentTransaction.update({ where: { id: p.id }, data: { status: 'SUCCEEDED', receivedAt: new Date(), valueDate: toDate(receivedOn), journalEntryId: entry.id } });
    await tx.loan.update({ where: { id: loanId }, data: { outstandingPrincipalMinor: BigInt(Math.max(newPrincipal, 0)), version: { increment: 1 }, ...(closed ? { status: 'CLOSED', closedAt: new Date(), closureReason: intent === 'EARLY_SETTLEMENT' ? 'EARLY_SETTLEMENT' : 'REPAID_IN_FULL', dpd: 0 } : {}) } });
    if (closed) {
      await tx.installment.updateMany({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, data: { status: 'PAID', paidAt: new Date() } });
      await tx.loanStatusHistory.create({ data: { loanId, fromStatus: loan.status, toStatus: 'CLOSED', reason: 'Repaid', actorId } });
      await this.treasury.release(tx, loanId);
      await tx.collectionCase.updateMany({ where: { loanId, closedAt: null }, data: { status: 'CLOSED', closedAt: new Date(), outcome: 'PAID' } });
    }
    await this.outbox.add('payment.applied', 'payment', p.id, { id: p.id, currency: loan.currency, amountMinor: num(p.amountMinor), kind: intent }, tx);
    return { allocated: result.totals, unappliedMinor: result.unappliedMinor, closed };
  }

  /** Reverse a bounced/charged-back payment: reverse the journal, undo allocations, re-open installments. */
  async reverse(auth: AuthContext, meta: RequestMeta, paymentId: string, reason: string) {
    const p = await this.prisma.paymentTransaction.findUnique({ where: { id: paymentId }, include: { allocations: true } });
    if (!p) throw notFound('Payment');
    if (p.status !== 'SUCCEEDED') throw new DomainError('INVALID_STATE', 'Only applied payments can be reversed', 409);
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: p.loanId } });
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loan.id}`);
      if (p.journalEntryId) await this.ledger.reverse(tx, p.journalEntryId, reason, `payrev:${p.id}`, auth.user.id);
      let principalBack = 0n;
      for (const a of p.allocations.filter((x) => !x.reversed)) {
        if (a.installmentId) {
          const col = ({ PENALTY: 'paidPenaltyMinor', FEE: 'paidFeeMinor', TAX: 'paidTaxMinor', INTEREST: 'paidInterestMinor', PRINCIPAL: 'paidPrincipalMinor' } as any)[a.bucket];
          if (col) await tx.installment.update({ where: { id: a.installmentId }, data: { [col]: { decrement: a.amountMinor }, status: 'OVERDUE', paidAt: null } });
        }
        if (a.bucket === 'PRINCIPAL' || a.bucket === 'PRINCIPAL_PREPAYMENT') principalBack += a.amountMinor;
        await tx.paymentAllocation.update({ where: { id: a.id }, data: { reversed: true } });
      }
      await tx.paymentTransaction.update({ where: { id: p.id }, data: { status: 'REVERSED' } });
      await tx.loan.update({ where: { id: loan.id }, data: { outstandingPrincipalMinor: { increment: principalBack }, version: { increment: 1 }, ...(loan.status === 'CLOSED' ? { status: 'CURRENT', closedAt: null, closureReason: null } : {}) } });
    }, { timeout: 30_000 });
    await this.audit.record({ event: 'PAYMENT_REVERSED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'payment', resourceId: paymentId, action: 'REVERSE', reason });
    const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: loan.customerId } });
    await this.notify.send({ event: 'PAYMENT_FAILED', userId: u.userId, loanId: loan.id });
  }

  async markFailed(paymentId: string, code: string) {
    await this.prisma.paymentTransaction.updateMany({ where: { id: paymentId, status: 'PENDING' }, data: { status: 'FAILED', failureCode: code } });
    const p = await this.prisma.paymentTransaction.findUnique({ where: { id: paymentId }, include: { } });
    if (p) { const l = await this.prisma.loan.findUnique({ where: { id: p.loanId }, include: { customer: true } }); if (l) await this.notify.send({ event: 'PAYMENT_FAILED', userId: l.customer.userId, loanId: l.id }); }
  }

  // ---------------------------------------------------------------- early settlement
  async settlementQuote(loanId: string, asOf: string = today()) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    const insts = await this.prisma.installment.findMany({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, orderBy: { dueDate: 'asc' } });
    const dueNow = insts.filter((i) => i.dueDate <= toDate(asOf));
    const fut = insts.filter((i) => i.dueDate > toDate(asOf));
    const dueO = dueNow.map(outstandingOf);
    const futPrincipal = fut.reduce((a, i) => a + num(i.principalMinor - i.paidPrincipalMinor), 0);
    const duePrincipal = dueO.reduce((a, o) => a + o.PRINCIPAL, 0);
    const lastDue = (await this.prisma.installment.findFirst({ where: { loanId, dueDate: { lte: toDate(asOf) }, status: { not: 'SUPERSEDED' } }, orderBy: { dueDate: 'desc' } }))?.dueDate;
    const er = (loan.earlyRepayment ?? {}) as any;
    const monthsElapsed = loan.commencementDate ? Math.floor(daysBetween(loan.commencementDate.toISOString().slice(0, 10), asOf) / 30.4375) : 0;
    const fee = er.allowed === false ? { type: 'NONE' as const } : er.feeType === 'PCT_OF_PREPAID' ? { type: 'PCT_OF_PREPAID' as const, pct: er.pct ?? 0, capMinor: er.capMinor, appliesWithinMonths: er.windowMonths, monthsElapsed } : er.feeType === 'FIXED' ? { type: 'FIXED' as const, amountMinor: er.fixedMinor ?? 0 } : { type: 'NONE' as const };
    const q = quoteSettlement({ asOf, outstandingPrincipalMinor: futPrincipal, annualRatePct: loan.annualRatePct.toNumber(), interestPaidThrough: (lastDue ?? loan.commencementDate ?? new Date()).toISOString().slice(0, 10), dayCount: loan.dayCount as any, unpaidDueInterestMinor: dueO.reduce((a, o) => a + o.INTEREST, 0), unpaidFeesMinor: dueO.reduce((a, o) => a + o.FEE, 0), unpaidPenaltiesMinor: dueO.reduce((a, o) => a + o.PENALTY, 0), unpaidTaxMinor: dueO.reduce((a, o) => a + o.TAX, 0), earlyRepaymentFee: fee });
    return { ...q, principalMinor: futPrincipal + duePrincipal, totalMinor: q.totalMinor + duePrincipal };
  }

  // ---------------------------------------------------------------- suspense application (run at each due-date boundary by the worker)
  /** Unapplied customer funds are first applied to due items; leftover is applied to principal ONLY if the customer asked for an additional-principal payment. */
  async applySuspense(loanId: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loanId}`);
      const susp = await tx.paymentAllocation.findMany({ where: { loanId, bucket: 'UNAPPLIED', reversed: false }, include: { payment: true } });
      const total = susp.reduce((a, s) => a + num(s.amountMinor), 0);
      if (total <= 0) return;
      const insts = await tx.installment.findMany({ where: { loanId, status: { in: ['DUE', 'PARTIALLY_PAID', 'OVERDUE'] }, dueDate: { lte: new Date() } }, orderBy: { dueDate: 'asc' } });
      const policy = loan.allocationPolicy as unknown as AllocationPolicy;
      const due: DueInstallment[] = insts.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), outstanding: outstandingOf(i) }));
      const wantsPrepay = susp.some((s) => s.payment.intent === 'ADDITIONAL_PRINCIPAL');
      const future = num(loan.outstandingPrincipalMinor) - due.reduce((a, d) => a + d.outstanding.PRINCIPAL, 0);
      const r = allocatePayment(total, due, { order: policy.order ?? DEFAULT_ORDER, allowPrepayment: policy.allowPrepayment, overpayment: wantsPrepay ? 'APPLY_PRINCIPAL' : 'UNAPPLIED' }, future, 'REGULAR');
      const applied = total - r.unappliedMinor;
      if (applied <= 0) return;
      const byInst = new Map(insts.map((i) => [i.number, i]));
      for (const l of r.lines.filter((x) => x.bucket !== 'UNAPPLIED')) {
        if (l.installmentNumber) { const col = ({ PENALTY: 'paidPenaltyMinor', FEE: 'paidFeeMinor', TAX: 'paidTaxMinor', INTEREST: 'paidInterestMinor', PRINCIPAL: 'paidPrincipalMinor' } as any)[l.bucket]; await tx.installment.update({ where: { id: byInst.get(l.installmentNumber)!.id }, data: { [col]: { increment: BigInt(l.amountMinor) } } }); }
        await tx.paymentAllocation.create({ data: { paymentId: susp[0].paymentId, loanId, installmentId: l.installmentNumber ? byInst.get(l.installmentNumber)!.id : null, bucket: l.bucket, amountMinor: BigInt(l.amountMinor) } });
      }
      for (const s of susp) await tx.paymentAllocation.update({ where: { id: s.id }, data: { reversed: true } });
      if (r.unappliedMinor > 0) await tx.paymentAllocation.create({ data: { paymentId: susp[0].paymentId, loanId, bucket: 'UNAPPLIED', amountMinor: BigInt(r.unappliedMinor) } });
      const t = { ...ZERO, ...r.totals } as ReceiptTotals; delete (t as any).UNAPPLIED;
      await this.ledger.post(tx, postSuspenseApplication({ currency: loan.currency, totals: t as any, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `susp:${loanId}:${Date.now()}`, loanId });
      const prepaid = r.totals.PRINCIPAL_PREPAYMENT;
      const paidPrincipal = r.totals.PRINCIPAL + prepaid;
      await tx.loan.update({ where: { id: loanId }, data: { outstandingPrincipalMinor: { decrement: BigInt(paidPrincipal) }, version: { increment: 1 } } });
      if (prepaid > 0) await this.reamortise(tx, loanId, prepaid, (policy as any).prepaymentEffect ?? 'REDUCE_INSTALLMENT');
    });
  }

  /** After a principal prepayment (applied at a due-date boundary, so no stub period): re-amortise the remainder. */
  private async reamortise(tx: Tx, loanId: string, prepaid: number, effect: string) {
    const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId } });
    const all = await tx.installment.findMany({ where: { loanId, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } });
    const settled = all.filter((i) => i.status === 'PAID' || i.dueDate <= new Date());
    const open = all.filter((i) => !settled.includes(i));
    if (!open.length) return;
    const lastPaid = settled[settled.length - 1];
    const opening = num(loan.outstandingPrincipalMinor);
    if (opening <= 0) return;
    const base = { principalMinor: opening, currency: loan.currency, annualRatePct: loan.annualRatePct.toNumber(), termPeriods: open.length, frequency: loan.frequency as any, startDate: (lastPaid?.dueDate ?? loan.commencementDate!).toISOString().slice(0, 10), method: loan.interestMethod as any, dayCount: loan.dayCount as any, numberOffset: lastPaid?.number ?? 0 };
    const fee = open[0] ? num(open[0].feeMinor) : 0;
    let sched = generateSchedule({ ...base, recurringFeeMinor: fee });
    if (effect === 'REDUCE_TERM') {
      const target = num(open[0].principalMinor) + num(open[0].interestMinor);
      for (let n = open.length - 1; n >= 1; n--) { const s = generateSchedule({ ...base, termPeriods: n, recurringFeeMinor: fee }); if (s.regularInstallmentMinor - fee >= target - 1) { sched = s; break; } }
    }
    await persistSchedule(tx, loanId, sched, 'PREPAYMENT');
    await tx.loan.update({ where: { id: loanId }, data: { maturityDate: toDate(sched.maturityDate), nextDueAmountMinor: BigInt(sched.installments[0].totalMinor), nextDueDate: toDate(sched.installments[0].dueDate) } });
  }

  async refund(auth: AuthContext, meta: RequestMeta, loanId: string, amountMinor: number, reason: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `loan:${loanId}`);
      const susp = await tx.paymentAllocation.findMany({ where: { loanId, bucket: 'UNAPPLIED', reversed: false } });
      const held = susp.reduce((a, s) => a + num(s.amountMinor), 0);
      if (amountMinor > held) throw new DomainError('REFUND_EXCEEDS_HELD', 'Refund exceeds unapplied customer funds', 422);
      await this.ledger.post(tx, postRefund({ currency: loan.currency, amountMinor, fromSuspense: true, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId!, valueDate: today(), idempotencyKey: `refund:${loanId}:${auth.user.id}:${Date.now()}`, loanId, createdBy: auth.user.id });
      for (const s of susp) await tx.paymentAllocation.update({ where: { id: s.id }, data: { reversed: true } });
      if (held - amountMinor > 0) await tx.paymentAllocation.create({ data: { paymentId: susp[0].paymentId, loanId, bucket: 'UNAPPLIED', amountMinor: BigInt(held - amountMinor) } });
    });
    await this.audit.record({ event: 'REFUND_ISSUED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'REFUND', reason, details: { amountMinor } });
  }

  list(q: { loanId?: string; customerId?: string; status?: string; take: number; skip: number }) {
    return this.prisma.paymentTransaction.findMany({ where: { ...(q.loanId ? { loanId: q.loanId } : {}), ...(q.customerId ? { customerId: q.customerId } : {}), ...(q.status ? { status: q.status as any } : {}) }, orderBy: { createdAt: 'desc' }, take: q.take, skip: q.skip }).then((r) => r.map((p) => this.view(p)));
  }
}
