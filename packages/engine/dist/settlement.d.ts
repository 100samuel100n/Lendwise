import { DayCount } from './dates';
import { RoundingMode } from './money';
export type EarlyRepaymentFeeRule = {
    type: 'NONE';
} | {
    type: 'PCT_OF_PREPAID';
    pct: number;
    capMinor?: number;
    appliesWithinMonths?: number;
    monthsElapsed?: number;
} | {
    type: 'FIXED';
    amountMinor: number;
};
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
export declare function quoteSettlement(i: SettlementInput): SettlementQuote;
/**
 * Distribute scheduled interest of one instalment evenly per day so the interest receivable on the due date
 * equals the scheduled interest exactly (ledger ties to schedule).
 */
export declare function dailyAccrualPlan(scheduledInterestMinor: number, periodStart: string, periodEnd: string): {
    date: string;
    amountMinor: number;
}[];
