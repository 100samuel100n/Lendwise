/**
 * Money is ALWAYS handled as integer minor units (cents, pence, ...). Never floats at rest.
 * Floating point is only used transiently inside calculations and is rounded explicitly.
 */
export type RoundingMode = 'HALF_UP' | 'HALF_EVEN' | 'DOWN' | 'UP';
export declare function currencyExponent(currency: string): number;
/** Round a (transient) float to an integer using the given mode. Guards against binary float artefacts. */
export declare function roundMinor(value: number, mode?: RoundingMode): number;
export declare function toMinor(amount: number | string, currency: string, mode?: RoundingMode): number;
export declare function fromMinor(minor: number, currency: string): number;
export declare function formatMoney(minor: number, currency: string, locale?: string): string;
/** Split `total` across `n` buckets as evenly as possible, remainder distributed to the first buckets. */
export declare function splitEvenly(total: number, n: number): number[];
export declare function sum(values: number[]): number;
