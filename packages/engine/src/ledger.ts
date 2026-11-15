/**
 * Double-entry posting templates. Logical account codes are resolved to concrete ledger accounts
 * (per entity + currency) by the accounting module. Every posting must balance; history is never overwritten —
 * corrections are new, reversing entries.
 */
export const ACCOUNTS = {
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
} as const;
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

export function assertBalanced(j: JournalDraft): void {
  let d = 0;
  let c = 0;
  for (const l of j.lines) {
    if (!Number.isInteger(l.debitMinor) || !Number.isInteger(l.creditMinor) || l.debitMinor < 0 || l.creditMinor < 0) {
      throw new Error('Journal lines must be non-negative integers');
    }
    if (l.debitMinor > 0 && l.creditMinor > 0) throw new Error('A line cannot be both debit and credit');
    d += l.debitMinor;
    c += l.creditMinor;
  }
  if (d !== c || d === 0) throw new Error(`Unbalanced or empty journal (${d} vs ${c})`);
}

const dr = (account: AccountCode, amount: number, memo?: string): JournalLineDraft => ({ account, debitMinor: amount, creditMinor: 0, memo });
const cr = (account: AccountCode, amount: number, memo?: string): JournalLineDraft => ({ account, debitMinor: 0, creditMinor: amount, memo });
const nonZero = (lines: JournalLineDraft[]) => lines.filter((l) => l.debitMinor + l.creditMinor > 0);
const make = (kind: string, currency: string, memo: string, lines: JournalLineDraft[]): JournalDraft => {
  const j = { kind, currency, memo, lines: nonZero(lines) };
  assertBalanced(j);
  return j;
};

/** Cash leaves to the borrower. Fees collected out of proceeds reduce cash paid. */
export function postDisbursement(a: { currency: string; principalMinor: number; feesDeductedFromProceedsMinor?: number; loanRef: string }): JournalDraft {
  const fee = a.feesDeductedFromProceedsMinor ?? 0;
  return make('DISBURSEMENT', a.currency, `Disbursement ${a.loanRef}`, [
    dr(ACCOUNTS.LOAN_PRINCIPAL, a.principalMinor),
    cr(ACCOUNTS.CASH, a.principalMinor - fee),
    cr(ACCOUNTS.FEES_RECEIVABLE, fee, 'Fee collected from proceeds'),
  ]);
}

export function postFeeCharge(a: { currency: string; amountMinor: number; taxMinor?: number; loanRef: string; description: string }): JournalDraft {
  const tax = a.taxMinor ?? 0;
  return make('FEE_CHARGE', a.currency, `${a.description} ${a.loanRef}`, [
    dr(ACCOUNTS.FEES_RECEIVABLE, a.amountMinor + tax),
    cr(ACCOUNTS.FEE_INCOME, a.amountMinor),
    cr(ACCOUNTS.TAX_PAYABLE, tax),
  ]);
}

export function postInterestAccrual(a: { currency: string; amountMinor: number; loanRef: string; asOf: string }): JournalDraft {
  return make('INTEREST_ACCRUAL', a.currency, `Interest accrual ${a.loanRef} ${a.asOf}`, [
    dr(ACCOUNTS.INTEREST_RECEIVABLE, a.amountMinor),
    cr(ACCOUNTS.INTEREST_INCOME, a.amountMinor),
  ]);
}

export function postPenaltyCharge(a: { currency: string; amountMinor: number; loanRef: string }): JournalDraft {
  return make('PENALTY_CHARGE', a.currency, `Penalty ${a.loanRef}`, [dr(ACCOUNTS.PENALTY_RECEIVABLE, a.amountMinor), cr(ACCOUNTS.PENALTY_INCOME, a.amountMinor)]);
}

export interface ReceiptTotals {
  PENALTY: number;
  FEE: number;
  TAX: number;
  INTEREST: number;
  PRINCIPAL: number;
  PRINCIPAL_PREPAYMENT: number;
  UNAPPLIED: number;
}

export function postRepayment(a: { currency: string; totals: ReceiptTotals; loanRef: string; paymentRef: string }): JournalDraft {
  const t = a.totals;
  const total = t.PENALTY + t.FEE + t.TAX + t.INTEREST + t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT + t.UNAPPLIED;
  return make('REPAYMENT', a.currency, `Payment ${a.paymentRef} ${a.loanRef}`, [
    dr(ACCOUNTS.CASH, total),
    cr(ACCOUNTS.PENALTY_RECEIVABLE, t.PENALTY),
    cr(ACCOUNTS.FEES_RECEIVABLE, t.FEE),
    cr(ACCOUNTS.TAX_PAYABLE, t.TAX),
    cr(ACCOUNTS.INTEREST_RECEIVABLE, t.INTEREST),
    cr(ACCOUNTS.LOAN_PRINCIPAL, t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT),
    cr(ACCOUNTS.SUSPENSE, t.UNAPPLIED, 'Unapplied customer funds'),
  ]);
}

