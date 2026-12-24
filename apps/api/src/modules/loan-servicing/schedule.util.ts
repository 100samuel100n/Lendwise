import { Installment, ScheduleResult } from '@lending/engine';
import type { Tx } from '../../common/types';
import { toDate } from '../../common/http';

/** Persist an engine schedule as a new active version (previous versions are superseded, never deleted). */
export async function persistSchedule(tx: Tx, loanId: string, schedule: ScheduleResult, reason: string, createdBy?: string, taxRatePct = 0) {
  const last = await tx.repaymentSchedule.findFirst({ where: { loanId }, orderBy: { version: 'desc' } });
  await tx.repaymentSchedule.updateMany({ where: { loanId, active: true }, data: { active: false } });
  const sch = await tx.repaymentSchedule.create({ data: { loanId, version: (last?.version ?? 0) + 1, reason, active: true, createdBy, totals: { principal: schedule.totalPrincipalMinor, interest: schedule.totalInterestMinor, fees: schedule.totalFeesMinor, payable: schedule.totalPayableMinor, maturityDate: schedule.maturityDate } } });
  // supersede still-open installments of older versions
  await tx.installment.updateMany({ where: { loanId, scheduleId: { not: sch.id }, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, data: { status: 'SUPERSEDED' } });
  await tx.installment.createMany({ data: schedule.installments.map((i: Installment) => ({ scheduleId: sch.id, loanId, number: i.number, dueDate: toDate(i.dueDate), principalMinor: BigInt(i.principalMinor), interestMinor: BigInt(i.interestMinor), feeMinor: BigInt(i.feeMinor), taxMinor: 0n })) });
  return sch;
}

export const outstandingOf = (i: { principalMinor: bigint; interestMinor: bigint; feeMinor: bigint; taxMinor: bigint; penaltyMinor: bigint; paidPrincipalMinor: bigint; paidInterestMinor: bigint; paidFeeMinor: bigint; paidTaxMinor: bigint; paidPenaltyMinor: bigint }) => ({
  PENALTY: Number(i.penaltyMinor - i.paidPenaltyMinor), FEE: Number(i.feeMinor - i.paidFeeMinor), TAX: Number(i.taxMinor - i.paidTaxMinor), INTEREST: Number(i.interestMinor - i.paidInterestMinor), PRINCIPAL: Number(i.principalMinor - i.paidPrincipalMinor),
});
