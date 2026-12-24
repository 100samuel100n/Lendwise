import { z } from 'zod';
import { CONSENT_PURPOSES, DOCUMENT_KINDS, DSR_TYPES, EMPLOYMENT_STATUSES, INTEREST_METHODS, DAY_COUNTS, PRODUCT_CATEGORIES, RATE_TYPES, REPAYMENT_FREQUENCIES, REPAYMENT_STRUCTURES } from './enums';

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const country = z.string().length(2).toUpperCase();
const currency = z.string().length(3).toUpperCase();
const minor = z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const passwordRule = z.string().min(12, 'At least 12 characters').max(128)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), 'Use upper-case, lower-case and a number');

// ---------- Auth ----------
export const RegisterSchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  password: passwordRule,
  country: country,
  preferredLanguage: z.string().min(2).max(8).default('en'),
  accountType: z.enum(['INDIVIDUAL', 'BUSINESS']).default('INDIVIDUAL'),
  acceptTerms: z.literal(true),
  deviceId: z.string().max(100).optional(),
});
export const LoginSchema = z.object({ email: z.string().email().toLowerCase(), password: z.string().min(1).max(128), deviceId: z.string().max(100).optional() });
export const VerifyCodeSchema = z.object({ code: z.string().regex(/^\d{6}$/) });
export const PhoneStartSchema = z.object({ phone: z.string().regex(/^\+[1-9]\d{6,14}$/, 'Use international format e.g. +14155550123') });
export const MfaChallengeSchema = z.object({ challengeId: z.string().uuid(), code: z.string().min(6).max(10), method: z.enum(['TOTP', 'SMS', 'BACKUP_CODE']).default('TOTP') });
export const StepUpSchema = z.object({ code: z.string().min(6).max(10).optional(), method: z.enum(['TOTP', 'SMS', 'BACKUP_CODE', 'PASSKEY']).default('TOTP'), passkeyResponse: z.any().optional() });
export const PasswordResetRequestSchema = z.object({ email: z.string().email().toLowerCase() });
export const PasswordResetSchema = z.object({ token: z.string().min(20), password: passwordRule });
export const ChangePasswordSchema = z.object({ currentPassword: z.string(), newPassword: passwordRule });

// ---------- Calculator / quotes ----------
export const CalculatorSchema = z.object({
  productId: z.string().uuid(),
  amountMinor: minor.positive(),
  termPeriods: z.coerce.number().int().min(1).max(1200),
  frequency: z.enum(REPAYMENT_FREQUENCIES),
  region: z.string().max(8).optional(),
  firstDueDate: iso.optional(),
});

// ---------- Application wizard steps ----------
export const LoanSelectionSchema = z.object({
  country: country, region: z.string().max(8).optional(), category: z.enum(PRODUCT_CATEGORIES), productId: z.string().uuid(),
  amountMinor: minor.positive(), currency: currency, purpose: z.string().min(2).max(300),
  termPeriods: z.coerce.number().int().min(1), frequency: z.enum(REPAYMENT_FREQUENCIES),
  repeatBorrower: z.boolean().optional(), refinancesLoanId: z.string().uuid().optional(),
  applicantType: z.enum(['INDIVIDUAL', 'BUSINESS']).default('INDIVIDUAL'),
  businessId: z.string().uuid().optional(),
});
const addressSchema = z.object({
  line1: z.string().min(1).max(120), line2: z.string().max(120).optional(), unit: z.string().max(20).optional(), city: z.string().min(1).max(80),
  region: z.string().max(40).optional(), postalCode: z.string().min(2).max(12), country: country,
});
export const PersonalProfileSchema = z.object({
  legalFirstName: z.string().min(1).max(80), middleName: z.string().max(80).optional(), legalLastName: z.string().min(1).max(80),
  previousNames: z.array(z.string().max(120)).max(5).optional(), dateOfBirth: iso, countryOfBirth: country.optional(),
  citizenships: z.array(country).max(4).optional(), countryOfResidence: country,
  gender: z.string().max(30).optional(), maritalStatus: z.string().max(30).optional(),
  residentialStatus: z.enum(['CITIZEN', 'PERMANENT_RESIDENT', 'TEMPORARY_RESIDENT', 'OTHER']), preferredLanguage: z.string().max(8),
  taxResidencies: z.array(country).max(4).optional(),
  secondaryEmail: z.string().email().optional(), alternativePhone: z.string().regex(/^\+[1-9]\d{6,14}$/).optional(), mailingAddress: addressSchema.optional(),
});
export const ResidencySchema = z.object({
  address: addressSchema, residentSince: iso, tenure: z.enum(['OWNER', 'MORTGAGED', 'RENTING', 'LIVING_WITH_FAMILY', 'OTHER']).optional(),
  previousAddress: addressSchema.optional(), proofDocumentIds: z.array(z.string().uuid()).max(5).optional(),
});
const ID_DOC_TYPES = ['PASSPORT', 'NATIONAL_ID_CARD', 'DRIVING_LICENCE', 'RESIDENCE_PERMIT', 'STATE_ID', 'PROVINCIAL_ID'] as const;
const IdDocumentSchema = z.object({
  documentType: z.enum(ID_DOC_TYPES),
  /** Required unless `keepExisting` is true (the details already saved for this draft are reused, so the customer does not retype them). */
  documentNumber: z.string().min(4).max(24).optional(), documentIssuingCountry: country.optional(), documentExpiry: iso.optional(), documentIssueDate: iso.optional(),
  frontDocumentId: z.string().uuid(), backDocumentId: z.string().uuid().optional(),
  keepExisting: z.boolean().optional(),
}).superRefine((v, ctx) => {
  if (v.keepExisting) return;
  for (const k of ['documentNumber', 'documentIssuingCountry', 'documentExpiry'] as const) if (!v[k]) ctx.addIssue({ code: 'custom', path: [k], message: 'Required' });
});
/**
 * Identity step.
 *  - TWO documents: a primary ID (national / state / provincial ID) plus a driving licence or passport. A second document may be waived per application by an admin (see identity-waiver endpoints).
 *  - The facial check is ALWAYS required, and only after the customer has given biometric consent (biometricConsentId must be a granted BIOMETRIC_LIVENESS consent).
 */
