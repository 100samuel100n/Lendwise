import { DayCount, Frequency, AprConvention, Quote } from '@lending/engine';
import type { ProductConfig } from '@lending/shared';
export interface FeeBreakdown {
    upfrontPaidMinor: number;
    upfrontDeductedMinor: number;
    financedMinor: number;
    recurringPerInstallmentMinor: number;
    taxOnUpfrontMinor: number;
    lines: {
        code: string;
        name: string;
        amountMinor: number;
        timing: string;
    }[];
}
export declare function computeFees(cfg: Pick<ProductConfig, 'fees' | 'taxRatePct'>, principalMinor: number): FeeBreakdown;
export interface PricingInput {
    cfg: ProductConfig;
    principalMinor: number;
    termPeriods: number;
    frequency: Frequency;
    annualRatePct: number;
    startDate: string;
    firstDueDate?: string;
    interestOnlyPeriods?: number;
    balloonMinor?: number;
    aprConvention: AprConvention;
    dayCount?: DayCount;
}
/** One pricing function used by the public calculator, offers AND origination — so what is shown is what is contracted. */
export declare function priceLoan(i: PricingInput): {
    quote: Quote;
    fees: FeeBreakdown;
};
export declare function validateProductConfig(c: ProductConfig): string[];
