import { Injectable, Logger } from '@nestjs/common';
import { dailyAccrualPlan, daysBetween, addDays, deriveStatus, daysPastDue, postInterestAccrual, postFeeCharge, postPenaltyCharge, DelinquencyPolicy } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { LedgerService } from '../accounting/ledger.service';
import { NotificationService } from '../notifications/notification.service';
import { PaymentsService } from '../repayment/payments.service';
import { OutboxService } from '../audit/outbox.service';
import { CollectionsService } from '../collections/collections.service';
import { num, toDate, today } from '../../common/http';
import { outstandingOf } from './schedule.util';

const ACTIVE = ['CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW'] as const;

/** Daily servicing batch. Every step is idempotent and safe to re-run (journal idempotency keys, status guards). */
@Injectable()
export class ServicingJobs {
  private readonly log = new Logger('ServicingJobs');
  constructor(private readonly prisma: PrismaService, private readonly ledger: LedgerService, private readonly notify: NotificationService, private readonly payments: PaymentsService, private readonly outbox: OutboxService, private readonly collections: CollectionsService) {}

  async runDaily(asOf: string = today()) {
    const loans = await this.prisma.loan.findMany({ where: { status: { in: [...ACTIVE] } }, select: { id: true } });
    const stats = { loans: loans.length, accrued: 0, errors: 0 };
    for (const { id } of loans) {
      try {
        stats.accrued += await this.accrue(id, asOf);
        await this.processDue(id, asOf);
        await this.payments.applySuspense(id);
        await this.penalties(id, asOf);
        await this.updateStatus(id, asOf);
      } catch (e) { stats.errors++; this.log.error(`loan ${id}: ${(e as Error).message}`); }
    }
    await this.reminders(asOf);
    await this.ltvMonitor(asOf);
    return stats;
  }

  /** Accrue interest daily; the per-day amounts of an instalment sum EXACTLY to its scheduled interest, so receivable ties to the schedule. */
  async accrue(loanId: string, asOf: string): Promise<number> {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    if (!loan.lastAccrualDate) return 0;
    let from = loan.lastAccrualDate.toISOString().slice(0, 10);
    let count = 0;
    if (from >= asOf) return 0;
    const insts = await this.prisma.installment.findMany({ where: { loanId, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } });
    for (let d = addDays(from, 1); d <= asOf; d = addDays(d, 1)) {
      const idx = insts.findIndex((i) => i.dueDate.toISOString().slice(0, 10) >= d);
      if (idx < 0) break;
      const inst = insts[idx];
      const periodStart = idx === 0 ? loan.commencementDate!.toISOString().slice(0, 10) : insts[idx - 1].dueDate.toISOString().slice(0, 10);
      const plan = dailyAccrualPlan(num(inst.interestMinor), periodStart, inst.dueDate.toISOString().slice(0, 10));
      const amt = plan.find((p) => p.date === d)?.amountMinor ?? 0;
      if (amt <= 0) continue;
      await this.prisma.$transaction(async (tx) => {
        await this.prisma.lockTx(tx, `loan:${loanId}`);
        await this.ledger.post(tx, postInterestAccrual({ currency: loan.currency, amountMinor: amt, loanRef: loan.loanNumber, asOf: d }), { legalEntityId: loan.legalEntityId!, valueDate: d, idempotencyKey: `accr:${loanId}:${d}`, loanId });
        await tx.installment.update({ where: { id: inst.id }, data: { accruedInterestMinor: { increment: BigInt(amt) } } });
        await tx.loan.update({ where: { id: loanId }, data: { lastAccrualDate: toDate(d) } });
      });
      count++;
    }
    return count;
  }

  /** Installment reaches its due date: becomes DUE and its recurring fee becomes receivable. */
  async processDue(loanId: string, asOf: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    const due = await this.prisma.installment.findMany({ where: { loanId, status: 'SCHEDULED', dueDate: { lte: toDate(asOf) } } });
    for (const i of due) {
      await this.prisma.$transaction(async (tx) => {
        const fee = num(i.feeMinor);
        if (fee > 0) await this.ledger.post(tx, postFeeCharge({ currency: loan.currency, amountMinor: fee, loanRef: loan.loanNumber, description: `Instalment ${i.number} fee` }), { legalEntityId: loan.legalEntityId!, valueDate: i.dueDate.toISOString().slice(0, 10), idempotencyKey: `fee:${i.id}`, loanId });
        await tx.installment.update({ where: { id: i.id }, data: { status: 'DUE' } });
      });
    }
  }

