"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TwoPersonDecisionSchema = exports.RevealSchema = exports.DecisionSchema = exports.StaffCreateSchema = exports.AutopaySchema = exports.PaymentIntentSchema = exports.HardshipSchema = exports.ComplaintSchema = exports.MessageSchema = exports.DsrSchema = exports.ConsentSchema = exports.ProductConfigSchema = exports.STEP_SCHEMAS = exports.BankLinkStepSchema = exports.CollateralStepSchema = exports.SubmissionSchema = exports.ReviewSchema = exports.ComplianceChecksSchema = exports.CreditAuthorizationSchema = exports.FinancialProfileSchema = exports.EmploymentSchema = exports.IdentitySchema = exports.ResidencySchema = exports.PersonalProfileSchema = exports.LoanSelectionSchema = exports.CalculatorSchema = exports.ChangePasswordSchema = exports.PasswordResetSchema = exports.PasswordResetRequestSchema = exports.StepUpSchema = exports.MfaChallengeSchema = exports.PhoneStartSchema = exports.VerifyCodeSchema = exports.LoginSchema = exports.RegisterSchema = void 0;
exports.collateralRequirement = collateralRequirement;
const zod_1 = require("zod");
const enums_1 = require("./enums");
const iso = zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const country = zod_1.z.string().length(2).toUpperCase();
const currency = zod_1.z.string().length(3).toUpperCase();
const minor = zod_1.z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const passwordRule = zod_1.z.string().min(12, 'At least 12 characters').max(128)
    .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), 'Use upper-case, lower-case and a number');
