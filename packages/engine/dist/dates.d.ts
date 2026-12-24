/** All dates are ISO calendar dates (YYYY-MM-DD) interpreted in UTC. No time-of-day in schedule maths. */
export type Frequency = 'WEEKLY' | 'BIWEEKLY' | 'FOUR_WEEKLY' | 'SEMI_MONTHLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMI_ANNUAL' | 'ANNUAL';
export type DayCount = 'THIRTY_360_US' | 'THIRTY_E_360' | 'ACT_365' | 'ACT_360' | 'ACT_ACT';
export declare const PERIODS_PER_YEAR: Record<Frequency, number>;
export declare function parseISO(s: string): Date;
export declare function toISO(d: Date): string;
export declare function daysBetween(a: string, b: string): number;
export declare function addDays(s: string, n: number): string;
export declare function daysInMonth(year: number, month0: number): number;
export declare function isLeapYear(y: number): boolean;
export declare function addMonthsClamped(s: string, months: number, anchorDay?: number): string;
/**
 * Date of the n-th period after `start`. Monthly-based frequencies keep the anchor day-of-month
 * (clamped to month end) so that a 31st anchor does not drift to the 28th permanently.
 */
export declare function addPeriods(start: string, freq: Frequency, n: number, anchorDay?: number): string;
export declare function yearFraction(from: string, to: string, dc: DayCount): number;
export declare function maxDate(a: string, b: string): string;
export declare function minDate(a: string, b: string): string;
