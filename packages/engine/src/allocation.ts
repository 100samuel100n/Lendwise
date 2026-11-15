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

export const DEFAULT_ORDER: Bucket[] = ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'];

export function allocatePayment(
  amountMinor: number,
  due: DueInstallment[],
  policy: AllocationPolicy,
  futurePrincipalOutstandingMinor: number,
  intent: PaymentIntent = 'REGULAR',
): AllocationResult {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) throw new Error('amountMinor must be a positive integer');
  let left = amountMinor;
  const lines: AllocationLine[] = [];
  const totals: Record<AllocationTarget, number> = { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 0, PRINCIPAL: 0, PRINCIPAL_PREPAYMENT: 0, UNAPPLIED: 0 };
  const remaining: DueBuckets = { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 0, PRINCIPAL: 0 };

  const sorted = [...due].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.number - b.number);
  if (intent !== 'ADDITIONAL_PRINCIPAL') {
    for (const inst of sorted) {
      for (const bucket of policy.order) {
        const owed = inst.outstanding[bucket];
        if (owed <= 0) continue;
        const pay = Math.min(owed, left);
        if (pay > 0) {
          lines.push({ installmentNumber: inst.number, bucket, amountMinor: pay });
          totals[bucket] += pay;
          left -= pay;
        }
        remaining[bucket] += owed - pay;
      }
    }
  } else {
    for (const inst of sorted) for (const b of policy.order) remaining[b] += inst.outstanding[b];
    // Additional principal must not be diverted to cover arrears silently — caller must have cleared due items first
  }

  if (left > 0) {
    const arrearsOutstanding = Object.values(remaining).reduce((a, b) => a + b, 0);
    const canPrepay = policy.allowPrepayment && arrearsOutstanding === 0 && futurePrincipalOutstandingMinor > 0;
    if (canPrepay && (intent !== 'REGULAR' || policy.overpayment === 'APPLY_PRINCIPAL')) {
      const prepay = Math.min(left, futurePrincipalOutstandingMinor);
      lines.push({ installmentNumber: null, bucket: 'PRINCIPAL_PREPAYMENT', amountMinor: prepay });
      totals.PRINCIPAL_PREPAYMENT += prepay;
      left -= prepay;
    }
  }
  if (left > 0) {
    lines.push({ installmentNumber: null, bucket: 'UNAPPLIED', amountMinor: left });
    totals.UNAPPLIED += left;
  }
  return { lines, totals, unappliedMinor: totals.UNAPPLIED, remainingDue: remaining };
}