// ---------- Auth ----------
exports.RegisterSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(254).toLowerCase(),
    password: passwordRule,
    country: country,
    preferredLanguage: zod_1.z.string().min(2).max(8).default('en'),
    accountType: zod_1.z.enum(['INDIVIDUAL', 'BUSINESS']).default('INDIVIDUAL'),
    acceptTerms: zod_1.z.literal(true),
    deviceId: zod_1.z.string().max(100).optional(),
});
exports.LoginSchema = zod_1.z.object({ email: zod_1.z.string().email().toLowerCase(), password: zod_1.z.string().min(1).max(128), deviceId: zod_1.z.string().max(100).optional() });
exports.VerifyCodeSchema = zod_1.z.object({ code: zod_1.z.string().regex(/^\d{6}$/) });
exports.PhoneStartSchema = zod_1.z.object({ phone: zod_1.z.string().regex(/^\+[1-9]\d{6,14}$/, 'Use international format e.g. +14155550123') });
exports.MfaChallengeSchema = zod_1.z.object({ challengeId: zod_1.z.string().uuid(), code: zod_1.z.string().min(6).max(10), method: zod_1.z.enum(['TOTP', 'SMS', 'BACKUP_CODE']).default('TOTP') });
exports.StepUpSchema = zod_1.z.object({ code: zod_1.z.string().min(6).max(10).optional(), method: zod_1.z.enum(['TOTP', 'SMS', 'BACKUP_CODE', 'PASSKEY']).default('TOTP'), passkeyResponse: zod_1.z.any().optional() });
exports.PasswordResetRequestSchema = zod_1.z.object({ email: zod_1.z.string().email().toLowerCase() });
exports.PasswordResetSchema = zod_1.z.object({ token: zod_1.z.string().min(20), password: passwordRule });
exports.ChangePasswordSchema = zod_1.z.object({ currentPassword: zod_1.z.string(), newPassword: passwordRule });
// ---------- Calculator / quotes ----------
exports.CalculatorSchema = zod_1.z.object({
    productId: zod_1.z.string().uuid(),
    amountMinor: minor.positive(),
    termPeriods: zod_1.z.coerce.number().int().min(1).max(1200),
    frequency: zod_1.z.enum(enums_1.REPAYMENT_FREQUENCIES),
    region: zod_1.z.string().max(8).optional(),
    firstDueDate: iso.optional(),
});
// ---------- Application wizard steps ----------
exports.LoanSelectionSchema = zod_1.z.object({
    country: country, region: zod_1.z.string().max(8).optional(), category: zod_1.z.enum(enums_1.PRODUCT_CATEGORIES), productId: zod_1.z.string().uuid(),
    amountMinor: minor.positive(), currency: currency, purpose: zod_1.z.string().min(2).max(300),
    termPeriods: zod_1.z.coerce.number().int().min(1), frequency: zod_1.z.enum(enums_1.REPAYMENT_FREQUENCIES),
    repeatBorrower: zod_1.z.boolean().optional(), refinancesLoanId: zod_1.z.string().uuid().optional(),
    applicantType: zod_1.z.enum(['INDIVIDUAL', 'BUSINESS']).default('INDIVIDUAL'),
    businessId: zod_1.z.string().uuid().optional(),
});
const addressSchema = zod_1.z.object({
    line1: zod_1.z.string().min(1).max(120), line2: zod_1.z.string().max(120).optional(), unit: zod_1.z.string().max(20).optional(), city: zod_1.z.string().min(1).max(80),
    region: zod_1.z.string().max(40).optional(), postalCode: zod_1.z.string().min(2).max(12), country: country,
});
exports.PersonalProfileSchema = zod_1.z.object({
    legalFirstName: zod_1.z.string().min(1).max(80), middleName: zod_1.z.string().max(80).optional(), legalLastName: zod_1.z.string().min(1).max(80),
    previousNames: zod_1.z.array(zod_1.z.string().max(120)).max(5).optional(), dateOfBirth: iso, countryOfBirth: country.optional(),
    citizenships: zod_1.z.array(country).max(4).optional(), countryOfResidence: country,
    gender: zod_1.z.string().max(30).optional(), maritalStatus: zod_1.z.string().max(30).optional(),
    residentialStatus: zod_1.z.enum(['CITIZEN', 'PERMANENT_RESIDENT', 'TEMPORARY_RESIDENT', 'OTHER']), preferredLanguage: zod_1.z.string().max(8),
    taxResidencies: zod_1.z.array(country).max(4).optional(),
    secondaryEmail: zod_1.z.string().email().optional(), alternativePhone: zod_1.z.string().regex(/^\+[1-9]\d{6,14}$/).optional(), mailingAddress: addressSchema.optional(),
});
exports.ResidencySchema = zod_1.z.object({
    address: addressSchema, residentSince: iso, tenure: zod_1.z.enum(['OWNER', 'MORTGAGED', 'RENTING', 'LIVING_WITH_FAMILY', 'OTHER']).optional(),
    previousAddress: addressSchema.optional(), proofDocumentIds: zod_1.z.array(zod_1.z.string().uuid()).max(5).optional(),
});
const ID_DOC_TYPES = ['PASSPORT', 'NATIONAL_ID_CARD', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT', 'STATE_ID', 'PROVINCIAL_ID'];
const IdDocumentSchema = zod_1.z.object({
    documentType: zod_1.z.enum(ID_DOC_TYPES),
    /** Required unless `keepExisting` is true (the details already saved for this draft are reused, so the customer does not retype them). */
    documentNumber: zod_1.z.string().min(4).max(24).optional(), documentIssuingCountry: country.optional(), documentExpiry: iso.optional(), documentIssueDate: iso.optional(),
    frontDocumentId: zod_1.z.string().uuid(), backDocumentId: zod_1.z.string().uuid().optional(),
    keepExisting: zod_1.z.boolean().optional(),
}).superRefine((v, ctx) => {
    if (v.keepExisting)
        return;
    for (const k of ['documentNumber', 'documentIssuingCountry', 'documentExpiry'])
        if (!v[k])
            ctx.addIssue({ code: 'custom', path: [k], message: 'Required' });
});
/**
 * Identity step.
 *  - TWO documents: a primary ID (national / state / provincial ID) plus a driving licence or passport. A second document may be waived per application by an admin (see identity-waiver endpoints).
 *  - The facial check is ALWAYS required, and only after the customer has given biometric consent (biometricConsentId must be a granted BIOMETRIC_LIVENESS consent).
 */
exports.IdentitySchema = zod_1.z.object({
    documentType: zod_1.z.enum(ID_DOC_TYPES),
    documentNumber: zod_1.z.string().min(4).max(24).optional(), documentIssuingCountry: country.optional(), documentExpiry: iso.optional(), documentIssueDate: iso.optional(),
    /** true ⇒ reuse the document number / national identifier already saved on this draft instead of asking for them again */
    keepExisting: zod_1.z.boolean().optional(),
    frontDocumentId: zod_1.z.string().uuid(), backDocumentId: zod_1.z.string().uuid().optional(),
    secondDocument: IdDocumentSchema.optional(),
    selfieDocumentId: zod_1.z.string().uuid({ message: 'The facial check is required' }),
    biometricConsentId: zod_1.z.string().uuid({ message: 'Consent to the facial check is required' }),
    /** Stored with the facial check: the full recording and the screenshots taken at every stage. Never shown back to the customer. */
    livenessVideoDocumentId: zod_1.z.string().uuid().optional(), livenessFrameDocumentIds: zod_1.z.array(zod_1.z.string().uuid()).max(10).optional(),
    /** Sensitive national identifier — accepted ONLY on this step, tokenised into the vault immediately */
    nationalIdentifier: zod_1.z.object({ type: zod_1.z.string().max(30), value: zod_1.z.string().min(4).max(30) }).optional(),
    mrzLines: zod_1.z.array(zod_1.z.string()).min(2).max(3).optional(),
}).superRefine((v, ctx) => {
    if (v.keepExisting)
        return;
    for (const k of ['documentNumber', 'documentIssuingCountry', 'documentExpiry'])
        if (!v[k])
            ctx.addIssue({ code: 'custom', path: [k], message: 'Required' });
});
exports.EmploymentSchema = zod_1.z.object({
    status: zod_1.z.enum(enums_1.EMPLOYMENT_STATUSES), employmentType: zod_1.z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'ZERO_HOURS', 'OTHER']).optional(),
    employerName: zod_1.z.string().max(160).optional(), employerAddress: addressSchema.optional(), employerPhone: zod_1.z.string().max(30).optional(),
    jobTitle: zod_1.z.string().max(100).optional(), occupation: zod_1.z.string().max(100).optional(), industry: zod_1.z.string().max(100).optional(),
    startDate: iso.optional(), contractType: zod_1.z.string().max(40).optional(),
    grossAnnualIncomeMinor: minor.optional(), netMonthlyIncomeMinor: minor.optional(), salaryFrequency: zod_1.z.enum(['WEEKLY', 'BIWEEKLY', 'SEMI_MONTHLY', 'MONTHLY']).optional(),
    additionalIncomeMinor: minor.optional(), previousEmployer: zod_1.z.object({ name: zod_1.z.string(), from: iso, to: iso }).optional(),
    selfEmployed: zod_1.z.object({
        businessName: zod_1.z.string().max(160), registrationNumber: zod_1.z.string().max(40).optional(), ownershipPct: zod_1.z.coerce.number().min(0).max(100), tradingSince: iso,
        annualRevenueMinor: minor, annualExpensesMinor: minor, netProfitMinor: minor.optional(), hasAccountant: zod_1.z.boolean().optional(),
    }).optional(),
    retirementIncomeMinor: minor.optional(),
});
exports.FinancialProfileSchema = zod_1.z.object({
    currency, income: zod_1.z.array(zod_1.z.object({ source: zod_1.z.enum(['SALARY', 'BUSINESS', 'RENTAL', 'INVESTMENT', 'PENSION', 'BENEFITS', 'OTHER']), monthlyMinor: minor, verified: zod_1.z.boolean().optional() })).max(15),
    expenses: zod_1.z.object({ housingMinor: minor, utilitiesMinor: minor, transportMinor: minor, foodMinor: minor, insuranceMinor: minor, childcareMinor: minor.optional(), otherCommitmentsMinor: minor }),
    liabilities: zod_1.z.array(zod_1.z.object({ kind: zod_1.z.enum(['CREDIT_CARD', 'MORTGAGE', 'PERSONAL_LOAN', 'AUTO_LOAN', 'STUDENT_LOAN', 'OVERDRAFT', 'GUARANTEE', 'OTHER']), lender: zod_1.z.string().max(100).optional(), outstandingMinor: minor, monthlyPaymentMinor: minor, limitMinor: minor.optional() })).max(30),
    assets: zod_1.z.array(zod_1.z.object({ kind: zod_1.z.enum(['PROPERTY', 'VEHICLE', 'SAVINGS', 'INVESTMENTS', 'BUSINESS', 'OTHER']), description: zod_1.z.string().max(200).optional(), valueMinor: minor })).max(30),
    dependants: zod_1.z.coerce.number().int().min(0).max(20).optional(),
    bank: zod_1.z.object({ holderName: zod_1.z.string().max(120), country, accountIdentifier: zod_1.z.string().min(5).max(40), routing: zod_1.z.string().max(20).optional(), bankName: zod_1.z.string().max(100).optional() }).optional(),
});
exports.CreditAuthorizationSchema = zod_1.z.object({ consentIds: zod_1.z.array(zod_1.z.string().uuid()).min(1), disclosureVersionId: zod_1.z.string().uuid(), acknowledgedAt: zod_1.z.string().datetime(),
    nationalIdentifierForCreditCheck: zod_1.z.object({ type: zod_1.z.string(), value: zod_1.z.string() }).optional() });
