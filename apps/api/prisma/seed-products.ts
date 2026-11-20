/**
 * Generates the loan products for every country in the platform: one product per loan category (Personal, Business, Mortgage,
 * Asset-backed, Education, High-value) per country, plus state-specific variants where STATE_VARIANTS lists them.
 *
 *   cd apps/api
 *   npx ts-node --transpile-only prisma/seed-products.ts --dry-run                    # preview only, writes nothing
 *   npx ts-node --transpile-only prisma/seed-products.ts --countries=US,GB,CA,DE      # create as DRAFT (needs approval + activation per product)
 *   npx ts-node --transpile-only prisma/seed-products.ts --activate                   # create AND activate everything (recommended)
 *   (combine freely: --countries=US,GB --activate)
 *
 * IMPORTANT
 *  - Amounts, terms, rates and fees below are PLACEHOLDER business defaults chosen by us, not market data and not legal advice.
 *    Review them (use --dry-run), change the tables, and re-run. Existing product codes are skipped, so edit products in Admin → Products
 *    afterwards (new version) or delete the rows and re-run.
 *  - Activating a product does NOT open a market. Customers only see a loan where the compliance profile for that country/state/category
 *    is ACTIVE as well.
 *  - Safe to re-run: products whose code already exists are skipped.
 */
import { PrismaClient } from '@prisma/client';
import { COUNTRIES, ProductConfig, ProductConfigSchema } from '@lending/shared';
import { validateProductConfig } from '../src/modules/products/pricing';

const prisma = new PrismaClient();
const arg = (n: string) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const DRY = !!arg('dry-run'); const ACTIVATE = !!arg('activate');
const ONLY = (arg('countries')?.split('=')[1] ?? '').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);

/** States/provinces that get their OWN product (their own terms). The country-wide product then covers every other state. */
const STATE_VARIANTS: Record<string, { code: string; name: string }[]> = {
  US: [{ code: 'CA', name: 'California' }],
  // CA: [{ code: 'QC', name: 'Quebec' }],   // add more here, e.g. Canadian provinces, then re-run
};

/** Rough exchange factors vs USD, only used to scale the placeholder amounts into each local currency. */
const FX: Record<string, number> = { USD: 1, CAD: 1.38, GBP: 0.79, EUR: 0.92, SEK: 10.5, DKK: 6.9, NOK: 10.8, AUD: 1.5, NZD: 1.65, CHF: 0.88, SGD: 1.35, JPY: 150 };
const ZERO_DECIMAL = new Set(['JPY']);
/** [personal-loan base rate %, mortgage base rate %] — placeholders. Other categories are derived from the personal rate. */
const RATES: Record<string, [number, number]> = {
  US: [12.9, 6.5], CA: [11.9, 5.5], GB: [11.9, 5.0], IE: [9.9, 4.5], DE: [8.9, 3.9], FR: [8.5, 3.7], NL: [8.9, 3.8], BE: [8.9, 3.8], LU: [8.5, 3.7], AT: [8.9, 3.9],
  FI: [8.5, 3.8], ES: [9.5, 3.8], IT: [9.9, 3.9], PT: [9.5, 3.9], SE: [9.9, 4.2], DK: [9.5, 4.0], NO: [10.5, 5.0], CH: [7.9, 2.5], AU: [11.5, 6.0], NZ: [12.0, 6.2], SG: [8.5, 3.5], JP: [7.5, 1.8],
};
/** Countries with a statutory 14-day withdrawal right on consumer credit (placeholder — counsel confirms). */
const COOLING_OFF_14 = new Set(['GB', 'IE', 'DE', 'FR', 'NL', 'BE', 'LU', 'AT', 'FI', 'ES', 'IT', 'PT', 'SE', 'DK']);

const nice = (v: number) => { const e = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / e) * e; };
const minorOf = (cur: string, major: number) => Math.round(nice(major * (FX[cur] ?? 1)) * (ZERO_DECIMAL.has(cur) ? 1 : 100));
const salaried = { fact: 'employment.status', op: 'eq', value: 'EMPLOYED' } as const;
const selfEmp = { fact: 'employment.selfEmployed', op: 'eq', value: true } as const;