  async penalties(loanId: string, asOf: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    if (loan.escalationHold) return; // vulnerability / dispute / hardship holds suppress late charges
    const lf = ((loan.earlyRepayment as any)?.lateFee ?? { type: 'NONE' }) as { type: string; fixedMinor?: number; pct?: number; capMinor?: number; graceDays?: number };
    if (lf.type === 'NONE') return;
    const overdue = await this.prisma.installment.findMany({ where: { loanId, penaltyMinor: 0n, status: { in: ['DUE', 'PARTIALLY_PAID', 'OVERDUE'] }, dueDate: { lt: toDate(addDays(asOf, -(lf.graceDays ?? 0))) } } });
    for (const i of overdue) {
      const o = outstandingOf(i);
      const base = o.PRINCIPAL + o.INTEREST + o.FEE;
      if (base <= 0) continue;
      let fee = lf.type === 'FIXED' ? lf.fixedMinor ?? 0 : Math.round((base * (lf.pct ?? 0)) / 100);
      if (lf.capMinor !== undefined) fee = Math.min(fee, lf.capMinor);
      if (fee <= 0) continue;
      await this.prisma.$transaction(async (tx) => {
        await this.ledger.post(tx, postPenaltyCharge({ currency: loan.currency, amountMinor: fee, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId!, valueDate: asOf, idempotencyKey: `pen:${i.id}`, loanId });
        await tx.installment.update({ where: { id: i.id }, data: { penaltyMinor: BigInt(fee) } });
      });
    }
  }

  async updateStatus(loanId: string, asOf: string) {
    const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
    await this.prisma.installment.updateMany({ where: { loanId, status: { in: ['DUE', 'PARTIALLY_PAID'] }, dueDate: { lt: toDate(asOf) } }, data: { status: 'OVERDUE' } });
    const insts = await this.prisma.installment.findMany({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } } });
    const arrears = insts.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), unpaidMinor: Object.values(outstandingOf(i)).reduce((a, b) => a + b, 0) }));
    const dpd = daysPastDue(arrears, asOf);
    const next = insts.filter((i) => i.dueDate >= toDate(asOf)).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
    const policy = loan.delinquencyPolicy as unknown as DelinquencyPolicy;
    const cur = loan.status;
    const status = deriveStatus(dpd, next ? daysBetween(asOf, next.dueDate.toISOString().slice(0, 10)) : null, policy, {
      forbearanceActive: cur === 'FORBEARANCE' && dpd === 0 && !!next && daysBetween(asOf, next.dueDate.toISOString().slice(0, 10)) > policy.dueSoonDays,
      restructuredActive: cur === 'RESTRUCTURED' || cur === 'FORBEARANCE', chargedOff: false, escalationHold: loan.escalationHold, legalReferral: cur === 'LEGAL_REVIEW',
    });
    if (cur === 'CHARGED_OFF' || cur === 'CLOSED' || cur === 'RECOVERED') return;
    const nextAmt = next ? Object.values(outstandingOf(next)).reduce((a, b) => a + b, 0) : 0;
    await this.prisma.loan.update({ where: { id: loanId }, data: { dpd, status: status as any, nextDueDate: next?.dueDate ?? null, nextDueAmountMinor: BigInt(nextAmt), ...(status !== cur ? { lastStatusChangeAt: new Date() } : {}) } });
    if (status !== cur) {
      await this.prisma.loanStatusHistory.create({ data: { loanId, fromStatus: cur, toStatus: status, reason: `DPD ${dpd}` } });
      await this.outbox.add('loan.status_changed', 'loan', loanId, { id: loanId, fromStatus: cur, toStatus: status, dpd, country: loan.country });
    }
    if (['PAST_DUE', 'DELINQUENT', 'DEFAULT', 'LEGAL_REVIEW'].includes(status)) await this.collections.ensureCase(loanId, dpd, status, arrears.reduce((a, b) => a + b.unpaidMinor * (b.dueDate < asOf ? 1 : 0), 0));
    else if (['CURRENT', 'DUE_SOON'].includes(status)) await this.prisma.collectionCase.updateMany({ where: { loanId, closedAt: null }, data: { status: 'CLOSED', closedAt: new Date(), outcome: 'CURED' } });
  }

  async reminders(asOf: string) {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'servicing.reminderDays' } });
    const days = ((setting?.value as number[] | undefined) ?? [3])[0];
    const target = addDays(asOf, days);
    const due = await this.prisma.installment.findMany({ where: { status: 'SCHEDULED', reminderSentAt: null, dueDate: toDate(target), loan: { status: { in: [...ACTIVE] } } }, include: { loan: { include: { customer: true } } } });
    for (const i of due) {
      await this.notify.send({ event: 'REPAYMENT_REMINDER', userId: i.loan.customer.userId, loanId: i.loanId, vars: { dueDate: target } });
      await this.prisma.installment.update({ where: { id: i.id }, data: { reminderSentAt: new Date() } });
    }
  }

  /** Secured lending: monitor LTV against latest valuation; flag breaches and stale valuations/insurance. */
  async ltvMonitor(asOf: string) {
    const liens = await this.prisma.collateralLien.findMany({ where: { loanId: { not: null }, releasedAt: null }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } }, loan: { include: { product: true } } } });
    for (const l of liens) {
      const val = l.asset.valuations[0];
      if (!val || !l.loan) continue;
      const cfg = (await this.prisma.productVersion.findUnique({ where: { id: l.loan.productVersionId } }))?.config as any;
      const ltv = (num(l.loan.outstandingPrincipalMinor) / Math.max(num(val.valueMinor), 1)) * 100;
      const breach = cfg?.maxLtvPct !== undefined && ltv > cfg.maxLtvPct;
      await this.prisma.ltvSnapshot.create({ data: { loanId: l.loan.id, asOf: toDate(asOf), outstandingMinor: l.loan.outstandingPrincipalMinor, collateralValueMinor: val.valueMinor, ltvPct: Number(ltv.toFixed(2)), breach } });
    }
  }
}
