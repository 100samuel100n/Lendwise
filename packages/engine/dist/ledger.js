"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ACCOUNTS = void 0;
exports.assertBalanced = assertBalanced;
exports.postDisbursement = postDisbursement;
exports.postFeeCharge = postFeeCharge;
exports.postInterestAccrual = postInterestAccrual;
exports.postPenaltyCharge = postPenaltyCharge;
exports.postRepayment = postRepayment;
exports.postSuspenseApplication = postSuspenseApplication;
exports.postRefund = postRefund;
exports.reverseJournal = reverseJournal;
exports.postChargeOff = postChargeOff;
exports.postRecovery = postRecovery;
exports.postFxRealization = postFxRealization;
exports.postWriteOffRebate = postWriteOffRebate;
/**
 * Double-entry posting templates. Logical account codes are resolved to concrete ledger accounts
 * (per entity + currency) by the accounting module. Every posting must balance; history is never overwritten —
 * corrections are new, reversing entries.
 */
exports.ACCOUNTS = {
    CASH: 'CASH', // settlement / funding bank accounts (asset)
    DISBURSEMENT_CLEARING: 'DISBURSEMENT_CLEARING',
    LOAN_PRINCIPAL: 'LOAN_PRINCIPAL_RECEIVABLE',
    INTEREST_RECEIVABLE: 'INTEREST_RECEIVABLE',
    FEES_RECEIVABLE: 'FEES_RECEIVABLE',
    PENALTY_RECEIVABLE: 'PENALTY_RECEIVABLE',
    TAX_PAYABLE: 'TAX_PAYABLE',
    SUSPENSE: 'SUSPENSE_UNAPPLIED', // liability: customer money not yet allocated
    REFUNDS_PAYABLE: 'REFUNDS_PAYABLE',
    INTEREST_INCOME: 'INTEREST_INCOME',
    FEE_INCOME: 'FEE_INCOME',
    PENALTY_INCOME: 'PENALTY_INCOME',
    RECOVERIES_INCOME: 'RECOVERIES_INCOME',
    CREDIT_LOSS_EXPENSE: 'CREDIT_LOSS_EXPENSE',
    FX_GAIN_LOSS: 'FX_GAIN_LOSS',
};
function assertBalanced(j) {
    let d = 0;
    let c = 0;
    for (const l of j.lines) {
        if (!Number.isInteger(l.debitMinor) || !Number.isInteger(l.creditMinor) || l.debitMinor < 0 || l.creditMinor < 0) {
            throw new Error('Journal lines must be non-negative integers');
        }
        if (l.debitMinor > 0 && l.creditMinor > 0)
            throw new Error('A line cannot be both debit and credit');
        d += l.debitMinor;
        c += l.creditMinor;
    }
    if (d !== c || d === 0)
        throw new Error(`Unbalanced or empty journal (${d} vs ${c})`);
}
const dr = (account, amount, memo) => ({ account, debitMinor: amount, creditMinor: 0, memo });
const cr = (account, amount, memo) => ({ account, debitMinor: 0, creditMinor: amount, memo });
const nonZero = (lines) => lines.filter((l) => l.debitMinor + l.creditMinor > 0);
const make = (kind, currency, memo, lines) => {
    const j = { kind, currency, memo, lines: nonZero(lines) };
    assertBalanced(j);
    return j;
};
/** Cash leaves to the borrower. Fees collected out of proceeds reduce cash paid. */
function postDisbursement(a) {
    const fee = a.feesDeductedFromProceedsMinor ?? 0;
    return make('DISBURSEMENT', a.currency, `Disbursement ${a.loanRef}`, [
        dr(exports.ACCOUNTS.LOAN_PRINCIPAL, a.principalMinor),
        cr(exports.ACCOUNTS.CASH, a.principalMinor - fee),
        cr(exports.ACCOUNTS.FEES_RECEIVABLE, fee, 'Fee collected from proceeds'),
    ]);
}
function postFeeCharge(a) {
    const tax = a.taxMinor ?? 0;
    return make('FEE_CHARGE', a.currency, `${a.description} ${a.loanRef}`, [
        dr(exports.ACCOUNTS.FEES_RECEIVABLE, a.amountMinor + tax),
        cr(exports.ACCOUNTS.FEE_INCOME, a.amountMinor),
        cr(exports.ACCOUNTS.TAX_PAYABLE, tax),
    ]);
}
function postInterestAccrual(a) {
    return make('INTEREST_ACCRUAL', a.currency, `Interest accrual ${a.loanRef} ${a.asOf}`, [
        dr(exports.ACCOUNTS.INTEREST_RECEIVABLE, a.amountMinor),
        cr(exports.ACCOUNTS.INTEREST_INCOME, a.amountMinor),
    ]);
}
function postPenaltyCharge(a) {
    return make('PENALTY_CHARGE', a.currency, `Penalty ${a.loanRef}`, [dr(exports.ACCOUNTS.PENALTY_RECEIVABLE, a.amountMinor), cr(exports.ACCOUNTS.PENALTY_INCOME, a.amountMinor)]);
}
function postRepayment(a) {
    const t = a.totals;
    const total = t.PENALTY + t.FEE + t.TAX + t.INTEREST + t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT + t.UNAPPLIED;
    return make('REPAYMENT', a.currency, `Payment ${a.paymentRef} ${a.loanRef}`, [
        dr(exports.ACCOUNTS.CASH, total),
        cr(exports.ACCOUNTS.PENALTY_RECEIVABLE, t.PENALTY),
        cr(exports.ACCOUNTS.FEES_RECEIVABLE, t.FEE),
        cr(exports.ACCOUNTS.TAX_PAYABLE, t.TAX),
        cr(exports.ACCOUNTS.INTEREST_RECEIVABLE, t.INTEREST),
        cr(exports.ACCOUNTS.LOAN_PRINCIPAL, t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT),
        cr(exports.ACCOUNTS.SUSPENSE, t.UNAPPLIED, 'Unapplied customer funds'),
    ]);
}
/** Move money out of suspense into the loan once it can be applied. */
function postSuspenseApplication(a) {
    const t = a.totals;
    const total = t.PENALTY + t.FEE + t.TAX + t.INTEREST + t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT;
    return make('SUSPENSE_APPLICATION', a.currency, `Apply suspense ${a.loanRef}`, [
        dr(exports.ACCOUNTS.SUSPENSE, total),
        cr(exports.ACCOUNTS.PENALTY_RECEIVABLE, t.PENALTY),
        cr(exports.ACCOUNTS.FEES_RECEIVABLE, t.FEE),
        cr(exports.ACCOUNTS.TAX_PAYABLE, t.TAX),
        cr(exports.ACCOUNTS.INTEREST_RECEIVABLE, t.INTEREST),
        cr(exports.ACCOUNTS.LOAN_PRINCIPAL, t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT),
    ]);
}
function postRefund(a) {
    return make('REFUND', a.currency, `Refund ${a.loanRef}`, [dr(a.fromSuspense ? exports.ACCOUNTS.SUSPENSE : exports.ACCOUNTS.REFUNDS_PAYABLE, a.amountMinor), cr(exports.ACCOUNTS.CASH, a.amountMinor)]);
}
/** Correcting entry: mirrors an existing journal. Original is never modified. */
function reverseJournal(original, reason) {
    return make('REVERSAL', original.currency, `Reversal: ${reason}`, original.lines.map((l) => ({ account: l.account, debitMinor: l.creditMinor, creditMinor: l.debitMinor, memo: l.memo })));
}
function postChargeOff(a) {
    const total = a.principalMinor + a.interestMinor + a.feesMinor + a.penaltyMinor;
    return make('CHARGE_OFF', a.currency, `Charge-off ${a.loanRef}`, [
        dr(exports.ACCOUNTS.CREDIT_LOSS_EXPENSE, total),
        cr(exports.ACCOUNTS.LOAN_PRINCIPAL, a.principalMinor),
        cr(exports.ACCOUNTS.INTEREST_RECEIVABLE, a.interestMinor),
        cr(exports.ACCOUNTS.FEES_RECEIVABLE, a.feesMinor),
        cr(exports.ACCOUNTS.PENALTY_RECEIVABLE, a.penaltyMinor),
    ]);
}
function postRecovery(a) {
    return make('RECOVERY', a.currency, `Recovery ${a.loanRef}`, [dr(exports.ACCOUNTS.CASH, a.amountMinor), cr(exports.ACCOUNTS.RECOVERIES_INCOME, a.amountMinor)]);
}
/** Realised FX gain/loss between funding and settlement currency (expressed in the reporting/functional currency). */
function postFxRealization(a) {
    const amt = Math.abs(a.gainMinor);
    return make('FX_REALIZATION', a.currency, `Realised FX ${a.loanRef}`, a.gainMinor >= 0 ? [dr(exports.ACCOUNTS.CASH, amt), cr(exports.ACCOUNTS.FX_GAIN_LOSS, amt)] : [dr(exports.ACCOUNTS.FX_GAIN_LOSS, amt), cr(exports.ACCOUNTS.CASH, amt)]);
}
function postWriteOffRebate(a) {
    return make('INTEREST_REVERSAL', a.currency, `Interest reversal ${a.loanRef}`, [dr(exports.ACCOUNTS.INTEREST_INCOME, a.interestMinor), cr(exports.ACCOUNTS.INTEREST_RECEIVABLE, a.interestMinor)]);
}
//# sourceMappingURL=ledger.js.map