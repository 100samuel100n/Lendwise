"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STEP_KEYS = exports.APPLICATION_STEPS = void 0;
/** The application workflow (14 steps; COLLATERAL is shown only for secured loans or loans above the product's asset threshold). Used by the wizard UI, API validation and requirement generation. */
exports.APPLICATION_STEPS = [
    { n: 1, key: 'LOAN_SELECTION', title: 'Loan selection', why: 'Tell us which loan you want so we can show only the products available in your country and the information that applies to them.' },
    { n: 2, key: 'PERSONAL_PROFILE', title: 'Personal profile', why: 'We need your legal name, date of birth and contact details to identify you and to meet legal obligations.' },
    { n: 3, key: 'RESIDENCY', title: 'Residency verification', why: 'We verify where you live to meet legal requirements and to protect you against identity fraud.' },
    { n: 4, key: 'IDENTITY', title: 'Identity verification', why: 'We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.' },
    { n: 5, key: 'EMPLOYMENT', title: 'Employment profile', why: 'Your employment or business situation helps us assess whether the repayments would be sustainable for you.' },
    { n: 6, key: 'FINANCIAL_PROFILE', title: 'Financial profile', why: 'We assess affordability using your income, regular expenses, assets and existing commitments — income alone never decides.' },
    { n: 7, key: 'DOCUMENTS', title: 'Financial documentation', why: 'We ask only for the documents relevant to your loan, employment type and country.' },
    { n: 8, key: 'BANK_LINK', title: 'Connect your bank', why: 'Link a bank account securely so we can verify income and assess affordability. Access is read-only; you remain in control and can cancel at any time.' },
    { n: 9, key: 'COLLATERAL', title: 'Security / asset', why: 'This loan is secured, or is above the amount where we ask for an asset. Tell us about the asset you are offering so we can verify and value it before we decide.' },
    { n: 10, key: 'CREDIT_AUTHORIZATION', title: 'Credit assessment authorisation', why: 'Before we access any credit information we need your informed permission and must show you the required disclosures.' },
    { n: 11, key: 'COMPLIANCE_CHECKS', title: 'Additional compliance checks', why: 'Financial-crime and sanctions rules require us to ask a few additional questions.' },
    { n: 12, key: 'REVIEW', title: 'Review and confirmation', why: 'Check everything and correct anything that is wrong before you submit.' },
    { n: 13, key: 'AGREEMENT', title: 'Electronic agreement', why: 'Read the pre-contractual information and the terms. You will confirm with an additional security check.' },
    { n: 14, key: 'SUBMISSION', title: 'Submission', why: 'Submit your application and receive a reference number.' },
];
exports.STEP_KEYS = exports.APPLICATION_STEPS.map((s) => s.key);
//# sourceMappingURL=steps.js.map