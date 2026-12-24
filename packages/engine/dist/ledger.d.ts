/**
 * Double-entry posting templates. Logical account codes are resolved to concrete ledger accounts
 * (per entity + currency) by the accounting module. Every posting must balance; history is never overwritten —
 * corrections are new, reversing entries.
 */
export declare const ACCOUNTS: {
    readonly CASH: "CASH";
    readonly DISBURSEMENT_CLEARING: "DISBURSEMENT_CLEARING";
    readonly LOAN_PRINCIPAL: "LOAN_PRINCIPAL_RECEIVABLE";
    readonly INTEREST_RECEIVABLE: "INTEREST_RECEIVABLE";
    readonly FEES_RECEIVABLE: "FEES_RECEIVABLE";
    readonly PENALTY_RECEIVABLE: "PENALTY_RECEIVABLE";
    readonly TAX_PAYABLE: "TAX_PAYABLE";
    readonly SUSPENSE: "SUSPENSE_UNAPPLIED";
    readonly REFUNDS_PAYABLE: "REFUNDS_PAYABLE";
    readonly INTEREST_INCOME: "INTEREST_INCOME";
    readonly FEE_INCOME: "FEE_INCOME";
    readonly PENALTY_INCOME: "PENALTY_INCOME";
    readonly RECOVERIES_INCOME: "RECOVERIES_INCOME";
    readonly CREDIT_LOSS_EXPENSE: "CREDIT_LOSS_EXPENSE";
    readonly FX_GAIN_LOSS: "FX_GAIN_LOSS";
};
export type AccountCode = (typeof ACCOUNTS)[keyof typeof ACCOUNTS];
export interface JournalLineDraft {
    account: AccountCode;
    debitMinor: number;
    creditMinor: number;
    memo?: string;
}
export interface JournalDraft {
    kind: string;
    currency: string;
    memo: string;
    lines: JournalLineDraft[];
}
export declare function assertBalanced(j: JournalDraft): void;
/** Cash leaves to the borrower. Fees collected out of proceeds reduce cash paid. */
export declare function postDisbursement(a: {
    currency: string;
    principalMinor: number;
    feesDeductedFromProceedsMinor?: number;
    loanRef: string;
}): JournalDraft;
export declare function postFeeCharge(a: {
    currency: string;
    amountMinor: number;
    taxMinor?: number;
    loanRef: string;
    description: string;
}): JournalDraft;
export declare function postInterestAccrual(a: {
    currency: string;
    amountMinor: number;
    loanRef: string;
    asOf: string;
}): JournalDraft;
export declare function postPenaltyCharge(a: {
    currency: string;
    amountMinor: number;
    loanRef: string;
}): JournalDraft;
export interface ReceiptTotals {
    PENALTY: number;
    FEE: number;
    TAX: number;
    INTEREST: number;
    PRINCIPAL: number;
    PRINCIPAL_PREPAYMENT: number;
    UNAPPLIED: number;
}
export declare function postRepayment(a: {
    currency: string;
    totals: ReceiptTotals;
    loanRef: string;
    paymentRef: string;
}): JournalDraft;
/** Move money out of suspense into the loan once it can be applied. */
export declare function postSuspenseApplication(a: {
    currency: string;
    totals: Omit<ReceiptTotals, 'UNAPPLIED'>;
    loanRef: string;
}): JournalDraft;
export declare function postRefund(a: {
    currency: string;
    amountMinor: number;
    fromSuspense: boolean;
    loanRef: string;
}): JournalDraft;
/** Correcting entry: mirrors an existing journal. Original is never modified. */
export declare function reverseJournal(original: JournalDraft, reason: string): JournalDraft;
export declare function postChargeOff(a: {
    currency: string;
    principalMinor: number;
    interestMinor: number;
    feesMinor: number;
    penaltyMinor: number;
    loanRef: string;
}): JournalDraft;
export declare function postRecovery(a: {
    currency: string;
    amountMinor: number;
    loanRef: string;
}): JournalDraft;
/** Realised FX gain/loss between funding and settlement currency (expressed in the reporting/functional currency). */
export declare function postFxRealization(a: {
    currency: string;
    gainMinor: number;
    loanRef: string;
}): JournalDraft;
export declare function postWriteOffRebate(a: {
    currency: string;
    interestMinor: number;
    loanRef: string;
}): JournalDraft;
