"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TWO_PERSON_ACTIONS = exports.INCOMPATIBLE_ROLE_PAIRS = exports.ROLE_DESCRIPTIONS = exports.ROLE_PERMISSIONS = exports.PERMISSIONS = void 0;
exports.PERMISSIONS = [
    'customer:read', 'customer:update', 'identifier:view_masked', 'identifier:reveal',
    'application:read', 'application:assign', 'application:note', 'application:request_info', 'application:escalate', 'application:create_on_behalf',
    'application:decide_standard', 'application:decide_senior', 'application:conditional_offer', 'application:modify_terms',
    'document:read', 'document:download_sensitive', 'document:review', 'document:delete',
    'verification:read', 'verification:review', 'verification:decide',
    'credit:read', 'credit:run', 'affordability:read', 'underwriting:read', 'underwriting:decide', 'underwriting:override',
    'risk:read', 'risk:manage_models', 'fraud:read', 'fraud:investigate', 'fraud:decide',
    'aml:read', 'aml:review', 'aml:decide', 'aml:escalate',
    'compliance:read', 'compliance:case_manage', 'compliance:config_review',
    'product:read', 'product:write', 'product:approve', 'country:read', 'country:write', 'country:approve_activation',
    'template:read', 'template:write', 'template:approve',
    'loan:read', 'loan:modify_terms', 'loan:adjust_balance', 'loan:restructure',
    'payment:read', 'payment:post', 'payment:reverse', 'payment:refund',
    'disbursement:read', 'disbursement:authorize', 'disbursement:execute', 'disbursement:high_value_authorize',
    'treasury:read', 'treasury:manage', 'reconciliation:run', 'ledger:read',
    'collections:read', 'collections:work', 'collections:hardship_decide', 'collections:legal_refer',
    'legal:read', 'legal:manage', 'support:read', 'support:message', 'complaint:read', 'complaint:manage',
    'audit:read', 'audit:verify', 'audit:export',
    'privacy:read', 'privacy:manage_dsr', 'privacy:legal_hold', 'privacy:breach_manage',
    'report:read', 'report:regulatory', 'report:export_sensitive', 'report:stress_test',
    'iam:read', 'iam:manage_users', 'iam:manage_roles', 'iam:review_access', 'iam:break_glass_review', 'iam:offboard',
    'collateral:read', 'collateral:write', 'business:read', 'business:verify', 'facility:read', 'facility:manage', 'rates:manage',
    'system:config', 'system:vendor', 'system:regulatory_change', 'system:continuity', 'system:models',
];
const ALL = [...exports.PERMISSIONS];
const p = (...x) => x;
/**
 * RBAC baseline. ABAC (country scope, delegation limits, specialism, data classification, segregation of duties,
 * two-person approval, step-up recency) is layered on top in the authorization module.
 * Note SUPER_ADMIN governs configuration & access — it deliberately cannot decide loans or move money.
 */