exports.ComplianceChecksSchema = zod_1.z.object({
    pepDeclaration: zod_1.z.enum(['NO', 'YES_SELF', 'YES_RELATIVE_OR_ASSOCIATE']), sourceOfFunds: zod_1.z.string().max(300).optional(), sourceOfWealth: zod_1.z.string().max(300).optional(),
    taxResidencyDeclared: zod_1.z.boolean(), actingOnOwnBehalf: zod_1.z.boolean(), purposeOfLoanConfirmed: zod_1.z.boolean(),
    pepDetails: zod_1.z.string().max(500).optional(),
});
exports.ReviewSchema = zod_1.z.object({ confirmedAccurate: zod_1.z.literal(true) });
exports.SubmissionSchema = zod_1.z.object({ agreementSignatureId: zod_1.z.string().uuid() });
/** The asset(s) the customer is offering as security. Assets are declared in the collateral registry; the step records which ones back this application. */
exports.CollateralStepSchema = zod_1.z.object({ assetIds: zod_1.z.array(zod_1.z.string().uuid()).min(1, 'Add at least one asset').max(10) });
/** Stores only bank-link metadata. Credentials and transaction data must never be submitted here. */
exports.BankLinkStepSchema = zod_1.z.object({ country: zod_1.z.string().min(2).max(2), bank: zod_1.z.string().min(1).max(100), bankName: zod_1.z.string().min(1).max(160), linkedAt: zod_1.z.string().datetime(), accountMask: zod_1.z.string().max(80).optional(), referenceId: zod_1.z.string().max(120).optional(), simulated: zod_1.z.literal(true) });
/** Is an asset needed? Always for secured products; otherwise when the amount is above the product's threshold. */
function collateralRequirement(cfg, amountMinor) {
    if (cfg.secured)
        return { required: true, reason: 'SECURED_PRODUCT' };
    if (cfg.collateralThresholdMinor && amountMinor > cfg.collateralThresholdMinor)
        return { required: true, reason: 'ABOVE_THRESHOLD' };
    return { required: false, reason: null };
}
exports.STEP_SCHEMAS = {
    LOAN_SELECTION: exports.LoanSelectionSchema, PERSONAL_PROFILE: exports.PersonalProfileSchema, RESIDENCY: exports.ResidencySchema, IDENTITY: exports.IdentitySchema,
    EMPLOYMENT: exports.EmploymentSchema, FINANCIAL_PROFILE: exports.FinancialProfileSchema, CREDIT_AUTHORIZATION: exports.CreditAuthorizationSchema,
    COLLATERAL: exports.CollateralStepSchema, BANK_LINK: exports.BankLinkStepSchema, COMPLIANCE_CHECKS: exports.ComplianceChecksSchema, REVIEW: exports.ReviewSchema,
};
// ---------- Products ----------
const ruleCondition = zod_1.z.lazy(() => zod_1.z.union([
    zod_1.z.object({ all: zod_1.z.array(ruleCondition) }), zod_1.z.object({ any: zod_1.z.array(ruleCondition) }), zod_1.z.object({ not: ruleCondition }),
    zod_1.z.object({ fact: zod_1.z.string(), op: zod_1.z.enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'exists', 'contains', 'between', 'startsWith']), value: zod_1.z.any().optional() }),
]));
exports.ProductConfigSchema = zod_1.z.object({
    code: zod_1.z.string().regex(/^[A-Z0-9_]{3,60}$/), productType: zod_1.z.string(), name: zod_1.z.string().min(3).max(120), category: zod_1.z.enum(enums_1.PRODUCT_CATEGORIES),
    description: zod_1.z.string().max(2000).optional(), countries: zod_1.z.array(country).min(1), regions: zod_1.z.record(zod_1.z.array(zod_1.z.string())).optional(), currency,
    minAmountMinor: minor.positive(), maxAmountMinor: minor.positive(), minTermPeriods: zod_1.z.number().int().min(1), maxTermPeriods: zod_1.z.number().int().min(1),
    allowedFrequencies: zod_1.z.array(zod_1.z.enum(enums_1.REPAYMENT_FREQUENCIES)).min(1), repaymentStructure: zod_1.z.enum(enums_1.REPAYMENT_STRUCTURES),
    interestMethod: zod_1.z.enum(enums_1.INTEREST_METHODS), rateType: zod_1.z.enum(enums_1.RATE_TYPES), dayCount: zod_1.z.enum(enums_1.DAY_COUNTS).optional(),
    baseRatePct: zod_1.z.number().min(0).max(1000), rateSpreadPct: zod_1.z.number().min(-100).max(1000).optional(), referenceRate: zod_1.z.string().max(30).optional(),
    interestOnlyPeriodsMax: zod_1.z.number().int().min(0).optional(), balloonAllowed: zod_1.z.boolean().default(false),
    secured: zod_1.z.boolean(), collateralTypes: zod_1.z.array(zod_1.z.string()).optional(), maxLtvPct: zod_1.z.number().min(0).max(200).optional(),
    /** Unsecured loans ABOVE this amount (minor units) also need an asset declared. Leave empty for no threshold. */
    collateralThresholdMinor: minor.optional(),
    fees: zod_1.z.array(zod_1.z.object({ code: zod_1.z.string(), name: zod_1.z.string(), kind: zod_1.z.enum(['FIXED', 'PERCENT_OF_PRINCIPAL', 'RECURRING_PER_INSTALLMENT']), amountMinor: minor.optional(), pct: zod_1.z.number().min(0).max(100).optional(), timing: zod_1.z.enum(['UPFRONT_DEDUCTED', 'UPFRONT_PAID', 'FINANCED', 'RECURRING']), taxable: zod_1.z.boolean().default(false) })).default([]),
    taxRatePct: zod_1.z.number().min(0).max(100).optional(),
    earlyRepayment: zod_1.z.object({ allowed: zod_1.z.boolean(), feeType: zod_1.z.enum(['NONE', 'PCT_OF_PREPAID', 'FIXED']), pct: zod_1.z.number().optional(), fixedMinor: minor.optional(), capMinor: minor.optional(), windowMonths: zod_1.z.number().int().optional() }),
    lateFee: zod_1.z.object({ type: zod_1.z.enum(['NONE', 'FIXED', 'PCT_OF_OVERDUE']), fixedMinor: minor.optional(), pct: zod_1.z.number().optional(), capMinor: minor.optional(), graceDays: zod_1.z.number().int().min(0).optional() }),
    allocationOrder: zod_1.z.array(zod_1.z.enum(['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'])).min(1),
    eligibility: ruleCondition.optional(), creditThresholds: zod_1.z.object({ minCreditScore: zod_1.z.number().optional(), maxFraudScore: zod_1.z.number().optional(), minIdentityConfidence: zod_1.z.number().optional() }).optional(),
    affordabilityPolicy: zod_1.z.object({ maxDtiPct: zod_1.z.number().optional(), maxPaymentToIncomePct: zod_1.z.number().optional(), minDisposableAfterLoanMinor: minor.optional(), minResidualIncomeMinor: minor.optional(), maxLtvPct: zod_1.z.number().optional(), stressScenarios: zod_1.z.array(zod_1.z.object({ name: zod_1.z.string(), rateShockPctPoints: zod_1.z.number().optional(), incomeShockPct: zod_1.z.number().optional(), expenseShockPct: zod_1.z.number().optional() })).optional() }).optional(),
    approvalAuthority: zod_1.z.enum(['AUTOMATED_STANDARD', 'UNDERWRITER', 'SENIOR_UNDERWRITER', 'BUSINESS_CREDIT', 'MORTGAGE_UNDERWRITING']).default('UNDERWRITER'),
    automatedDecisioningAllowed: zod_1.z.boolean().default(false),
    delinquencyPolicy: zod_1.z.object({ dueSoonDays: zod_1.z.number().int(), pastDueFromDays: zod_1.z.number().int(), delinquentFromDays: zod_1.z.number().int(), defaultFromDays: zod_1.z.number().int(), legalReviewFromDays: zod_1.z.number().int().optional(), chargeOffFromDays: zod_1.z.number().int().optional() }),
    hardshipPolicy: zod_1.z.object({ enabled: zod_1.z.boolean(), options: zod_1.z.array(zod_1.z.enum(['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION', 'INTEREST_FREEZE', 'RESTRUCTURE'])), maxHolidayMonths: zod_1.z.number().int().optional() }),
    requiredDocuments: zod_1.z.array(zod_1.z.object({ kind: zod_1.z.enum(enums_1.DOCUMENT_KINDS), when: ruleCondition.optional(), reason: zod_1.z.string().max(300), optional: zod_1.z.boolean().default(false) })).default([]),
    disclosureTemplateKey: zod_1.z.string().optional(), agreementTemplateKey: zod_1.z.string().optional(),
    offerValidityDays: zod_1.z.number().int().min(1).max(90).default(14), coolingOffDays: zod_1.z.number().int().min(0).max(60).optional(),
});
// ---------- Privacy ----------
exports.ConsentSchema = zod_1.z.object({ purpose: zod_1.z.enum(enums_1.CONSENT_PURPOSES), granted: zod_1.z.boolean(), noticeVersionId: zod_1.z.string().uuid().optional() });
exports.DsrSchema = zod_1.z.object({ type: zod_1.z.enum(enums_1.DSR_TYPES), details: zod_1.z.string().max(2000).optional(), fields: zod_1.z.array(zod_1.z.string()).max(30).optional() });
// ---------- Support / messaging / complaints ----------
exports.MessageSchema = zod_1.z.object({ body: zod_1.z.string().min(1).max(5000), applicationId: zod_1.z.string().uuid().optional(), loanId: zod_1.z.string().uuid().optional(), threadId: zod_1.z.string().uuid().optional(), subject: zod_1.z.string().max(150).optional(), attachmentDocumentIds: zod_1.z.array(zod_1.z.string().uuid()).max(5).optional() });
exports.ComplaintSchema = zod_1.z.object({ category: zod_1.z.enum(['PRODUCT', 'SERVICE', 'FEES_AND_CHARGES', 'COLLECTIONS_CONDUCT', 'PRIVACY', 'DISCRIMINATION', 'FRAUD_OR_SCAM', 'OTHER']), description: zod_1.z.string().min(10).max(5000), loanId: zod_1.z.string().uuid().optional(), applicationId: zod_1.z.string().uuid().optional(), vulnerable: zod_1.z.boolean().optional() });
exports.HardshipSchema = zod_1.z.object({ loanId: zod_1.z.string().uuid(), reasonCode: zod_1.z.enum(['REDUCED_INCOME', 'JOB_LOSS', 'ILLNESS_OR_BEREAVEMENT', 'INCREASED_EXPENSES', 'DISASTER', 'OTHER']), requestedRelief: zod_1.z.enum(['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION', 'INTEREST_FREEZE', 'RESTRUCTURE']), monthlyIncomeMinor: minor.optional(), monthlyExpensesMinor: minor.optional(), notes: zod_1.z.string().max(3000).optional() });
exports.PaymentIntentSchema = zod_1.z.object({ loanId: zod_1.z.string().uuid(), amountMinor: minor.positive(), intent: zod_1.z.enum(['REGULAR', 'ADDITIONAL_PRINCIPAL', 'EARLY_SETTLEMENT']).default('REGULAR'), idempotencyKey: zod_1.z.string().min(8).max(80), method: zod_1.z.enum(['BANK_TRANSFER', 'DIRECT_DEBIT', 'MANUAL_REFERENCE']).default('DIRECT_DEBIT') });
exports.AutopaySchema = zod_1.z.object({ loanId: zod_1.z.string().uuid(), enabled: zod_1.z.boolean(), mandateReference: zod_1.z.string().max(60).optional() });
// ---------- Staff ----------
exports.StaffCreateSchema = zod_1.z.object({ email: zod_1.z.string().email().toLowerCase(), fullName: zod_1.z.string().min(2).max(120), roles: zod_1.z.array(zod_1.z.string()).min(1), countries: zod_1.z.array(country).min(1), specialisms: zod_1.z.array(zod_1.z.string()).optional(), department: zod_1.z.string().max(80).optional(), managerId: zod_1.z.string().uuid().optional() });
exports.DecisionSchema = zod_1.z.object({ decision: zod_1.z.enum(['APPROVE', 'DECLINE', 'REFER', 'CONDITIONAL_APPROVE', 'REQUEST_INFO']), reasonCodes: zod_1.z.array(zod_1.z.string()).min(1), rationale: zod_1.z.string().min(10).max(4000), approvedAmountMinor: minor.optional(), approvedTermPeriods: zod_1.z.number().int().optional(), approvedRatePct: zod_1.z.number().optional(), conditions: zod_1.z.array(zod_1.z.object({ code: zod_1.z.string(), description: zod_1.z.string() })).optional() });
exports.RevealSchema = zod_1.z.object({ reason: zod_1.z.enum(['identity_verification_review', 'fraud_investigation', 'regulatory_request', 'credit_bureau_dispute', 'legal_requirement']), note: zod_1.z.string().min(10).max(500) });
exports.TwoPersonDecisionSchema = zod_1.z.object({ approve: zod_1.z.boolean(), comment: zod_1.z.string().max(500).optional() });
//# sourceMappingURL=contracts.js.map