export const IdentitySchema = z.object({
  documentType: z.enum(ID_DOC_TYPES),
  documentNumber: z.string().min(4).max(24).optional(), documentIssuingCountry: country.optional(), documentExpiry: iso.optional(), documentIssueDate: iso.optional(),
  /** true ⇒ reuse the document number / national identifier already saved on this draft instead of asking for them again */
  keepExisting: z.boolean().optional(),
  frontDocumentId: z.string().uuid(), backDocumentId: z.string().uuid().optional(),
  secondDocument: IdDocumentSchema.optional(),
  selfieDocumentId: z.string().uuid({ message: 'The facial check is required' }),
  biometricConsentId: z.string().uuid({ message: 'Consent to the facial check is required' }),
  /** Stored with the facial check: the full recording and the screenshots taken at every stage. Never shown back to the customer. */
  livenessVideoDocumentId: z.string().uuid().optional(), livenessFrameDocumentIds: z.array(z.string().uuid()).max(10).optional(),
  /** Sensitive national identifier — accepted ONLY on this step, tokenised into the vault immediately */
  nationalIdentifier: z.object({ type: z.string().max(30), value: z.string().min(4).max(30) }).optional(),
  mrzLines: z.array(z.string()).min(2).max(3).optional(),
}).superRefine((v, ctx) => {
  if (v.keepExisting) return;
  for (const k of ['documentNumber', 'documentIssuingCountry', 'documentExpiry'] as const) if (!v[k]) ctx.addIssue({ code: 'custom', path: [k], message: 'Required' });
});
export const EmploymentSchema = z.object({
  status: z.enum(EMPLOYMENT_STATUSES), employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'TEMPORARY', 'ZERO_HOURS', 'OTHER']).optional(),
  employerName: z.string().max(160).optional(), employerAddress: addressSchema.optional(), employerPhone: z.string().max(30).optional(),
  jobTitle: z.string().max(100).optional(), occupation: z.string().max(100).optional(), industry: z.string().max(100).optional(),
  startDate: iso.optional(), contractType: z.string().max(40).optional(),
  grossAnnualIncomeMinor: minor.optional(), netMonthlyIncomeMinor: minor.optional(), salaryFrequency: z.enum(['WEEKLY', 'BIWEEKLY', 'SEMI_MONTHLY', 'MONTHLY']).optional(),
  additionalIncomeMinor: minor.optional(), previousEmployer: z.object({ name: z.string(), from: iso, to: iso }).optional(),
  selfEmployed: z.object({
    businessName: z.string().max(160), registrationNumber: z.string().max(40).optional(), ownershipPct: z.coerce.number().min(0).max(100), tradingSince: iso,
    annualRevenueMinor: minor, annualExpensesMinor: minor, netProfitMinor: minor.optional(), hasAccountant: z.boolean().optional(),
  }).optional(),
  retirementIncomeMinor: minor.optional(),
});
export const FinancialProfileSchema = z.object({
  currency, income: z.array(z.object({ source: z.enum(['SALARY', 'BUSINESS', 'RENTAL', 'INVESTMENT', 'PENSION', 'BENEFITS', 'OTHER']), monthlyMinor: minor, verified: z.boolean().optional() })).max(15),
  expenses: z.object({ housingMinor: minor, utilitiesMinor: minor, transportMinor: minor, foodMinor: minor, insuranceMinor: minor, childcareMinor: minor.optional(), otherCommitmentsMinor: minor }),
  liabilities: z.array(z.object({ kind: z.enum(['CREDIT_CARD', 'MORTGAGE', 'PERSONAL_LOAN', 'AUTO_LOAN', 'STUDENT_LOAN', 'OVERDRAFT', 'GUARANTEE', 'OTHER']), lender: z.string().max(100).optional(), outstandingMinor: minor, monthlyPaymentMinor: minor, limitMinor: minor.optional() })).max(30),
  assets: z.array(z.object({ kind: z.enum(['PROPERTY', 'VEHICLE', 'SAVINGS', 'INVESTMENTS', 'BUSINESS', 'OTHER']), description: z.string().max(200).optional(), valueMinor: minor })).max(30),
  dependants: z.coerce.number().int().min(0).max(20).optional(),
  bank: z.object({ holderName: z.string().max(120), country, accountIdentifier: z.string().min(5).max(40), routing: z.string().max(20).optional(), bankName: z.string().max(100).optional() }).optional(),
});
export const CreditAuthorizationSchema = z.object({ consentIds: z.array(z.string().uuid()).min(1), disclosureVersionId: z.string().uuid(), acknowledgedAt: z.string().datetime(),
  nationalIdentifierForCreditCheck: z.object({ type: z.string(), value: z.string() }).optional() });