interface Tpl {
  category: ProductConfig['category']; productType: string; name: string; description: string; consumer: boolean;
  minUsd: number; maxUsd: number; minTerm: number; maxTerm: number; rate: (p: number, m: number) => number; feePct: number;
  secured?: { types: string[]; ltv: number }; structure?: ProductConfig['repaymentStructure']; ioMax?: number;
  authority: ProductConfig['approvalAuthority']; dti?: number; docs: ProductConfig['requiredDocuments']; hardship: boolean;
}
const doc = (kind: any, reason: string, when?: any) => ({ kind, reason, optional: false, ...(when ? { when } : {}) });
const TEMPLATES: Tpl[] = [
  { category: 'PERSONAL', productType: 'PERSONAL_MEDIUM_TERM', name: 'Personal Loan', description: 'A fixed-rate personal loan with predictable monthly repayments.', consumer: true, minUsd: 10, maxUsd: 25000, minTerm: 1, maxTerm: 60, rate: (p) => p, feePct: 1, authority: 'UNDERWRITER', dti: 45, hardship: true,
    docs: [doc('BANK_STATEMENT', 'To confirm income and commitments'), doc('PAYSLIP', 'To confirm your income', salaried), doc('TAX_RETURN', 'To confirm self-employed income', selfEmp)] },
  { category: 'BUSINESS', productType: 'BUSINESS_SMALL', name: 'Small Business Loan', description: 'Term financing for established small businesses.', consumer: false, minUsd: 5000, maxUsd: 250000, minTerm: 6, maxTerm: 84, rate: (p) => p - 1, feePct: 1.5, authority: 'BUSINESS_CREDIT', hardship: false,
    docs: [doc('COMPANY_REGISTRATION', 'To verify your business'), doc('BUSINESS_FINANCIALS', 'To assess repayment capacity'), doc('BANK_STATEMENT', 'To review business cash flow'), doc('BENEFICIAL_OWNERSHIP_DECLARATION', 'Required to identify the owners of the business')] },
  { category: 'MORTGAGE', productType: 'MORTGAGE_RESIDENTIAL', name: 'Residential Mortgage', description: 'Finance the purchase of your home, secured on the property.', consumer: true, minUsd: 50000, maxUsd: 1000000, minTerm: 120, maxTerm: 360, rate: (_p, m) => m, feePct: 0.5, secured: { types: ['RESIDENTIAL_PROPERTY'], ltv: 80 }, authority: 'MORTGAGE_UNDERWRITING', dti: 43, hardship: true,
    docs: [doc('VALUATION_REPORT', 'To confirm the value of the property'), doc('INSURANCE_CERTIFICATE', 'Property insurance is required'), doc('BANK_STATEMENT', 'To confirm income and commitments'), doc('PAYSLIP', 'To confirm your income', salaried), doc('TAX_RETURN', 'To confirm self-employed income', selfEmp)] },
  { category: 'ASSET_BACKED', productType: 'ASSET_VEHICLE', name: 'Vehicle Finance', description: 'Finance a car or other vehicle, secured on the vehicle.', consumer: true, minUsd: 3000, maxUsd: 100000, minTerm: 12, maxTerm: 84, rate: (p) => Math.max(p - 3.4, 3.5), feePct: 1, secured: { types: ['VEHICLE'], ltv: 90 }, authority: 'UNDERWRITER', dti: 45, hardship: true,
    docs: [doc('PURCHASE_QUOTE', 'To confirm the vehicle and price'), doc('INSURANCE_CERTIFICATE', 'Comprehensive insurance is required'), doc('BANK_STATEMENT', 'To confirm income and commitments'), doc('PAYSLIP', 'To confirm your income', salaried)] },
  { category: 'EDUCATION', productType: 'EDU_TUITION', name: 'Education Loan', description: 'Finance tuition and course fees.', consumer: true, minUsd: 1000, maxUsd: 50000, minTerm: 12, maxTerm: 120, rate: (p) => Math.max(p - 4.4, 3.5), feePct: 0.5, authority: 'UNDERWRITER', dti: 45, hardship: true,
    docs: [doc('ENROLMENT_LETTER', 'To confirm your place on the course'), doc('PURCHASE_QUOTE', 'To confirm the course fees'), doc('BANK_STATEMENT', 'To confirm income and commitments')] },
  { category: 'INSTITUTIONAL', productType: 'HV_HNW_PERSONAL', name: 'High-Value Financing', description: 'Larger facilities with an optional interest-only period, assessed individually.', consumer: false, minUsd: 100000, maxUsd: 5000000, minTerm: 12, maxTerm: 120, rate: (p) => p - 2.9, feePct: 1, structure: 'INTEREST_ONLY_THEN_AMORTIZING', ioMax: 24, authority: 'SENIOR_UNDERWRITER', dti: 50, hardship: false,
    docs: [doc('BANK_STATEMENT', 'To confirm liquidity and commitments'), doc('INVESTMENT_STATEMENT', 'To confirm assets and net worth'), doc('TAX_RETURN', 'To confirm income')] },
];

