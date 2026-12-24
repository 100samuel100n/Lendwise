import { DayCount, Frequency } from './dates';
import { RoundingMode } from './money';
export type InterestMethod = 'ANNUITY' | 'ANNUITY_ACTUAL_DAYS' | 'EQUAL_PRINCIPAL' | 'FLAT_RATE' | 'BULLET';
export interface ScheduleInput {
    principalMinor: number;
    currency: string;
    annualRatePct: number;
    termPeriods: number;
    frequency: Frequency;
    /** Interest start / drawdown date */
    startDate: string;
    firstDueDate?: string;
    method: InterestMethod;
    dayCount?: DayCount;
    rounding?: RoundingMode;
    interestOnlyPeriods?: number;
    balloonMinor?: number;
    recurringFeeMinor?: number;
    /** Used when re-amortising after a rate reset / restructure so numbering continues */
    numberOffset?: number;
    anchorDay?: number;
}
export interface Installment {
    number: number;
    dueDate: string;
    openingPrincipalMinor: number;
    principalMinor: number;
    interestMinor: number;
    feeMinor: number;
    totalMinor: number;
    closingPrincipalMinor: number;
    /** days since previous due date (or start date for the first instalment) */
    days: number;
}
export interface ScheduleResult {
    installments: Installment[];
    regularInstallmentMinor: number;
    totalPrincipalMinor: number;
    totalInterestMinor: number;
    totalFeesMinor: number;
    totalPayableMinor: number;
    maturityDate: string;
}
export declare function generateSchedule(input: ScheduleInput): ScheduleResult;
/** Re-amortise the remainder of a schedule after a variable-rate reset or a restructure. */
export declare function reamortizeFrom(base: ScheduleInput, existing: Installment[], afterInstallmentNumber: number, change: {
    newAnnualRatePct?: number;
    newRemainingPeriods?: number;
    newFrequency?: Frequency;
    extraPrincipalMinor?: number;
}): ScheduleResult;
