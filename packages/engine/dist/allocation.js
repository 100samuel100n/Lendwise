"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_ORDER = void 0;
exports.allocatePayment = allocatePayment;
exports.DEFAULT_ORDER = ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'];
function allocatePayment(amountMinor, due, policy, futurePrincipalOutstandingMinor, intent = 'REGULAR') {
    if (!Number.isInteger(amountMinor) || amountMinor <= 0)
        throw new Error('amountMinor must be a positive integer');
    let left = amountMinor;
    const lines = [];
    const totals = { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 0, PRINCIPAL: 0, PRINCIPAL_PREPAYMENT: 0, UNAPPLIED: 0 };
    const remaining = { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 0, PRINCIPAL: 0 };
    const sorted = [...due].sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.number - b.number);
    if (intent !== 'ADDITIONAL_PRINCIPAL') {
        for (const inst of sorted) {
            for (const bucket of policy.order) {
                const owed = inst.outstanding[bucket];
                if (owed <= 0)
                    continue;
                const pay = Math.min(owed, left);
                if (pay > 0) {
                    lines.push({ installmentNumber: inst.number, bucket, amountMinor: pay });
                    totals[bucket] += pay;
                    left -= pay;
                }
                remaining[bucket] += owed - pay;
            }
        }
    }
    else {
        for (const inst of sorted)
            for (const b of policy.order)
                remaining[b] += inst.outstanding[b];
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
//# sourceMappingURL=allocation.js.map