export const ComplianceChecksSchema = z.object({
  pepDeclaration: z.enum(['NO', 'YES_SELF', 'YES_RELATIVE_OR_ASSOCIATE']), sourceOfFunds: z.string().max(300).optional(), sourceOfWealth: z.string().max(300).optional(),
  taxResidencyDeclared: z.boolean(), actingOnOwnBehalf: z.boolean(), purposeOfLoanConfirmed: z.boolean(),
  pepDetails: z.string().max(500).optional(),
});
export const ReviewSchema = z.object({ confirmedAccurate: z.literal(true) });
export const SubmissionSchema = z.object({ agreementSignatureId: z.string().uuid() });

/** The asset(s) the customer is offering as security. Assets are declared in the collateral registry; the step records which ones back this application. */
export const CollateralStepSchema = z.object({ assetIds: z.array(z.string().uuid()).min(1, 'Add at least one asset').max(10) });

/** Stores only bank-link metadata. Credentials and transaction data must never be submitted here. */
export const BankLinkStepSchema = z.object({ country: z.string().min(2).max(2), bank: z.string().min(1).max(100), bankName: z.string().min(1).max(160), linkedAt: z.string().datetime(), accountMask: z.string().max(80).optional(), referenceId: z.string().max(120).optional(), simulated: z.literal(true) });

/** Is an asset needed? Always for secured products; otherwise when the amount is above the product's threshold. */
export function collateralRequirement(cfg: { secured?: boolean; collateralThresholdMinor?: number | null }, amountMinor: number): { required: boolean; reason: 'SECURED_PRODUCT' | 'ABOVE_THRESHOLD' | null } {
  if (cfg.secured) return { required: true, reason: 'SECURED_PRODUCT' };
  if (cfg.collateralThresholdMinor && amountMinor > cfg.collateralThresholdMinor) return { required: true, reason: 'ABOVE_THRESHOLD' };
  return { required: false, reason: null };
}

export const STEP_SCHEMAS = {
  LOAN_SELECTION: LoanSelectionSchema, PERSONAL_PROFILE: PersonalProfileSchema, RESIDENCY: ResidencySchema, IDENTITY: IdentitySchema,
  EMPLOYMENT: EmploymentSchema, FINANCIAL_PROFILE: FinancialProfileSchema, CREDIT_AUTHORIZATION: CreditAuthorizationSchema,
  COLLATERAL: CollateralStepSchema, BANK_LINK: BankLinkStepSchema, COMPLIANCE_CHECKS: ComplianceChecksSchema, REVIEW: ReviewSchema,
} as const;

