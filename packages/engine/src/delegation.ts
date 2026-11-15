/** Delegation-of-authority resolution and segregation-of-duties checks. Limits are configuration, approved by policy. */
export type ApproverRole = 'AUTOMATED' | 'LOAN_OFFICER' | 'UNDERWRITER' | 'SENIOR_UNDERWRITER' | 'COMPLIANCE_OFFICER' | 'RISK_MANAGER';

export interface DelegationRule {
  id: string;
  role: ApproverRole;
  productCategory?: string; // PERSONAL | BUSINESS | MORTGAGE | ASSET_BACKED | EDUCATION | INSTITUTIONAL
  country?: string;
  currency: string;
  maxAmountMinor: number;
}

export interface ApprovalContext {
  amountMinor: number;
  currency: string;
  productCategory: string;
  country: string;
  riskFlags: string[];
  /** Product + country allow permitted automated decisioning and applicant did not request human review */
  automatedDecisioningPermitted: boolean;
}

export interface ApprovalLevel {
  role: ApproverRole;
  specialism?: 'PERSONAL' | 'BUSINESS' | 'MORTGAGE' | 'ASSET_BACKED' | 'EDUCATION' | 'INSTITUTIONAL';
  reason: string;
}

const ORDER: ApproverRole[] = ['AUTOMATED', 'LOAN_OFFICER', 'UNDERWRITER', 'SENIOR_UNDERWRITER', 'RISK_MANAGER', 'COMPLIANCE_OFFICER'];
const rank = (r: ApproverRole) => ORDER.indexOf(r);

export function resolveApprovalPath(ctx: ApprovalContext, rules: DelegationRule[]): ApprovalLevel[] {
  const applicable = rules
    .filter((r) => r.currency === ctx.currency)
    .filter((r) => !r.productCategory || r.productCategory === ctx.productCategory)
    .filter((r) => !r.country || r.country === ctx.country)
    // more specific rules first, then lowest authority first
    .sort((a, b) => Number(!!b.country) + Number(!!b.productCategory) - (Number(!!a.country) + Number(!!a.productCategory)) || a.maxAmountMinor - b.maxAmountMinor);

  const path: ApprovalLevel[] = [];
  const fits = applicable.filter((r) => ctx.amountMinor <= r.maxAmountMinor).sort((a, b) => rank(a.role) - rank(b.role));
  let base: ApproverRole = fits[0]?.role ?? 'RISK_MANAGER';
  let reason = fits[0] ? `Within delegated limit (${fits[0].id})` : 'Amount exceeds all delegated limits — risk committee authority required';

  if (base === 'AUTOMATED' && (!ctx.automatedDecisioningPermitted || ctx.riskFlags.length > 0)) {
    base = 'UNDERWRITER';
    reason = ctx.riskFlags.length ? 'Automated path unavailable: risk flags present' : 'Automated decisioning not permitted for this product/country';
  }
  const specialismMap: Record<string, ApprovalLevel['specialism']> = {
    PERSONAL: 'PERSONAL', BUSINESS: 'BUSINESS', MORTGAGE: 'MORTGAGE', ASSET_BACKED: 'ASSET_BACKED', EDUCATION: 'EDUCATION', INSTITUTIONAL: 'INSTITUTIONAL',
  };
  const specialism = specialismMap[ctx.productCategory];
  if (ctx.productCategory === 'BUSINESS' || ctx.productCategory === 'MORTGAGE' || ctx.productCategory === 'INSTITUTIONAL') {
    if (rank(base) < rank('UNDERWRITER')) base = 'UNDERWRITER';
    reason += `; specialist ${ctx.productCategory.toLowerCase()} credit assessment required`;
  }
  path.push({ role: base, specialism, reason });
  if (ctx.riskFlags.length > 0) {
    path.push({ role: 'COMPLIANCE_OFFICER', reason: `Exceptional-risk escalation: ${ctx.riskFlags.join(', ')}` });
    path.push({ role: 'RISK_MANAGER', reason: 'Exceptional-risk escalation' });
  }
  return path;
}

export type DutyAction = 'APPLICATION_CREATE' | 'TERMS_MODIFY' | 'APPROVE' | 'DISBURSE_AUTHORIZE' | 'DISBURSE_EXECUTE' | 'BANK_DETAILS_CHANGE' | 'BANK_DETAILS_APPROVE';

/** Pairs of duties that one person must never hold on the same application/loan. */
const CONFLICTS: [DutyAction, DutyAction][] = [
  ['APPLICATION_CREATE', 'APPROVE'],
  ['TERMS_MODIFY', 'APPROVE'],
  ['APPROVE', 'DISBURSE_AUTHORIZE'],
  ['TERMS_MODIFY', 'DISBURSE_AUTHORIZE'],
  ['APPLICATION_CREATE', 'DISBURSE_AUTHORIZE'],
  ['DISBURSE_AUTHORIZE', 'DISBURSE_EXECUTE'],
  ['BANK_DETAILS_CHANGE', 'BANK_DETAILS_APPROVE'],
  ['BANK_DETAILS_CHANGE', 'DISBURSE_AUTHORIZE'],
];

export function checkSegregation(history: { actorId: string; action: DutyAction }[], actorId: string, action: DutyAction): { allowed: boolean; conflictsWith?: DutyAction } {
  for (const h of history) {
    if (h.actorId !== actorId) continue;
    for (const [a, b] of CONFLICTS) {
      if ((a === action && b === h.action) || (b === action && a === h.action)) return { allowed: false, conflictsWith: h.action };
    }
  }
  return { allowed: true };
}