function build(cc: string, cur: string, dayCount: ProductConfig['dayCount'], t: Tpl, state?: { code: string; name: string }, regions?: string[]): ProductConfig {
  const [pRate, mRate] = RATES[cc] ?? [11.9, 5.0];
  const fx = FX[cur] ?? 1;
  const minUsd = state && t.category === 'PERSONAL' ? Math.max(t.minUsd, 2500) : t.minUsd; // California small-loan tiers: keep personal loans at/above $2,500 (counsel to confirm)
  const rate = Math.round(t.rate(pRate, mRate) * 10) / 10;
  const coolOff = t.consumer && t.category !== 'MORTGAGE' && COOLING_OFF_14.has(cc) ? 14 : undefined;
  return {
    code: `${cc}${state ? `_${state.code}` : ''}_${t.category}`, productType: t.productType, name: state ? `${t.name} (${state.name})` : t.name, category: t.category, description: t.description,
    countries: [cc], ...(regions?.length ? { regions: { [cc]: regions } } : {}), currency: cur,
    minAmountMinor: minorOf(cur, minUsd), maxAmountMinor: minorOf(cur, t.maxUsd), minTermPeriods: t.minTerm, maxTermPeriods: t.maxTerm,
    allowedFrequencies: ['MONTHLY'], repaymentStructure: t.structure ?? 'INSTALLMENT', interestMethod: 'ANNUITY', rateType: 'FIXED', dayCount, baseRatePct: rate, balloonAllowed: false,
    ...(t.ioMax ? { interestOnlyPeriodsMax: t.ioMax } : {}), secured: !!t.secured, ...(t.secured ? { collateralTypes: t.secured.types, maxLtvPct: t.secured.ltv } : {}),
    fees: [{ code: 'ARR', name: 'Arrangement fee', kind: 'PERCENT_OF_PRINCIPAL', pct: t.feePct, timing: 'UPFRONT_DEDUCTED', taxable: false }],
    earlyRepayment: { allowed: true, feeType: 'NONE' }, lateFee: t.category === 'PERSONAL' ? { type: 'PCT_OF_OVERDUE', pct: 5, capMinor: minorOf(cur, 10), graceDays: 5 } : { type: 'FIXED', fixedMinor: minorOf(cur, 10), capMinor: minorOf(cur, 10), graceDays: 5 },
    allocationOrder: ['PENALTY', 'FEE', 'TAX', 'INTEREST', 'PRINCIPAL'],
    affordabilityPolicy: { ...(t.dti ? { maxDtiPct: t.dti } : {}), ...(t.consumer ? { minDisposableAfterLoanMinor: minorOf(cur, 250) } : {}), stressScenarios: [t.category === 'MORTGAGE' ? { name: 'Rate +3 points', rateShockPctPoints: 3 } : { name: 'Income -15%', incomeShockPct: -15 }] },
    approvalAuthority: t.authority, automatedDecisioningAllowed: false,
    delinquencyPolicy: { dueSoonDays: 5, pastDueFromDays: 1, delinquentFromDays: 30, defaultFromDays: 90, legalReviewFromDays: 120, chargeOffFromDays: 180 },
    hardshipPolicy: t.hardship ? { enabled: true, options: ['PAYMENT_HOLIDAY', 'REDUCED_PAYMENTS', 'TERM_EXTENSION'], maxHolidayMonths: 3 } : { enabled: false, options: [] },
    requiredDocuments: t.docs, offerValidityDays: 14, ...(coolOff ? { coolingOffDays: coolOff } : {}),
  } as ProductConfig;
}

