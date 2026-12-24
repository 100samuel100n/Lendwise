/**
 * Payment allocation waterfall. Never "subtract from balance": every amount lands in a named bucket,
 * which maps 1:1 to ledger postings (see ledger.ts).
 */
export type Bucket = 'PENALTY' | 'FEE' | 'TAX' | 'INTEREST' | 'PRINCIPAL';
export type AllocationTarget = Bucket | 'PRINCIPAL_PREPAYMENT' | 'UNAPPLIED';
export interface DueBuckets {
    PENALTY: number;
    FEE: number;
    TAX: number;
    INTEREST: number;
    PRINCIPAL: number;
}
export interface DueInstallment {
    number: number;
    dueDate: string;
    outstanding: DueBuckets;
}
export interface AllocationPolicy {
    /** Order inside one instalment. Configured per country/product by compliance (some markets restrict penalty-first). */
    order: Bucket[];
    allowPrepayment: boolean;
    /** What to do with money left after all due items are cleared */
    overpayment: 'APPLY_PRINCIPAL' | 'UNAPPLIED';
}
export type PaymentIntent = 'REGULAR' | 'ADDITIONAL_PRINCIPAL' | 'EARLY_SETTLEMENT';
export interface AllocationLine {
    installmentNumber: number | null;
    bucket: AllocationTarget;
    amountMinor: number;
}
export interface AllocationResult {
    lines: AllocationLine[];
    totals: Record<AllocationTarget, number>;
    unappliedMinor: number;
    remainingDue: DueBuckets;
}
export declare const DEFAULT_ORDER: Bucket[];
export declare function allocatePayment(amountMinor: number, due: DueInstallment[], policy: AllocationPolicy, futurePrincipalOutstandingMinor: number, intent?: PaymentIntent): AllocationResult;
