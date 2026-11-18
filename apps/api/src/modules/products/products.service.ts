import { Injectable } from '@nestjs/common';
import { COUNTRY_BY_CODE, PRODUCT_TYPE_BY_CODE, ProductConfig, ProductConfigSchema } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { DomainError, forbidden, notFound, num, today } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';
import { priceLoan, validateProductConfig } from './pricing';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly compliance: ComplianceService) {}

  async create(auth: AuthContext, meta: RequestMeta, cfg: ProductConfig) {
    if (!PRODUCT_TYPE_BY_CODE[cfg.productType]) throw new DomainError('UNKNOWN_PRODUCT_TYPE', 'Unknown product type', 422);
    const problems = validateProductConfig(cfg).filter((p) => !p.startsWith('NOTICE'));
    if (problems.length) throw new DomainError('INVALID_PRODUCT', 'Product configuration is inconsistent', 422, { problems });
    for (const c of cfg.countries) if (!COUNTRY_BY_CODE[c]) throw new DomainError('UNKNOWN_COUNTRY', `Unknown country ${c}`, 422);
    const p = await this.prisma.loanProduct.create({
      data: { code: cfg.code, productType: cfg.productType, name: cfg.name, category: cfg.category, currency: cfg.currency, minAmountMinor: BigInt(cfg.minAmountMinor), maxAmountMinor: BigInt(cfg.maxAmountMinor), minTermPeriods: cfg.minTermPeriods, maxTermPeriods: cfg.maxTermPeriods, secured: cfg.secured, createdBy: auth.user.id,
        versions: { create: { version: 1, config: cfg as any, createdBy: auth.user.id } }, countries: { create: cfg.countries.map((c) => ({ country: c, region: '*', enabled: false })) } },
      include: { versions: true },
    });
    await this.audit.record({ event: 'PRODUCT_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: p.id, action: 'CREATE', details: { code: cfg.code } });
    return p;
  }

  async newVersion(auth: AuthContext, meta: RequestMeta, productId: string, cfg: ProductConfig) {
    const p = await this.prisma.loanProduct.findUnique({ where: { id: productId } });
    if (!p) throw notFound('Product');
    const problems = validateProductConfig(cfg).filter((x) => !x.startsWith('NOTICE'));
    if (problems.length) throw new DomainError('INVALID_PRODUCT', 'Product configuration is inconsistent', 422, { problems });
    const v = await this.prisma.productVersion.create({ data: { productId, version: p.currentVersion + 1, config: cfg as any, createdBy: auth.user.id } });
    await this.prisma.loanProduct.update({ where: { id: productId }, data: { currentVersion: v.version } });
    await this.audit.record({ event: 'PRODUCT_VERSION_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: productId, action: 'CREATE', details: { version: v.version } });
    return v;
  }

  async submit(auth: AuthContext, meta: RequestMeta, versionId: string) {
    const v = await this.prisma.productVersion.findUnique({ where: { id: versionId } });
    if (!v || v.status !== 'DRAFT') throw new DomainError('INVALID_STATE', 'Only draft versions can be submitted', 409);
    await this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'PENDING_COMPLIANCE' } });
    await this.audit.record({ event: 'PRODUCT_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'product_version', resourceId: versionId, action: 'UPDATE' });
  }

  async approve(auth: AuthContext, meta: RequestMeta, versionId: string, legalReviewRef: string) {
    const v = await this.prisma.productVersion.findUnique({ where: { id: versionId } });
    if (!v || v.status !== 'PENDING_COMPLIANCE') throw new DomainError('INVALID_STATE', 'Version is not pending compliance review', 409);
    if (v.createdBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN')) throw forbidden('The author cannot approve their own product version', 'FOUR_EYES');
    if (!legalReviewRef) throw new DomainError('LEGAL_REVIEW_REQUIRED', 'A legal review reference is required', 422);
    await this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'APPROVED', legalReviewRef, complianceApprovedBy: auth.user.id, complianceApprovedAt: new Date() } });
    await this.audit.record({ event: 'PRODUCT_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'product_version', resourceId: versionId, action: 'DECIDE', details: { legalReviewRef } });
  }

  /** Activation requires an approved version AND an active compliance profile for the category in each country it will be sold. */
  async activate(auth: AuthContext, meta: RequestMeta, versionId: string) {
    const v = await this.prisma.productVersion.findUnique({ where: { id: versionId }, include: { product: true } });
    if (!v || v.status !== 'APPROVED') throw new DomainError('INVALID_STATE', 'Only approved versions can be activated', 409);
    if (v.complianceApprovedBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN')) throw forbidden('Activation needs a different person from the approver', 'FOUR_EYES');
    const cfg = v.config as unknown as ProductConfig;
    const enabled: string[] = [];
    const missing: string[] = [];
    for (const c of cfg.countries) {
      const regions = cfg.regions?.[c];
      const targets = regions?.length ? regions : ['*'];
      for (const r of targets) {
        const profile = await this.compliance.activeProfile(c, r === '*' ? null : r, cfg.category);
        if (profile) { enabled.push(`${c}:${r}`); await this.prisma.productCountry.upsert({ where: { productId_country_region: { productId: v.productId, country: c, region: r } }, update: { enabled: true }, create: { productId: v.productId, country: c, region: r, enabled: true } }); }
        else missing.push(`${c}:${r}`);
      }
    }
    if (!enabled.length) throw new DomainError('NO_ACTIVE_MARKET', 'No selected market has an active compliance profile for this category', 422, { missing });
    await this.prisma.$transaction([
      this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'ACTIVE', activatedBy: auth.user.id, activatedAt: new Date() } }),
      this.prisma.productVersion.updateMany({ where: { productId: v.productId, status: 'ACTIVE', id: { not: versionId } }, data: { status: 'RETIRED' } }),
      this.prisma.loanProduct.update({ where: { id: v.productId }, data: { status: 'ACTIVE', activeVersionId: versionId } }),
    ]);
    await this.audit.record({ event: 'PRODUCT_ACTIVATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: v.productId, action: 'DECIDE', details: { version: v.version, enabled, missing } });
    return { enabled, missing };
  }

  async setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'SUSPENDED' | 'RETIRED', reason: string) {
    await this.prisma.loanProduct.update({ where: { id }, data: { status } });
    await this.audit.record({ event: `PRODUCT_${status}`, ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: id, action: 'UPDATE', reason });
  }

  list(q: { category?: string; status?: string }) {
    return this.prisma.loanProduct.findMany({ where: { ...(q.category ? { category: q.category as any } : {}), ...(q.status ? { status: q.status as any } : {}) }, orderBy: { name: 'asc' }, include: { versions: { select: { id: true, version: true, status: true, legalReviewRef: true }, orderBy: { version: 'desc' } }, countries: true } });
  }
  async detail(id: string) {
    const p = await this.prisma.loanProduct.findUnique({ where: { id }, include: { versions: { orderBy: { version: 'desc' } }, countries: true, pricingPolicies: { orderBy: { version: 'desc' } } } });
    if (!p) throw notFound('Product');
    return p;
  }

  /** Products a customer can actually be offered in this market right now. */
  async availableFor(country: string, region: string | null, category?: string) {
    // Availability = an ACTIVE product version that lists this country (and state, if it limits states) + an ACTIVE compliance profile.
    // Derived from the live config, so it no longer depends on when the product was activated relative to the compliance profile.
    const products = await this.prisma.loanProduct.findMany({ where: { status: 'ACTIVE', ...(category ? { category: category as any } : {}) }, include: { versions: { where: { status: 'ACTIVE' }, take: 1 } } });
    const out: any[] = [];
    for (const p of products) {
      const v = p.versions[0];
      if (!v) continue;
      const cfg0 = v.config as unknown as ProductConfig;
      if (!cfg0.countries?.includes(country)) continue;
      const regs = cfg0.regions?.[country];
      if (regs?.length && (!region || !regs.includes(region))) continue;
      if (!(await this.compliance.activeProfile(country, region, p.category))) continue;
      const c = v.config as unknown as ProductConfig;
      out.push({ id: p.id, code: p.code, name: p.name, category: p.category, description: c.description, currency: p.currency, minAmountMinor: num(p.minAmountMinor), maxAmountMinor: num(p.maxAmountMinor), minTermPeriods: p.minTermPeriods, maxTermPeriods: p.maxTermPeriods, frequencies: c.allowedFrequencies, secured: p.secured, rateType: c.rateType, representativeRatePct: c.baseRatePct, interestOnlyPeriodsMax: c.interestOnlyPeriodsMax ?? 0, balloonAllowed: c.balloonAllowed, fees: c.fees.map((f) => ({ name: f.name, kind: f.kind, amountMinor: f.amountMinor, pct: f.pct, timing: f.timing })), earlyRepayment: c.earlyRepayment, requiredDocuments: c.requiredDocuments.map((d) => ({ kind: d.kind, reason: d.reason, optional: d.optional })), eligibilitySummary: (c as any).eligibilitySummary });
    }
    return out;
  }

  async activeConfig(productId: string): Promise<{ versionId: string; cfg: ProductConfig; product: { id: string; code: string; category: string; currency: string } }> {
    const p = await this.prisma.loanProduct.findUnique({ where: { id: productId } });
    if (!p || p.status !== 'ACTIVE' || !p.activeVersionId) throw new DomainError('PRODUCT_UNAVAILABLE', 'This product is not currently available', 422);
    const v = await this.prisma.productVersion.findUniqueOrThrow({ where: { id: p.activeVersionId } });
    return { versionId: v.id, cfg: ProductConfigSchema.parse(v.config), product: { id: p.id, code: p.code, category: p.category, currency: p.currency } };
  }
  async configByVersion(versionId: string): Promise<ProductConfig> {
    const v = await this.prisma.productVersion.findUniqueOrThrow({ where: { id: versionId } });
    return ProductConfigSchema.parse(v.config);
  }

  /** Rate for a risk band from an APPROVED pricing policy, else the product base rate. Never invents a rate. */
  async rateFor(productId: string, cfg: ProductConfig, band?: string, amountMinor?: number, termPeriods?: number): Promise<{ ratePct: number; source: string }> {
    const pol = await this.prisma.pricingPolicy.findFirst({ where: { productId, status: 'ACTIVE' }, orderBy: { version: 'desc' } });
    if (pol && band) {
      const tiers = pol.tiers as { riskBand: string; minTermPeriods?: number; maxAmountMinor?: number; annualRatePct: number }[];
      const t = tiers.find((x) => x.riskBand === band && (x.minTermPeriods === undefined || (termPeriods ?? 0) >= x.minTermPeriods) && (x.maxAmountMinor === undefined || (amountMinor ?? 0) <= x.maxAmountMinor));
      if (t) return { ratePct: t.annualRatePct, source: `pricing-policy-v${pol.version}:${band}` };
    }
    return { ratePct: cfg.baseRatePct + (cfg.rateSpreadPct ?? 0), source: 'product-base' };
  }

  async createPricingPolicy(auth: AuthContext, productId: string, tiers: unknown[]) {
    const last = await this.prisma.pricingPolicy.findFirst({ where: { productId }, orderBy: { version: 'desc' } });
    return this.prisma.pricingPolicy.create({ data: { productId, version: (last?.version ?? 0) + 1, tiers: tiers as any, createdBy: auth.user.id } });
  }
  async approvePricingPolicy(auth: AuthContext, id: string) {
    const pol = await this.prisma.pricingPolicy.findUnique({ where: { id } });
    if (!pol) throw notFound('Pricing policy');
    if (pol.createdBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN')) throw forbidden('A different person must approve pricing', 'FOUR_EYES');
    await this.prisma.pricingPolicy.updateMany({ where: { productId: pol.productId, status: 'ACTIVE' }, data: { status: 'RETIRED' } });
    await this.prisma.pricingPolicy.update({ where: { id }, data: { status: 'ACTIVE', approvedBy: auth.user.id, approvedAt: new Date(), effectiveFrom: new Date() } });
    await this.audit.record({ event: 'PRICING_POLICY_APPROVED', ...this.audit.fromAuth(auth), resource: 'product', resourceId: pol.productId, action: 'DECIDE', details: { version: pol.version } });
  }

  /** Public, non-binding illustration. Uses the exact pricing function used for real offers. */
  async illustrate(a: { productId: string; amountMinor: number; termPeriods: number; frequency: string; region?: string; interestOnlyPeriods?: number; firstDueDate?: string }, country: string) {
    const { cfg, product } = await this.activeConfig(a.productId);
    if (!cfg.countries.includes(country)) throw new DomainError('NOT_AVAILABLE', 'This product is not available in your country', 422);
    const profile = await this.compliance.activeProfile(country, a.region ?? null, product.category);
    if (!profile) throw new DomainError('NOT_AVAILABLE', 'This product is not currently available in your area', 422);
    if (a.amountMinor < cfg.minAmountMinor || a.amountMinor > cfg.maxAmountMinor) throw new DomainError('AMOUNT_OUT_OF_RANGE', 'Amount is outside the range for this product', 422);
    if (a.termPeriods < cfg.minTermPeriods || a.termPeriods > cfg.maxTermPeriods) throw new DomainError('TERM_OUT_OF_RANGE', 'Term is outside the range for this product', 422);
    if (!cfg.allowedFrequencies.includes(a.frequency as any)) throw new DomainError('FREQUENCY_NOT_ALLOWED', 'Repayment frequency not available for this product', 422);
    const { ratePct, source } = await this.rateFor(a.productId, cfg);
    const c = COUNTRY_BY_CODE[country];
    const { quote, fees } = priceLoan({ cfg, principalMinor: a.amountMinor, termPeriods: a.termPeriods, frequency: a.frequency as any, annualRatePct: ratePct, startDate: today(), firstDueDate: a.firstDueDate, interestOnlyPeriods: Math.min(a.interestOnlyPeriods ?? 0, cfg.interestOnlyPeriodsMax ?? 0), aprConvention: (profile.aprConvention as any) ?? c.aprConvention, dayCount: (profile.dayCount as any) ?? c.defaultDayCount });
    return {
      illustrative: true, disclaimer: 'This is an illustration, not an offer or commitment to lend. The rate and terms you are offered depend on our assessment of your application.',
      currency: cfg.currency, principalMinor: a.amountMinor, annualRatePct: ratePct, rateSource: source, rateType: cfg.rateType, aprName: c.aprName, aprPct: quote.aprDisplay,
      regularInstallmentMinor: quote.schedule.regularInstallmentMinor, totalInterestMinor: quote.totalInterestMinor, totalCostOfBorrowingMinor: quote.totalCostOfBorrowingMinor, totalRepayableMinor: quote.totalRepayableMinor,
      upfrontCharges: fees.lines, installments: quote.schedule.installments.length, maturityDate: quote.schedule.maturityDate,
      schedulePreview: quote.schedule.installments.slice(0, 12).map((i) => ({ n: i.number, dueDate: i.dueDate, principalMinor: i.principalMinor, interestMinor: i.interestMinor, feeMinor: i.feeMinor, totalMinor: i.totalMinor, balanceMinor: i.closingPrincipalMinor })),
    };
  }
}