function all(): ProductConfig[] {
  const out: ProductConfig[] = [];
  for (const c of COUNTRIES) {
    if (ONLY.length && !ONLY.includes(c.code)) continue;
    const variants = STATE_VARIANTS[c.code] ?? [];
    const others = variants.length ? c.regions.map((r) => r.code).filter((r) => !variants.some((v) => v.code === r)) : undefined;
    for (const t of TEMPLATES) {
      out.push(build(c.code, c.currency, c.defaultDayCount, t, undefined, others));
      for (const v of variants) out.push(build(c.code, c.currency, c.defaultDayCount, t, v, [v.code]));
    }
  }
  return out;
}

async function main() {
  const cfgs = all();
  for (const cfg of cfgs) { ProductConfigSchema.parse(cfg); const bad = validateProductConfig(cfg).filter((x) => !x.startsWith('NOTICE')); if (bad.length) throw new Error(`${cfg.code}: ${bad.join('; ')}`); }
  const fmt = (m: number, cur: string) => (m / (ZERO_DECIMAL.has(cur) ? 1 : 100)).toLocaleString('en', { maximumFractionDigits: 0 });
  console.log(`${cfgs.length} products ${DRY ? '(dry run)' : ACTIVATE ? '(will be created ACTIVE)' : '(will be created as DRAFT)'}`);
  console.table(cfgs.map((c) => ({ code: c.code, name: c.name, currency: c.currency, min: fmt(c.minAmountMinor, c.currency), max: fmt(c.maxAmountMinor, c.currency), termMonths: `${c.minTermPeriods}-${c.maxTermPeriods}`, ratePct: c.baseRatePct, states: c.regions?.[c.countries[0]]?.length ?? 'all' })));
  if (DRY) return;
  const admin = await prisma.user.findFirst({ where: { type: 'STAFF', staffProfile: { roles: { some: { role: 'SUPER_ADMIN', revokedAt: null } } } } }) ?? (await prisma.user.findFirst({ where: { type: 'STAFF' } }));
  if (!admin) throw new Error('No staff user found. Run the main seed first so the bootstrap super admin exists.');
  let made = 0, skipped = 0;
  for (const cfg of cfgs) {
    if (await prisma.loanProduct.findUnique({ where: { code: cfg.code } })) { skipped++; continue; }
    const cc = cfg.countries[0]; const regs = cfg.regions?.[cc]?.length ? cfg.regions[cc] : ['*'];
    const p = await prisma.loanProduct.create({ data: { code: cfg.code, productType: cfg.productType, name: cfg.name, category: cfg.category, currency: cfg.currency, status: ACTIVATE ? 'ACTIVE' : 'DRAFT', minAmountMinor: BigInt(cfg.minAmountMinor), maxAmountMinor: BigInt(cfg.maxAmountMinor), minTermPeriods: cfg.minTermPeriods, maxTermPeriods: cfg.maxTermPeriods, secured: cfg.secured, createdBy: admin.id,
      countries: { create: regs.map((r) => ({ country: cc, region: r, enabled: ACTIVATE })) } } });
    const v = await prisma.productVersion.create({ data: { productId: p.id, version: 1, config: cfg as any, createdBy: admin.id, ...(ACTIVATE ? { status: 'ACTIVE', legalReviewRef: 'PLACEHOLDER-TERMS-REVIEW-PENDING', complianceApprovedBy: admin.id, complianceApprovedAt: new Date(), activatedBy: admin.id, activatedAt: new Date() } : {}) } });
    if (ACTIVATE) await prisma.loanProduct.update({ where: { id: p.id }, data: { activeVersionId: v.id } });
    made++;
  }
  console.log(`Created ${made}, skipped ${skipped} existing.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());