exports.ROLE_PERMISSIONS = {
    SUPER_ADMIN: ALL.filter((x) => !/^(application:decide|underwriting:decide|disbursement:|payment:post|loan:adjust|identifier:reveal|document:download_sensitive)/.test(x)),
    LENDING_ADMIN: p('collateral:read', 'collateral:write', 'business:read', 'facility:read', 'facility:manage', 'document:delete', 'customer:read', 'application:read', 'application:assign', 'application:note', 'application:escalate', 'product:read', 'product:write', 'loan:read', 'payment:read', 'disbursement:read', 'collections:read', 'report:read', 'country:read', 'template:read', 'document:read', 'ledger:read', 'treasury:read', 'identifier:view_masked', 'complaint:read', 'risk:read'),
    LOAN_OFFICER: p('collateral:read', 'collateral:write', 'business:read', 'facility:read', 'customer:read', 'customer:update', 'identifier:view_masked', 'application:read', 'application:assign', 'application:note', 'application:request_info', 'application:escalate', 'application:create_on_behalf', 'application:decide_standard', 'document:read', 'verification:read', 'affordability:read', 'credit:read', 'loan:read'),
    UNDERWRITER: p('collateral:read', 'business:read', 'facility:read', 'customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'application:request_info', 'application:escalate', 'application:decide_standard', 'application:conditional_offer', 'application:modify_terms', 'document:read', 'verification:read', 'credit:read', 'credit:run', 'affordability:read', 'underwriting:read', 'underwriting:decide', 'risk:read', 'loan:read', 'fraud:read', 'aml:read'),
    SENIOR_UNDERWRITER: p('collateral:read', 'collateral:write', 'business:read', 'facility:read', 'customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'application:request_info', 'application:escalate', 'application:decide_standard', 'application:decide_senior', 'application:conditional_offer', 'application:modify_terms', 'document:read', 'verification:read', 'credit:read', 'credit:run', 'affordability:read', 'underwriting:read', 'underwriting:decide', 'underwriting:override', 'risk:read', 'loan:read', 'loan:restructure', 'fraud:read', 'aml:read'),
    COMPLIANCE_OFFICER: p('business:read', 'business:verify', 'customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'document:read', 'verification:read', 'compliance:read', 'compliance:case_manage', 'compliance:config_review', 'aml:read', 'aml:review', 'fraud:read', 'country:read', 'country:write', 'country:approve_activation', 'product:read', 'product:approve', 'template:read', 'template:approve', 'privacy:read', 'complaint:read', 'complaint:manage', 'loan:read', 'collections:read', 'report:read', 'report:regulatory', 'audit:read', 'system:regulatory_change', 'underwriting:read'),
    AML_OFFICER: p('customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'document:read', 'aml:read', 'aml:review', 'aml:decide', 'aml:escalate', 'compliance:read', 'compliance:case_manage', 'fraud:read', 'verification:read', 'loan:read', 'payment:read', 'report:read'),
    FRAUD_ANALYST: p('customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'application:escalate', 'document:read', 'fraud:read', 'fraud:investigate', 'fraud:decide', 'verification:read', 'aml:read', 'loan:read', 'payment:read'),
    IDV_OFFICER: p('customer:read', 'identifier:view_masked', 'application:read', 'application:note', 'application:request_info', 'document:read', 'document:review', 'document:download_sensitive', 'verification:read', 'verification:review', 'verification:decide'),
    RISK_MANAGER: p('collateral:read', 'facility:read', 'rates:manage', 'customer:read', 'application:read', 'risk:read', 'risk:manage_models', 'underwriting:read', 'underwriting:override', 'loan:read', 'collections:read', 'report:read', 'report:stress_test', 'system:models', 'fraud:read', 'aml:read', 'country:read', 'product:read', 'application:decide_senior'),
    FINANCE_OFFICER: p('facility:read', 'rates:manage', 'customer:read', 'loan:read', 'payment:read', 'payment:post', 'payment:reverse', 'payment:refund', 'disbursement:read', 'disbursement:execute', 'treasury:read', 'treasury:manage', 'reconciliation:run', 'ledger:read', 'report:read'),
    COLLECTIONS_OFFICER: p('customer:read', 'identifier:view_masked', 'loan:read', 'loan:restructure', 'payment:read', 'collections:read', 'collections:work', 'collections:hardship_decide', 'support:message', 'complaint:read'),
    CUSTOMER_SUPPORT: p('customer:read', 'support:read', 'support:message', 'application:read', 'loan:read', 'payment:read', 'complaint:read', 'complaint:manage', 'privacy:read'),
    AUDITOR: p('audit:read', 'audit:verify', 'audit:export', 'customer:read', 'application:read', 'loan:read', 'payment:read', 'ledger:read', 'report:read', 'report:regulatory', 'compliance:read', 'aml:read', 'fraud:read', 'iam:read', 'iam:review_access', 'country:read', 'product:read', 'template:read', 'privacy:read', 'system:models', 'risk:read', 'treasury:read', 'disbursement:read', 'collections:read', 'underwriting:read', 'complaint:read', 'legal:read'),
    LEGAL_OFFICER: p('customer:read', 'identifier:view_masked', 'application:read', 'loan:read', 'legal:read', 'legal:manage', 'template:read', 'template:write', 'template:approve', 'collections:read', 'collections:legal_refer', 'complaint:read', 'complaint:manage', 'privacy:read', 'privacy:legal_hold', 'privacy:manage_dsr', 'privacy:breach_manage', 'country:read', 'compliance:read', 'document:read', 'system:regulatory_change'),
};
exports.ROLE_DESCRIPTIONS = {
    SUPER_ADMIN: 'Platform configuration and access governance',
    LENDING_ADMIN: 'Lending operations',
    LOAN_OFFICER: 'Application processing',
    UNDERWRITER: 'Creditworthiness assessment',
    SENIOR_UNDERWRITER: 'High-value and complex approvals',
    COMPLIANCE_OFFICER: 'Regulatory compliance',
    AML_OFFICER: 'Financial crime controls',
    FRAUD_ANALYST: 'Fraud investigations',
    IDV_OFFICER: 'Document and identity review',
    RISK_MANAGER: 'Portfolio and credit risk',
    FINANCE_OFFICER: 'Disbursement and reconciliation',
    COLLECTIONS_OFFICER: 'Delinquency and repayment management',
    CUSTOMER_SUPPORT: 'Customer enquiries',
    AUDITOR: 'Read-only audit access',
    LEGAL_OFFICER: 'Agreements, disputes and legal matters',
};
/** Roles that must never be combined on one account (static separation of duties). */
exports.INCOMPATIBLE_ROLE_PAIRS = [
    ['UNDERWRITER', 'FINANCE_OFFICER'], ['SENIOR_UNDERWRITER', 'FINANCE_OFFICER'], ['LOAN_OFFICER', 'FINANCE_OFFICER'],
    ['AUDITOR', 'SUPER_ADMIN'], ['AUDITOR', 'LENDING_ADMIN'], ['AUDITOR', 'FINANCE_OFFICER'], ['AUDITOR', 'UNDERWRITER'],
    ['SUPER_ADMIN', 'FINANCE_OFFICER'], ['SUPER_ADMIN', 'UNDERWRITER'], ['COLLECTIONS_OFFICER', 'FINANCE_OFFICER'],
];
/** Actions that always require a second authorised person (two-person rule) in addition to RBAC. */
exports.TWO_PERSON_ACTIONS = [
    'IDENTIFIER_REVEAL', 'BANK_DETAILS_CHANGE', 'HIGH_VALUE_DISBURSEMENT', 'LOAN_BALANCE_ADJUSTMENT', 'LOAN_TERMS_MODIFICATION',
    'SENSITIVE_EXPORT', 'PRIVILEGED_ROLE_GRANT', 'MARKET_ACTIVATION', 'PRODUCT_ACTIVATION', 'LEGAL_HOLD_RELEASE',
];
//# sourceMappingURL=permissions.js.map