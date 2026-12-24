/** The application workflow (14 steps; COLLATERAL is shown only for secured loans or loans above the product's asset threshold). Used by the wizard UI, API validation and requirement generation. */
export declare const APPLICATION_STEPS: readonly [{
    readonly n: 1;
    readonly key: "LOAN_SELECTION";
    readonly title: "Loan selection";
    readonly why: "Tell us which loan you want so we can show only the products available in your country and the information that applies to them.";
}, {
    readonly n: 2;
    readonly key: "PERSONAL_PROFILE";
    readonly title: "Personal profile";
    readonly why: "We need your legal name, date of birth and contact details to identify you and to meet legal obligations.";
}, {
    readonly n: 3;
    readonly key: "RESIDENCY";
    readonly title: "Residency verification";
    readonly why: "We verify where you live to meet legal requirements and to protect you against identity fraud.";
}, {
    readonly n: 4;
    readonly key: "IDENTITY";
    readonly title: "Identity verification";
    readonly why: "We verify that you are who you say you are. Sensitive identifiers are only requested here, encrypted, and visible to a very small number of authorised staff.";
}, {
    readonly n: 5;
    readonly key: "EMPLOYMENT";
    readonly title: "Employment profile";
    readonly why: "Your employment or business situation helps us assess whether the repayments would be sustainable for you.";
}, {
    readonly n: 6;
    readonly key: "FINANCIAL_PROFILE";
    readonly title: "Financial profile";
    readonly why: "We assess affordability using your income, regular expenses, assets and existing commitments — income alone never decides.";
}, {
    readonly n: 7;
    readonly key: "DOCUMENTS";
    readonly title: "Financial documentation";
    readonly why: "We ask only for the documents relevant to your loan, employment type and country.";
}, {
    readonly n: 8;
    readonly key: "BANK_LINK";
    readonly title: "Connect your bank";
    readonly why: "Link a bank account securely so we can verify income and assess affordability. Access is read-only; you remain in control and can cancel at any time.";
}, {
    readonly n: 9;
    readonly key: "COLLATERAL";
    readonly title: "Security / asset";
    readonly why: "This loan is secured, or is above the amount where we ask for an asset. Tell us about the asset you are offering so we can verify and value it before we decide.";
}, {
    readonly n: 10;
    readonly key: "CREDIT_AUTHORIZATION";
    readonly title: "Credit assessment authorisation";
    readonly why: "Before we access any credit information we need your informed permission and must show you the required disclosures.";
}, {
    readonly n: 11;
    readonly key: "COMPLIANCE_CHECKS";
    readonly title: "Additional compliance checks";
    readonly why: "Financial-crime and sanctions rules require us to ask a few additional questions.";
}, {
    readonly n: 12;
    readonly key: "REVIEW";
    readonly title: "Review and confirmation";
    readonly why: "Check everything and correct anything that is wrong before you submit.";
}, {
    readonly n: 13;
    readonly key: "AGREEMENT";
    readonly title: "Electronic agreement";
    readonly why: "Read the pre-contractual information and the terms. You will confirm with an additional security check.";
}, {
    readonly n: 14;
    readonly key: "SUBMISSION";
    readonly title: "Submission";
    readonly why: "Submit your application and receive a reference number.";
}];
export type ApplicationStepKey = (typeof APPLICATION_STEPS)[number]['key'];
export declare const STEP_KEYS: [ApplicationStepKey, ...ApplicationStepKey[]];
