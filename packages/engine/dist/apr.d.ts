import { Frequency } from './dates';
import { ScheduleResult } from './schedule';
/** Positive = money received by borrower; negative = money paid by borrower. */
export interface DatedCashflow {
    date: string;
    amountMinor: number;
}
/**
 * EU_ANNEX_I: Directive 2008/48/EC (and UK, CA, AU/NZ comparison-style) — effective annual rate, year = 365 days,
 *             equation of equivalence on actual dates.
 * US_REG_Z:   Regulation Z actuarial method — periodic rate on unit-periods × periods per year.
 * IMPORTANT: this is a reference implementation. Each jurisdiction's legally mandated APR/APRC definition,
 * included charges and rounding/display rules must be reviewed by compliance before a number is shown to customers.
 */
export type AprConvention = 'EU_ANNEX_I' | 'US_REG_Z';
/** Fractional unit-periods between start and date under a payment frequency (Reg Z "unit period" method). */
export declare function unitPeriods(start: string, date: string, freq: Frequency): number;
export declare function computeApr(flows: DatedCashflow[], convention: AprConvention, frequency?: Frequency): {
    aprPct: number;
};
export declare function buildAprCashflows(schedule: ScheduleResult, principalMinor: number, startDate: string, upfrontChargesMinor?: number): DatedCashflow[];
export declare function roundApr(aprPct: number, convention: AprConvention): number;
