/** Delegation-of-authority resolution and segregation-of-duties checks. Limits are configuration, approved by policy. */
export type ApproverRole = 'AUTOMATED' | 'LOAN_OFFICER' | 'UNDERWRITER' | 'SENIOR_UNDERWRITER' | 'COMPLIANCE_OFFICER' | 'RISK_MANAGER';
export interface DelegationRule {
    id: string;
    role: ApproverRole;
    productCategory?: string;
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
export declare function resolveApprovalPath(ctx: ApprovalContext, rules: DelegationRule[]): ApprovalLevel[];
export type DutyAction = 'APPLICATION_CREATE' | 'TERMS_MODIFY' | 'APPROVE' | 'DISBURSE_AUTHORIZE' | 'DISBURSE_EXECUTE' | 'BANK_DETAILS_CHANGE' | 'BANK_DETAILS_APPROVE';
export declare function checkSegregation(history: {
    actorId: string;
    action: DutyAction;
}[], actorId: string, action: DutyAction): {
    allowed: boolean;
    conflictsWith?: DutyAction;
};
