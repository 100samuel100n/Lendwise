"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveApprovalPath = resolveApprovalPath;
exports.checkSegregation = checkSegregation;
const ORDER = ['AUTOMATED', 'LOAN_OFFICER', 'UNDERWRITER', 'SENIOR_UNDERWRITER', 'RISK_MANAGER', 'COMPLIANCE_OFFICER'];
const rank = (r) => ORDER.indexOf(r);
function resolveApprovalPath(ctx, rules) {
    const applicable = rules
        .filter((r) => r.currency === ctx.currency)
        .filter((r) => !r.productCategory || r.productCategory === ctx.productCategory)
        .filter((r) => !r.country || r.country === ctx.country)
        // more specific rules first, then lowest authority first
        .sort((a, b) => Number(!!b.country) + Number(!!b.productCategory) - (Number(!!a.country) + Number(!!a.productCategory)) || a.maxAmountMinor - b.maxAmountMinor);
    const path = [];
    const fits = applicable.filter((r) => ctx.amountMinor <= r.maxAmountMinor).sort((a, b) => rank(a.role) - rank(b.role));
    let base = fits[0]?.role ?? 'RISK_MANAGER';
    let reason = fits[0] ? `Within delegated limit (${fits[0].id})` : 'Amount exceeds all delegated limits — risk committee authority required';
    if (base === 'AUTOMATED' && (!ctx.automatedDecisioningPermitted || ctx.riskFlags.length > 0)) {
        base = 'UNDERWRITER';
        reason = ctx.riskFlags.length ? 'Automated path unavailable: risk flags present' : 'Automated decisioning not permitted for this product/country';
    }
    const specialismMap = {
        PERSONAL: 'PERSONAL', BUSINESS: 'BUSINESS', MORTGAGE: 'MORTGAGE', ASSET_BACKED: 'ASSET_BACKED', EDUCATION: 'EDUCATION', INSTITUTIONAL: 'INSTITUTIONAL',
    };
    const specialism = specialismMap[ctx.productCategory];
    if (ctx.productCategory === 'BUSINESS' || ctx.productCategory === 'MORTGAGE' || ctx.productCategory === 'INSTITUTIONAL') {
        if (rank(base) < rank('UNDERWRITER'))
            base = 'UNDERWRITER';
        reason += `; specialist ${ctx.productCategory.toLowerCase()} credit assessment required`;
    }
    path.push({ role: base, specialism, reason });
    if (ctx.riskFlags.length > 0) {
        path.push({ role: 'COMPLIANCE_OFFICER', reason: `Exceptional-risk escalation: ${ctx.riskFlags.join(', ')}` });
        path.push({ role: 'RISK_MANAGER', reason: 'Exceptional-risk escalation' });
    }
    return path;
}
/** Pairs of duties that one person must never hold on the same application/loan. */
const CONFLICTS = [
    ['APPLICATION_CREATE', 'APPROVE'],
    ['TERMS_MODIFY', 'APPROVE'],
    ['APPROVE', 'DISBURSE_AUTHORIZE'],
    ['TERMS_MODIFY', 'DISBURSE_AUTHORIZE'],
    ['APPLICATION_CREATE', 'DISBURSE_AUTHORIZE'],
    ['DISBURSE_AUTHORIZE', 'DISBURSE_EXECUTE'],
    ['BANK_DETAILS_CHANGE', 'BANK_DETAILS_APPROVE'],
    ['BANK_DETAILS_CHANGE', 'DISBURSE_AUTHORIZE'],
];
function checkSegregation(history, actorId, action) {
    for (const h of history) {
        if (h.actorId !== actorId)
            continue;
        for (const [a, b] of CONFLICTS) {
            if ((a === action && b === h.action) || (b === action && a === h.action))
                return { allowed: false, conflictsWith: h.action };
        }
    }
    return { allowed: true };
}
//# sourceMappingURL=delegation.js.map