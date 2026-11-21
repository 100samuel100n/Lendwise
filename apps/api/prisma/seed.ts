/**
 * Seed. SAFE BY DEFAULT:
 *  - every country/region/category in the compliance matrix is created DRAFT (not lendable) — compliance must complete and activate each one
 *  - a bootstrap SUPER_ADMIN is created from BOOTSTRAP_ADMIN_EMAIL (password set via an emailed/printed reset link; MFA enrolment is forced at first login)
 *  - DEMO data (a demo market, product, model, funding source, TEMPLATES marked "not legal text") is created ONLY when SEED_DEMO=true
 *    and is REFUSED when APP_ENV=production.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { COUNTRIES, PRODUCT_CATEGORIES, ProductConfig } from '@lending/shared';
import { DEFAULT_FRAUD_RULES } from '@lending/engine';
import { buildProfileFields } from './compliance-data';

const prisma = new PrismaClient();
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const DEMO = process.env.SEED_DEMO === 'true';
const PROD = process.env.APP_ENV === 'production';

const TEMPLATES: Record<string, string> = {
  PRE_CONTRACTUAL_DISCLOSURE: `# Pre-contractual information\n\n> TEMPLATE — NOT LEGAL TEXT. Replace with counsel-approved wording for {{country}}.\n\n**Lender:** {{lenderName}} ({{lenderRegistration}})\n\n**Applicant:** {{applicantName}}\n\n**Product:** {{productName}}\n\n**Amount requested:** {{money amountMinor currency}} over {{termPeriods}} {{frequency}} repayments\n\n**Interest rate type:** {{rateType}}\n\nThe final rate, total cost of credit and representative APR will be shown in your personal offer. This document is not an offer. Your application reference is {{reference}}.\n\n## Your rights\n\nYou may withdraw your application at any time before accepting an offer. You may ask for a person to review any automated decision. You may complain to us at {{supportEmail}}. Data protection enquiries: {{dpoEmail}}.`,
  CONSENT_RECORD: `# Consents\n\n> TEMPLATE — NOT LEGAL TEXT.\n\nBy continuing you authorise {{lenderName}} to verify your identity and, where you consent, to obtain a credit report from a credit reference agency for the purpose of assessing application {{reference}}. You can withdraw consent at any time from your privacy settings.`,
  PRIVACY_NOTICE: `# Privacy notice\n\n> TEMPLATE — NOT LEGAL TEXT.\n\n{{lenderName}} processes your personal data to assess and administer your loan. Contact: {{dpoEmail}}.`,
  LOAN_OFFER_LETTER: `# Loan offer {{reference}}\n\n> TEMPLATE — NOT LEGAL TEXT.\n\nDear {{borrowerName}},\n\nWe are pleased to offer you a **{{productName}}** of **{{money principalMinor currency}}** repayable over **{{termPeriods}}** {{frequency}} instalments.\n\n- {{rateType}} interest rate: **{{pct annualRatePct 2}}**\n- {{aprName}}: **{{pct aprPct 1}}**\n- Regular instalment: **{{money regularInstallmentMinor currency}}**\n- Total interest: {{money totalInterestMinor currency}}\n- Total cost of borrowing: {{money totalCostOfBorrowingMinor currency}}\n- Total repayable: **{{money totalRepayableMinor currency}}**\n\nThis offer is valid until **{{expiryDate}}**.\n\n{{#if conditions.length}}## Conditions\n{{#each conditions}}- {{description}}\n{{/each}}{{/if}}`,
  APR_DISCLOSURE: `# Cost of credit\n\n> TEMPLATE — NOT LEGAL TEXT.\n\n| Item | Amount |\n|---|---|\n| Amount of credit | {{money principalMinor currency}} |\n| Total interest | {{money totalInterestMinor currency}} |\n| Total cost of borrowing | {{money totalCostOfBorrowingMinor currency}} |\n| Total repayable | {{money totalRepayableMinor currency}} |\n| {{aprName}} | {{pct aprPct 1}} |\n\n{{#each fees}}- {{name}}: {{money amountMinor ../currency}} ({{timing}})\n{{/each}}\n\n## Early repayment\nAllowed: {{earlyRepayment.allowed}}. Fee type: {{earlyRepayment.feeType}}.\n\n## Late payment\nCharge type: {{lateFee.type}}.`,
  REPAYMENT_SCHEDULE: `# Repayment schedule {{reference}}\n\n| # | Due date | Principal | Interest | Fees | Total | Balance |\n|---|---|---|---|---|---|---|\n{{#each schedule}}| {{n}} | {{date dueDate}} | {{money principalMinor ../currency}} | {{money interestMinor ../currency}} | {{money feeMinor ../currency}} | {{money totalMinor ../currency}} | {{money balanceMinor ../currency}} |\n{{/each}}`,
  LOAN_AGREEMENT: `# Loan agreement {{reference}}\n\n> TEMPLATE — NOT LEGAL TEXT. Counsel must replace this with the approved agreement for {{country}}.\n\n**Lender:** {{lenderName}}\n\n**Borrower:** {{borrowerName}}, {{borrowerAddress}}\n\n**Loan:** {{money principalMinor currency}} over {{termPeriods}} {{frequency}} instalments ending {{date maturityDate}}.\n\n**Interest:** {{pct annualRatePct 2}} ({{rateType}}). **{{aprName}}:** {{pct aprPct 1}}.\n\nThe borrower agrees to repay according to the repayment schedule. Cooling-off period (days): {{coolingOffDays}}.`,
  ADVERSE_ACTION_NOTICE: `# Decision on application {{reference}}\n\n> TEMPLATE — NOT LEGAL TEXT.\n\nWe were unable to offer you credit. Principal reasons:\n\n{{#each reasons}}- {{text}}\n{{/each}}\n\nYou may ask for a person to review this decision, ask what data we used, or complain to us.`,
};

async function main() {
  if (DEMO && PROD) throw new Error('SEED_DEMO is refused when APP_ENV=production');
  console.log('Seeding compliance matrix (all DRAFT)…');
  for (const c of COUNTRIES) for (const cat of PRODUCT_CATEGORIES) {
  const base = { aprConvention: c.aprConvention, dayCount: c.defaultDayCount, dsrResponseDays: c.dsrResponseDaysDefault };
  const starter = buildProfileFields(c.code, cat as any) as any;
  const where = { country_region_productCategory: { country: c.code, region: '*', productCategory: cat } };
  const existing = await prisma.complianceProfile.findUnique({ where });
  if (!existing) await prisma.complianceProfile.create({ data: { country: c.code, region: '*', productCategory: cat, status: 'DRAFT', ...base, ...(starter ?? {}) } });
  else if (existing.status === 'DRAFT' && starter && existing.identificationRules == null && existing.collectionsRules == null && existing.rateFeeLimits == null) {
    await prisma.complianceProfile.update({ where: { id: existing.id }, data: { ...starter } });
  }
}

  await prisma.systemSetting.upsert({ where: { key: 'servicing.reminderDays' }, update: {}, create: { key: 'servicing.reminderDays', value: [3] } });
  await prisma.systemSetting.upsert({ where: { key: 'aml.thresholds' }, update: {}, create: { key: 'aml.thresholds', value: { earlyRepaymentDays: 30, unappliedPctOfPrincipal: 50 } } });
  await prisma.systemSetting.upsert({ where: { key: 'disbursement.highValueThresholds' }, update: {}, create: { key: 'disbursement.highValueThresholds', value: {} } });

  // One or several bootstrap super admins: BOOTSTRAP_ADMIN_EMAIL=a@x.com,b@y.com  (safe to re-run: existing accounts are kept and topped up)
  const bootstrapEmails = [...new Set((process.env.BOOTSTRAP_ADMIN_EMAIL ?? '').split(/[,;\s]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))];
  for (const email of bootstrapEmails) {
    let u = await prisma.user.findUnique({ where: { email }, include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } } } });
    if (u && u.type !== 'STAFF') { console.warn(`Skipping ${email}: it already belongs to a CUSTOMER account. Use another email, or convert it from Admin → Access management once you can sign in.`); continue; }
    if (!u) {
      const h = await argon2.hash(randomBytes(32).toString('hex'), { type: argon2.argon2id });
      u = await prisma.user.create({ data: { type: 'STAFF', email, status: 'ACTIVE', emailVerifiedAt: new Date(), mfaRequired: true, password: { create: { hash: h, history: [h] } }, staffProfile: { create: { fullName: 'Bootstrap Administrator', countries: ['*'], roles: { create: [{ role: 'SUPER_ADMIN', grantedBy: '00000000-0000-0000-0000-000000000000' }] } } } }, include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } } } });
    } else {
      if (!u.staffProfile) await prisma.staffProfile.create({ data: { userId: u.id, fullName: 'Bootstrap Administrator', countries: ['*'] } });
      if (!u.staffProfile?.roles.some((r) => r.role === 'SUPER_ADMIN')) await prisma.staffRoleAssignment.create({ data: { userId: u.id, role: 'SUPER_ADMIN', grantedBy: '00000000-0000-0000-0000-000000000000' } });
      await prisma.user.update({ where: { id: u.id }, data: { status: 'ACTIVE', mfaRequired: true } });
    }
    const token = randomBytes(32).toString('base64url');
    await prisma.verificationCode.create({ data: { userId: u.id, purpose: 'PASSWORD_RESET', target: email, codeHash: sha(token), expiresAt: new Date(Date.now() + 24 * 3_600_000) } });
    console.log(`\nBootstrap admin: ${email}\nSet your password (valid 24h): ${process.env.PUBLIC_WEB_URL ?? 'https://lendwise-production-65e8c413.up.railway.app'}/reset-password?token=${token}\nYou will be required to enrol an authenticator app at first sign-in.\n`);
  }

  if (!DEMO) { console.log('Seed complete (no demo data).'); return; }
  console.log('Seeding DEMO data (development only)…');
  const entity = (await prisma.legalEntity.findFirst({ where: { name: 'Meridian Credit (DEMO) Ltd' } })) ?? (await prisma.legalEntity.create({ data: { name: 'Meridian Credit (DEMO) Ltd', country: 'GB', registrationNumber: 'DEMO-000000', reportingCurrency: 'GBP' } }));
  const admin = await prisma.user.findFirst({ where: { type: 'STAFF' } });
  const by = admin?.id ?? '00000000-0000-0000-0000-000000000000';

  const prof = await prisma.complianceProfile.findUniqueOrThrow({ where: { country_region_productCategory: { country: 'GB', region: '*', productCategory: 'PERSONAL' } } });
  await prisma.complianceProfile.update({ where: { id: prof.id }, data: {
    status: 'ACTIVE', legalEntityId: entity.id, reviewedBy: by, approvedBy: by, approvedAt: new Date(), legalReviewRef: 'DEMO-NOT-LEGALLY-REVIEWED', minCustomerAge: 18,
    lendingPermission: { type: 'DEMO', authority: 'DEMO', reference: 'DEMO', validTo: '2099-12-31' }, identificationRules: { requireAuthoritativeSource: false, minValidityDays: 30, minNameSimilarity: 0.9, requireSelfie: true, requireProofOfAddress: true },
    creditReportAuthorization: { required: true }, dataRetention: { applicationDeclinedMonths: 12 }, rateFeeLimits: { reviewed: true, cap: null }, agreementTemplateKey: 'LOAN_AGREEMENT', disclosureTemplateKey: 'PRE_CONTRACTUAL_DISCLOSURE',
    complaintProcess: { ackDays: 3, resolveDays: 30 }, collectionsRules: { contactWindow: { startHour: 8, endHour: 20 }, maxContactsPerWeek: 3, thirdPartyContactAllowed: false }, automatedDecisioning: { allowed: true, humanReviewRight: true }, dsrResponseDays: 30, allowedDisbursementRails: ['FASTER_PAYMENTS'] } });

  for (const [type, content] of Object.entries(TEMPLATES)) {
    const exists = await prisma.documentTemplate.findFirst({ where: { key: type, country: 'GB', language: 'en' } });
    if (!exists) await prisma.documentTemplate.create({ data: { key: type, type, country: 'GB', language: 'en', version: 1, status: 'APPROVED', content, requiredVariables: [], legalReviewRef: 'DEMO-NOT-LEGALLY-REVIEWED', approvedBy: by, approvedAt: new Date(), createdBy: by } });
  }
  await prisma.privacyNotice.upsert({ where: { country_language_version: { country: 'GB', language: 'en', version: 1 } }, update: {}, create: { country: 'GB', language: 'en', version: 1, title: 'Privacy notice (DEMO)', content: 'DEMO TEXT — replace with counsel-approved notice.', status: 'APPROVED', effectiveFrom: new Date() } });

  const cfg: ProductConfig = {
    code: 'DEMO_PERSONAL_36', productType: 'PERSONAL_MEDIUM_TERM', name: 'Demo Personal Loan', category: 'PERSONAL', description: 'DEMO product for development', countries: ['GB'], currency: 'GBP', minAmountMinor: 100_000, maxAmountMinor: 2_500_000, minTermPeriods: 6, maxTermPeriods: 60,
    allowedFrequencies: ['MONTHLY'], repaymentStructure: 'INSTALLMENT', interestMethod: 'ANNUITY', rateType: 'FIXED', dayCount: 'ACT_365', baseRatePct: 11.9, balloonAllowed: false, secured: false,
    fees: [{ code: 'ARR', name: 'Arrangement fee', kind: 'PERCENT_OF_PRINCIPAL', pct: 1, timing: 'UPFRONT_DEDUCTED', taxable: false }],
    earlyRepayment: { allowed: true, feeType: 'NONE' }, lateFee: { type: 'FIXED', fixedMinor: 1000, capMinor: 1000, graceDays: 3 }, allocationOrder: ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'],
    affordabilityPolicy: { maxDtiPct: 45, minDisposableAfterLoanMinor: 20_000, stressScenarios: [{ name: 'Income -15%', incomeShockPct: -15 }] },
    approvalAuthority: 'UNDERWRITER', automatedDecisioningAllowed: true, delinquencyPolicy: { dueSoonDays: 5, pastDueFromDays: 1, delinquentFromDays: 30, defaultFromDays: 90, legalReviewFromDays: 120, chargeOffFromDays: 180 },
    hardshipPolicy: { enabled: true, options: ['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION'], maxHolidayMonths: 3 },
    requiredDocuments: [{ kind: 'PAYSLIP', reason: 'To confirm your income', optional: false, when: { fact: 'employment.status', op: 'eq', value: 'EMPLOYED' } }, { kind: 'BANK_STATEMENT', reason: 'To confirm income and commitments', optional: false }, { kind: 'TAX_RETURN', reason: 'To confirm self-employed income', optional: false, when: { fact: 'employment.selfEmployed', op: 'eq', value: true } }],
    offerValidityDays: 14, coolingOffDays: 14,
  } as ProductConfig;
  let product = await prisma.loanProduct.findUnique({ where: { code: cfg.code } });
  if (!product) {
    product = await prisma.loanProduct.create({ data: { code: cfg.code, productType: cfg.productType, name: cfg.name, category: 'PERSONAL', currency: 'GBP', status: 'ACTIVE', minAmountMinor: BigInt(cfg.minAmountMinor), maxAmountMinor: BigInt(cfg.maxAmountMinor), minTermPeriods: cfg.minTermPeriods, maxTermPeriods: cfg.maxTermPeriods, createdBy: by, countries: { create: [{ country: 'GB', region: '*', enabled: true }] } } });
    const v = await prisma.productVersion.create({ data: { productId: product.id, version: 1, config: cfg as any, status: 'ACTIVE', legalReviewRef: 'DEMO-NOT-LEGALLY-REVIEWED', complianceApprovedBy: by, complianceApprovedAt: new Date(), activatedBy: by, activatedAt: new Date(), createdBy: by } });
    await prisma.loanProduct.update({ where: { id: product.id }, data: { activeVersionId: v.id } });
  }

  const card = { id: 'demo-scorecard', version: '1.0', basePoints: 300, minScore: 300, maxScore: 850, adverseReasonCount: 4,
    bands: [{ minScore: 700, band: 'A', indicativePdPct: 1.5 }, { minScore: 620, band: 'B', indicativePdPct: 4 }, { minScore: 540, band: 'C', indicativePdPct: 9 }, { minScore: 0, band: 'D', indicativePdPct: 20 }],
    characteristics: [
      { key: 'bureau_score', label: 'Bureau score', missing: { points: 40, reasonCode: 'CREDIT_HISTORY', reasonText: 'Limited credit history' }, bins: [{ min: 700, points: 200, reasonCode: 'OK', reasonText: '' }, { min: 600, max: 700, points: 140, reasonCode: 'CREDIT_HISTORY', reasonText: 'Credit bureau score below preferred level' }, { max: 600, points: 60, reasonCode: 'CREDIT_HISTORY', reasonText: 'Credit bureau score is low' }] },
      { key: 'delinquencies_24m', label: 'Recent delinquencies', missing: { points: 40, reasonCode: 'CREDIT_HISTORY', reasonText: 'No history available' }, bins: [{ equals: 0, points: 120, reasonCode: 'OK', reasonText: '' }, { min: 1, max: 2, points: 50, reasonCode: 'CREDIT_HISTORY', reasonText: 'Recent late payments on credit file' }, { min: 2, points: 0, reasonCode: 'CREDIT_HISTORY', reasonText: 'Multiple recent late payments on credit file' }] },
      { key: 'utilisation_pct', label: 'Credit utilisation', missing: { points: 20, reasonCode: 'EXISTING_DEBT_LEVEL', reasonText: 'Utilisation unavailable' }, bins: [{ max: 30, points: 80, reasonCode: 'OK', reasonText: '' }, { min: 30, max: 70, points: 40, reasonCode: 'EXISTING_DEBT_LEVEL', reasonText: 'Proportion of available credit in use is high' }, { min: 70, points: 0, reasonCode: 'EXISTING_DEBT_LEVEL', reasonText: 'Most available credit is already in use' }] },
    ] };
  const have = await prisma.riskModel.findFirst({ where: { kind: 'CREDIT', name: 'demo-scorecard' } });
  if (!have) await prisma.riskModel.create({ data: { kind: 'CREDIT', name: 'demo-scorecard', version: '1.0', status: 'APPROVED', config: { ...card, baselineProportions: [0.1, 0.3, 0.4, 0.2], monitoringBins: [540, 620, 700] } as any, scope: { countries: ['GB'], categories: ['PERSONAL'] }, owner: 'DEMO', approvedBy: by, approvedAt: new Date(), createdBy: by } });
  if (!(await prisma.riskModel.findFirst({ where: { kind: 'FRAUD', name: 'demo-fraud-rules' } }))) await prisma.riskModel.create({ data: { kind: 'FRAUD', name: 'demo-fraud-rules', version: '1.0', status: 'APPROVED', config: { rules: DEFAULT_FRAUD_RULES } as any, owner: 'DEMO', approvedBy: by, approvedAt: new Date(), createdBy: by } });

  for (const [role, max] of [['AUTOMATED', 500_000], ['UNDERWRITER', 1_500_000], ['SENIOR_UNDERWRITER', 10_000_000]] as const) {
    if (!(await prisma.delegationRule.findFirst({ where: { role, currency: 'GBP', productCategory: 'PERSONAL' } }))) await prisma.delegationRule.create({ data: { role, currency: 'GBP', productCategory: 'PERSONAL', maxAmountMinor: BigInt(max), policyRef: 'DEMO — replace with approved credit policy', approvedBy: by } });
  }
  if (!(await prisma.fundingSource.findFirst({ where: { name: 'Demo capital' } }))) await prisma.fundingSource.create({ data: { name: 'Demo capital', type: 'COMPANY_CAPITAL', currency: 'GBP', limitMinor: 500_000_000n, countries: ['GB'], legalEntityId: entity.id } });
  await prisma.exchangeRate.upsert({ where: { base_quote_asOf: { base: 'GBP', quote: 'USD', asOf: new Date(new Date().toISOString().slice(0, 10)) } }, update: {}, create: { base: 'GBP', quote: 'USD', rate: 1.27, asOf: new Date(new Date().toISOString().slice(0, 10)), source: 'DEMO' } });
  console.log('Demo data ready: market GB/PERSONAL ACTIVE, product DEMO_PERSONAL_36, scorecard, fraud rules, delegation rules, funding source, templates (NOT LEGAL TEXT).');
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());