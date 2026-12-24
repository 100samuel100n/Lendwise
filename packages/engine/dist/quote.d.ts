import { AprConvention } from './apr';
import { ScheduleInput, ScheduleResult } from './schedule';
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
export declare function buildQuote(input: QuoteInput): Quote;