/** Move money out of suspense into the loan once it can be applied. */
export function postSuspenseApplication(a: { currency: string; totals: Omit<ReceiptTotals, 'UNAPPLIED'>; loanRef: string }): JournalDraft {
  const t = a.totals;
  const total = t.PENALTY + t.FEE + t.TAX + t.INTEREST + t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT;
  return make('SUSPENSE_APPLICATION', a.currency, `Apply suspense ${a.loanRef}`, [
    dr(ACCOUNTS.SUSPENSE, total),
    cr(ACCOUNTS.PENALTY_RECEIVABLE, t.PENALTY),
    cr(ACCOUNTS.FEES_RECEIVABLE, t.FEE),
    cr(ACCOUNTS.TAX_PAYABLE, t.TAX),
    cr(ACCOUNTS.INTEREST_RECEIVABLE, t.INTEREST),
    cr(ACCOUNTS.LOAN_PRINCIPAL, t.PRINCIPAL + t.PRINCIPAL_PREPAYMENT),
  ]);
}

export function postRefund(a: { currency: string; amountMinor: number; fromSuspense: boolean; loanRef: string }): JournalDraft {
  return make('REFUND', a.currency, `Refund ${a.loanRef}`, [dr(a.fromSuspense ? ACCOUNTS.SUSPENSE : ACCOUNTS.REFUNDS_PAYABLE, a.amountMinor), cr(ACCOUNTS.CASH, a.amountMinor)]);
}

/** Correcting entry: mirrors an existing journal. Original is never modified. */
export function reverseJournal(original: JournalDraft, reason: string): JournalDraft {
  return make('REVERSAL', original.currency, `Reversal: ${reason}`, original.lines.map((l) => ({ account: l.account, debitMinor: l.creditMinor, creditMinor: l.debitMinor, memo: l.memo })));
}

export function postChargeOff(a: { currency: string; principalMinor: number; interestMinor: number; feesMinor: number; penaltyMinor: number; loanRef: string }): JournalDraft {
  const total = a.principalMinor + a.interestMinor + a.feesMinor + a.penaltyMinor;
  return make('CHARGE_OFF', a.currency, `Charge-off ${a.loanRef}`, [
    dr(ACCOUNTS.CREDIT_LOSS_EXPENSE, total),
    cr(ACCOUNTS.LOAN_PRINCIPAL, a.principalMinor),
    cr(ACCOUNTS.INTEREST_RECEIVABLE, a.interestMinor),
    cr(ACCOUNTS.FEES_RECEIVABLE, a.feesMinor),
    cr(ACCOUNTS.PENALTY_RECEIVABLE, a.penaltyMinor),
  ]);
}

export function postRecovery(a: { currency: string; amountMinor: number; loanRef: string }): JournalDraft {
  return make('RECOVERY', a.currency, `Recovery ${a.loanRef}`, [dr(ACCOUNTS.CASH, a.amountMinor), cr(ACCOUNTS.RECOVERIES_INCOME, a.amountMinor)]);
}

/** Realised FX gain/loss between funding and settlement currency (expressed in the reporting/functional currency). */
export function postFxRealization(a: { currency: string; gainMinor: number; loanRef: string }): JournalDraft {
  const amt = Math.abs(a.gainMinor);
  return make('FX_REALIZATION', a.currency, `Realised FX ${a.loanRef}`, a.gainMinor >= 0 ? [dr(ACCOUNTS.CASH, amt), cr(ACCOUNTS.FX_GAIN_LOSS, amt)] : [dr(ACCOUNTS.FX_GAIN_LOSS, amt), cr(ACCOUNTS.CASH, amt)]);
}

export function postWriteOffRebate(a: { currency: string; interestMinor: number; loanRef: string }): JournalDraft {
  return make('INTEREST_REVERSAL', a.currency, `Interest reversal ${a.loanRef}`, [dr(ACCOUNTS.INTEREST_INCOME, a.interestMinor), cr(ACCOUNTS.INTEREST_RECEIVABLE, a.interestMinor)]);
}
