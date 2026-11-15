import { AprConvention, buildAprCashflows, computeApr, roundApr } from './apr';
import { ScheduleInput, ScheduleResult, generateSchedule } from './schedule';

export interface QuoteInput {
  schedule: ScheduleInput;
  /** Charges paid by the borrower at drawdown (arrangement/origination fees, taxes on fees) */
  upfrontChargesMinor?: number;
  /** Charges added to the loan balance rather than paid from proceeds */
  financedChargesMinor?: number;
  aprConvention: AprConvention;
}

export interface Quote {
  schedule: ScheduleResult;
  principalMinor: number;
  upfrontChargesMinor: number;
  totalInterestMinor: number;
  recurringFeesMinor: number;
  totalCostOfBorrowingMinor: number;
  totalRepayableMinor: number;
  aprPct: number;
  aprDisplay: number;
  /** An illustration only. It is not an offer and carries no commitment to lend. */
  isIllustrative: true;
}

export function buildQuote(input: QuoteInput): Quote {
  const financed = input.financedChargesMinor ?? 0;
  const upfront = input.upfrontChargesMinor ?? 0;
  const sched = generateSchedule({ ...input.schedule, principalMinor: input.schedule.principalMinor + financed });
  const flows = buildAprCashflows(sched, input.schedule.principalMinor, input.schedule.startDate, upfront);
  const { aprPct } = computeApr(flows, input.aprConvention, input.schedule.frequency);
  const cost = sched.totalInterestMinor + sched.totalFeesMinor + upfront + financed;
  return {
    schedule: sched,
    principalMinor: input.schedule.principalMinor,
    upfrontChargesMinor: upfront,
    totalInterestMinor: sched.totalInterestMinor,
    recurringFeesMinor: sched.totalFeesMinor,
    totalCostOfBorrowingMinor: cost,
    totalRepayableMinor: input.schedule.principalMinor + cost,
    aprPct,
    aprDisplay: roundApr(aprPct, input.aprConvention),
    isIllustrative: true,
  };
}
