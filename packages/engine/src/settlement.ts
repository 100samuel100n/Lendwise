import { DayCount, daysBetween, yearFraction } from './dates';
import { RoundingMode, roundMinor } from './money';

export type EarlyRepaymentFeeRule =
  | { type: 'NONE' }
  | { type: 'PCT_OF_PREPAID'; pct: number; capMinor?: number; appliesWithinMonths?: number; monthsElapsed?: number }
  | { type: 'FIXED'; amountMinor: number };

export interface SettlementInput {
  asOf: string;
  outstandingPrincipalMinor: number;
  annualRatePct: number;
  /** Date up to which interest has already been billed/paid (last due date paid) */
  interestPaidThrough: string;
  dayCount: DayCount;
  unpaidDueInterestMinor: number;
  unpaidFeesMinor: number;
  unpaidPenaltiesMinor: number;
  unpaidTaxMinor: number;
  earlyRepaymentFee: EarlyRepaymentFeeRule;
  rounding?: RoundingMode;
}

export interface SettlementQuote {
  asOf: string;
  principalMinor: number;
  accruedInterestMinor: number;
  dueInterestMinor: number;
  feesMinor: number;
  penaltiesMinor: number;
  taxMinor: number;
  earlyRepaymentFeeMinor: number;
  totalMinor: number;
  perDiemMinor: number;
  validForDays: number;
}

export function quoteSettlement(i: SettlementInput): SettlementQuote {
  const mode = i.rounding ?? 'HALF_UP';
  const days = Math.max(daysBetween(i.interestPaidThrough, i.asOf), 0);
  const accrued = roundMinor(i.outstandingPrincipalMinor * (i.annualRatePct / 100) * yearFraction(i.interestPaidThrough, i.asOf, i.dayCount) * (days > 0 ? 1 : 0), mode);
  let fee = 0;
  const r = i.earlyRepaymentFee;
  if (r.type === 'FIXED') fee = r.amountMinor;
  if (r.type === 'PCT_OF_PREPAID') {
    const inWindow = r.appliesWithinMonths === undefined || r.monthsElapsed === undefined || r.monthsElapsed <= r.appliesWithinMonths;
    if (inWindow) fee = roundMinor(i.outstandingPrincipalMinor * (r.pct / 100), mode);
    if (r.capMinor !== undefined) fee = Math.min(fee, r.capMinor);
  }
  const perDiem = roundMinor(i.outstandingPrincipalMinor * (i.annualRatePct / 100) / 365, mode);
  const total = i.outstandingPrincipalMinor + accrued + i.unpaidDueInterestMinor + i.unpaidFeesMinor + i.unpaidPenaltiesMinor + i.unpaidTaxMinor + fee;
  return {
    asOf: i.asOf,
    principalMinor: i.outstandingPrincipalMinor,
    accruedInterestMinor: accrued,
    dueInterestMinor: i.unpaidDueInterestMinor,
    feesMinor: i.unpaidFeesMinor,
    penaltiesMinor: i.unpaidPenaltiesMinor,
    taxMinor: i.unpaidTaxMinor,
    earlyRepaymentFeeMinor: fee,
    totalMinor: total,
    perDiemMinor: perDiem,
    validForDays: 7,
  };
}

/**
 * Distribute scheduled interest of one instalment evenly per day so the interest receivable on the due date
 * equals the scheduled interest exactly (ledger ties to schedule).
 */
export function dailyAccrualPlan(scheduledInterestMinor: number, periodStart: string, periodEnd: string): { date: string; amountMinor: number }[] {
  const days = daysBetween(periodStart, periodEnd);
  if (days <= 0) return [];
  const base = Math.trunc(scheduledInterestMinor / days);
  let rem = scheduledInterestMinor - base * days;
  const out: { date: string; amountMinor: number }[] = [];
  for (let k = 1; k <= days; k++) {
    const d = new Date(Date.parse(periodStart + 'T00:00:00Z') + k * 86_400_000).toISOString().slice(0, 10);
    out.push({ date: d, amountMinor: base + (rem > 0 ? 1 : 0) });
    if (rem > 0) rem--;
  }
  return out;
}
