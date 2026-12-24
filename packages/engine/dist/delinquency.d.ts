export type LoanStatus = 'CURRENT' | 'DUE_SOON' | 'PAST_DUE' | 'DELINQUENT' | 'RESTRUCTURED' | 'FORBEARANCE' | 'DEFAULT' | 'LEGAL_REVIEW' | 'CHARGED_OFF' | 'RECOVERED' | 'CLOSED';
export interface DelinquencyPolicy {
    dueSoonDays: number;
    pastDueFromDays: number;
    delinquentFromDays: number;
    defaultFromDays: number;
    legalReviewFromDays?: number;
    chargeOffFromDays?: number;
}
export interface Arrears {
    number: number;
    dueDate: string;
    unpaidMinor: number;
}
export declare function daysPastDue(arrears: Arrears[], asOf: string): number;
export declare function nextDue(arrears: Arrears[], asOf: string): Arrears | undefined;
export interface StatusFlags {
    forbearanceActive?: boolean;
    restructuredActive?: boolean;
    legalReferral?: boolean;
    chargedOff?: boolean;
    fullyPaid?: boolean;
    recoveredAfterChargeOff?: boolean;
    /** Vulnerability / dispute holds suppress escalation to legal & default notices until reviewed */
    escalationHold?: boolean;
}
export declare function deriveStatus(dpd: number, daysToNextDue: number | null, policy: DelinquencyPolicy, flags?: StatusFlags): LoanStatus;
export declare function dpdBucket(dpd: number): '0' | '1-29' | '30-59' | '60-89' | '90+';