// ---------- Products ----------
const ruleCondition: z.ZodType<any> = z.lazy(() => z.union([
  z.object({ all: z.array(ruleCondition) }), z.object({ any: z.array(ruleCondition) }), z.object({ not: ruleCondition }),
  z.object({ fact: z.string(), op: z.enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte', 'in', 'nin', 'exists', 'contains', 'between', 'startsWith']), value: z.any().optional() }),
]));
export const ProductConfigSchema = z.object({
  code: z.string().regex(/^[A-Z0-9_]{3,60}$/), productType: z.string(), name: z.string().min(3).max(120), category: z.enum(PRODUCT_CATEGORIES),
  description: z.string().max(2000).optional(), countries: z.array(country).min(1), regions: z.record(z.array(z.string())).optional(), currency,
  minAmountMinor: minor.positive(), maxAmountMinor: minor.positive(), minTermPeriods: z.number().int().min(1), maxTermPeriods: z.number().int().min(1),
  allowedFrequencies: z.array(z.enum(REPAYMENT_FREQUENCIES)).min(1), repaymentStructure: z.enum(REPAYMENT_STRUCTURES),
  interestMethod: z.enum(INTEREST_METHODS), rateType: z.enum(RATE_TYPES), dayCount: z.enum(DAY_COUNTS).optional(),
  baseRatePct: z.number().min(0).max(1000), rateSpreadPct: z.number().min(-100).max(1000).optional(), referenceRate: z.string().max(30).optional(),
  interestOnlyPeriodsMax: z.number().int().min(0).optional(), balloonAllowed: z.boolean().default(false),
  secured: z.boolean(), collateralTypes: z.array(z.string()).optional(), maxLtvPct: z.number().min(0).max(200).optional(),
  /** Unsecured loans ABOVE this amount (minor units) also need an asset declared. Leave empty for no threshold. */
  collateralThresholdMinor: minor.optional(),
  fees: z.array(z.object({ code: z.string(), name: z.string(), kind: z.enum(['FIXED', 'PERCENT_OF_PRINCIPAL', 'RECURRING_PER_INSTALLMENT']), amountMinor: minor.optional(), pct: z.number().min(0).max(100).optional(), timing: z.enum(['UPFRONT_DEDUCTED', 'UPFRONT_PAID', 'FINANCED', 'RECURRING']), taxable: z.boolean().default(false) })).default([]),
  taxRatePct: z.number().min(0).max(100).optional(),
  earlyRepayment: z.object({ allowed: z.boolean(), feeType: z.enum(['NONE', 'PCT_OF_PREPAID', 'FIXED']), pct: z.number().optional(), fixedMinor: minor.optional(), capMinor: minor.optional(), windowMonths: z.number().int().optional() }),
  lateFee: z.object({ type: z.enum(['NONE', 'FIXED', 'PCT_OF_OVERDUE']), fixedMinor: minor.optional(), pct: z.number().optional(), capMinor: minor.optional(), graceDays: z.number().int().min(0).optional() }),
  allocationOrder: z.array(z.enum(['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'])).min(1),
  eligibility: ruleCondition.optional(), creditThresholds: z.object({ minCreditScore: z.number().optional(), maxFraudScore: z.number().optional(), minIdentityConfidence: z.number().optional() }).optional(),
  affordabilityPolicy: z.object({ maxDtiPct: z.number().optional(), maxPaymentToIncomePct: z.number().optional(), minDisposableAfterLoanMinor: minor.optional(), minResidualIncomeMinor: minor.optional(), maxLtvPct: z.number().optional(), stressScenarios: z.array(z.object({ name: z.string(), rateShockPctPoints: z.number().optional(), incomeShockPct: z.number().optional(), expenseShockPct: z.number().optional() })).optional() }).optional(),
  approvalAuthority: z.enum(['AUTOMATED_STANDARD', 'UNDERWRITER', 'SENIOR_UNDERWRITER', 'BUSINESS_CREDIT', 'MORTGAGE_UNDERWRITING']).default('UNDERWRITER'),
  automatedDecisioningAllowed: z.boolean().default(false),
  delinquencyPolicy: z.object({ dueSoonDays: z.number().int(), pastDueFromDays: z.number().int(), delinquentFromDays: z.number().int(), defaultFromDays: z.number().int(), legalReviewFromDays: z.number().int().optional(), chargeOffFromDays: z.number().int().optional() }),
  hardshipPolicy: z.object({ enabled: z.boolean(), options: z.array(z.enum(['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION', 'INTEREST_FREEZE', 'RESTRUCTURE'])), maxHolidayMonths: z.number().int().optional() }),
  requiredDocuments: z.array(z.object({ kind: z.enum(DOCUMENT_KINDS), when: ruleCondition.optional(), reason: z.string().max(300), optional: z.boolean().default(false) })).default([]),
  disclosureTemplateKey: z.string().optional(), agreementTemplateKey: z.string().optional(),
  offerValidityDays: z.number().int().min(1).max(90).default(14), coolingOffDays: z.number().int().min(0).max(60).optional(),
});
export type ProductConfig = z.infer<typeof ProductConfigSchema>;

// ---------- Privacy ----------
export const ConsentSchema = z.object({ purpose: z.enum(CONSENT_PURPOSES), granted: z.boolean(), noticeVersionId: z.string().uuid().optional() });
export const DsrSchema = z.object({ type: z.enum(DSR_TYPES), details: z.string().max(2000).optional(), fields: z.array(z.string()).max(30).optional() });

// ---------- Support / messaging / complaints ----------
export const MessageSchema = z.object({ body: z.string().min(1).max(5000), applicationId: z.string().uuid().optional(), loanId: z.string().uuid().optional(), threadId: z.string().uuid().optional(), subject: z.string().max(150).optional(), attachmentDocumentIds: z.array(z.string().uuid()).max(5).optional() });
export const ComplaintSchema = z.object({ category: z.enum(['PRODUCT', 'SERVICE', 'FEES_AND_CHARGES', 'COLLECTIONS_CONDUCT', 'PRIVACY', 'DISCRIMINATION', 'FRAUD_OR_SCAM', 'OTHER']), description: z.string().min(10).max(5000), loanId: z.string().uuid().optional(), applicationId: z.string().uuid().optional(), vulnerable: z.boolean().optional() });
export const HardshipSchema = z.object({ loanId: z.string().uuid(), reasonCode: z.enum(['REDUCED_INCOME', 'JOB_LOSS', 'ILLNESS_OR_BEREAVEMENT', 'INCREASED_EXPENSES', 'DISASTER', 'OTHER']), requestedRelief: z.enum(['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION', 'INTEREST_FREEZE', 'RESTRUCTURE']), monthlyIncomeMinor: minor.optional(), monthlyExpensesMinor: minor.optional(), notes: z.string().max(3000).optional() });
export const PaymentIntentSchema = z.object({ loanId: z.string().uuid(), amountMinor: minor.positive(), intent: z.enum(['REGULAR', 'ADDITIONAL_PRINCIPAL', 'EARLY_SETTLEMENT']).default('REGULAR'), idempotencyKey: z.string().min(8).max(80), method: z.enum(['BANK_TRANSFER', 'DIRECT_DEBIT', 'MANUAL_REFERENCE']).default('DIRECT_DEBIT') });
export const AutopaySchema = z.object({ loanId: z.string().uuid(), enabled: z.boolean(), mandateReference: z.string().max(60).optional() });

// ---------- Staff ----------
export const StaffCreateSchema = z.object({ email: z.string().email().toLowerCase(), fullName: z.string().min(2).max(120), roles: z.array(z.string()).min(1), countries: z.array(country).min(1), specialisms: z.array(z.string()).optional(), department: z.string().max(80).optional(), managerId: z.string().uuid().optional() });
export const DecisionSchema = z.object({ decision: z.enum(['APPROVE', 'DECLINE', 'REFER', 'CONDITIONAL_APPROVE', 'REQUEST_INFO']), reasonCodes: z.array(z.string()).min(1), rationale: z.string().min(10).max(4000), approvedAmountMinor: minor.optional(), approvedTermPeriods: z.number().int().optional(), approvedRatePct: z.number().optional(), conditions: z.array(z.object({ code: z.string(), description: z.string() })).optional() });
export const RevealSchema = z.object({ reason: z.enum(['identity_verification_review', 'fraud_investigation', 'regulatory_request', 'credit_bureau_dispute', 'legal_requirement']), note: z.string().min(10).max(500) });
export const TwoPersonDecisionSchema = z.object({ approve: z.boolean(), comment: z.string().max(500).optional() });