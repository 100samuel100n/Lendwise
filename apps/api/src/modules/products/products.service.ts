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

  /** Products are sold country-wide. State/province restrictions are not supported, so any `regions` in a config are dropped. */
  private countryWide(cfg: ProductConfig): ProductConfig { const { regions: _r, ...rest } = cfg as any; return rest as ProductConfig; }

  async create(auth: AuthContext, meta: RequestMeta, input: ProductConfig) {
    const cfg = this.countryWide(input);
    if (await this.prisma.loanProduct.findUnique({ where: { code: cfg.code } })) throw new DomainError('CODE_TAKEN', `A product with code ${cfg.code} already exists. Choose a different code.`, 409);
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

  async newVersion(auth: AuthContext, meta: RequestMeta, productId: string, input: ProductConfig) {
    const p = await this.prisma.loanProduct.findUnique({ where: { id: productId } });
    if (!p) throw notFound('Product');
    // Personal-loan codes can be renamed (e.g. one code per country). Other categories keep their code. A missing/placeholder code keeps the current one.
    const wanted = String(input.code ?? '').toUpperCase();
    const code = p.category === 'PERSONAL' && /^[A-Z0-9_]{3,60}$/.test(wanted) && wanted !== 'KEEP_EXISTING_CODE' ? wanted : p.code;
    if (code !== p.code && (await this.prisma.loanProduct.findUnique({ where: { code } }))) throw new DomainError('CODE_TAKEN', `A product with code ${code} already exists`, 409);
    const cfg = this.countryWide({ ...input, code });
    for (const c of cfg.countries) if (!COUNTRY_BY_CODE[c]) throw new DomainError('UNKNOWN_COUNTRY', `Unknown country ${c}`, 422);
    const problems = validateProductConfig(cfg).filter((x) => !x.startsWith('NOTICE'));
    if (problems.length) throw new DomainError('INVALID_PRODUCT', 'Product configuration is inconsistent', 422, { problems });
    const v = await this.prisma.productVersion.create({ data: { productId, version: p.currentVersion + 1, config: cfg as any, createdBy: auth.user.id } });
    await this.prisma.loanProduct.update({ where: { id: productId }, data: { currentVersion: v.version, ...(code !== p.code ? { code } : {}) } });
    if (code !== p.code) await this.audit.record({ event: 'PRODUCT_CODE_CHANGED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: productId, action: 'UPDATE', details: { from: p.code, to: code } });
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
      const profile = await this.compliance.anyActiveProfile(c, cfg.category);
      if (profile) { enabled.push(`${c}:*`); await this.prisma.productCountry.upsert({ where: { productId_country_region: { productId: v.productId, country: c, region: '*' } }, update: { enabled: true }, create: { productId: v.productId, country: c, region: '*', enabled: true } }); }
      else missing.push(`${c}:*`);
    }
    if (!enabled.length) throw new DomainError('NO_ACTIVE_MARKET', 'No selected market has an active compliance profile for this category', 422, { missing });
    await this.prisma.$transaction([
      this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'ACTIVE', activatedBy: auth.user.id, activatedAt: new Date() } }),
      this.prisma.productVersion.updateMany({ where: { productId: v.productId, status: 'ACTIVE', id: { not: versionId } }, data: { status: 'RETIRED' } }),
      // keep the product row (used by lists/reports) in step with the version that is now live — editing terms creates a NEW version, so the row would otherwise keep the first version's amounts
      this.prisma.loanProduct.update({ where: { id: v.productId }, data: { status: 'ACTIVE', activeVersionId: versionId, name: cfg.name, minAmountMinor: BigInt(cfg.minAmountMinor), maxAmountMinor: BigInt(cfg.maxAmountMinor), minTermPeriods: cfg.minTermPeriods, maxTermPeriods: cfg.maxTermPeriods, secured: cfg.secured } }),
    ]);
    await this.audit.record({ event: 'PRODUCT_ACTIVATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: v.productId, action: 'DECIDE', details: { version: v.version, enabled, missing } });
    return { enabled, missing };
  }

  async setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'SUSPENDED' | 'RETIRED' | 'ACTIVE', reason: string) {
    const cur = await this.prisma.loanProduct.findUnique({ where: { id } });
    if (!cur) throw notFound('Product');
    if (status === 'ACTIVE' && !cur.activeVersionId) throw new DomainError('NO_ACTIVE_VERSION', 'This product has no live version to resume. Publish a version instead.', 409);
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

  /**
   * Products a customer can actually be offered in this market right now.
   * Availability = an ACTIVE product version that lists this country (and state, if it limits states) + an ACTIVE compliance profile.
   * Amounts, terms and rates are read from the LIVE VERSION's config (never the product row), so an edited minimum (e.g. $10) shows up as soon as that version is active.
   * With no state/province chosen yet, a product still shows when ANY part of the country is open for it; `regionsLimitedTo` tells the UI where it applies.
   */
  async availableFor(country: string, _region: string | null, category?: string) {
    const products = await this.prisma.loanProduct.findMany({ where: { status: 'ACTIVE', ...(category ? { category: category as any } : {}) }, include: { versions: { where: { status: 'ACTIVE' }, take: 1 } } });
    const out: any[] = [];
    for (const p of products) {
      const v = p.versions[0];
      if (!v) continue;
      const c = v.config as unknown as ProductConfig;
      if (!c.countries?.includes(country)) continue;
      const profile = await this.compliance.anyActiveProfile(country, p.category); // products are country-wide: an open market for the category is all that is needed
      if (!profile) continue;
      out.push({ id: p.id, code: p.code, name: c.name ?? p.name, category: p.category, description: c.description, currency: c.currency ?? p.currency, minAmountMinor: c.minAmountMinor, maxAmountMinor: c.maxAmountMinor, minTermPeriods: c.minTermPeriods, maxTermPeriods: c.maxTermPeriods, frequencies: c.allowedFrequencies, secured: c.secured, rateType: c.rateType, representativeRatePct: c.baseRatePct, interestOnlyPeriodsMax: c.interestOnlyPeriodsMax ?? 0, balloonAllowed: c.balloonAllowed, fees: c.fees.map((f) => ({ name: f.name, kind: f.kind, amountMinor: f.amountMinor, pct: f.pct, timing: f.timing })), earlyRepayment: c.earlyRepayment, requiredDocuments: c.requiredDocuments.map((d) => ({ kind: d.kind, reason: d.reason, optional: d.optional })), eligibilitySummary: (c as any).eligibilitySummary, regionsLimitedTo: undefined });
    }
    // Website order: Personal first, then Business, Mortgage, Asset-backed, Education, High-value (then by name within a category)
    const rank = (c: string) => { const i = ['PERSONAL', 'BUSINESS', 'MORTGAGE', 'ASSET_BACKED', 'EDUCATION', 'INSTITUTIONAL'].indexOf(c); return i < 0 ? 99 : i; };
    return out.sort((a, b) => rank(a.category) - rank(b.category) || String(a.name).localeCompare(String(b.name)));
  }

  /**
   * SUPER_ADMIN convenience: once a market is open, take every product configured for it from draft → submitted → approved → ACTIVE in one go,
   * so it appears on the website without walking each product through the steps by hand. Needs a legal-review reference (recorded on every approval).
   */
  async publishForMarket(auth: AuthContext, meta: RequestMeta, country: string, category: string | undefined, legalReviewRef: string) {
    if (!auth.roles.includes('SUPER_ADMIN')) throw forbidden('Only a super admin can publish products in one step', 'SUPER_ADMIN_ONLY');
    if (!COUNTRY_BY_CODE[country]) throw new DomainError('UNKNOWN_COUNTRY', 'Unknown country', 422);
    if (!legalReviewRef || legalReviewRef.trim().length < 3) throw new DomainError('LEGAL_REVIEW_REQUIRED', 'A legal review reference is required', 422);
    const products = await this.prisma.loanProduct.findMany({ where: { status: { in: ['DRAFT', 'PENDING_COMPLIANCE', 'APPROVED', 'ACTIVE'] as any }, ...(category ? { category: category as any } : {}) }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
    const result = { published: [] as string[], alreadyLive: [] as string[], skipped: [] as { code: string; reason: string }[] };
    for (const p of products) {
      const v = p.versions[0];
      if (!v) continue;
      const cfg = v.config as unknown as ProductConfig;
      if (!cfg.countries?.includes(country)) continue;
      if (p.status === 'ACTIVE' && v.status === 'ACTIVE') { result.alreadyLive.push(p.code); continue; }
      if (!(await this.compliance.anyActiveProfile(country, p.category))) { result.skipped.push({ code: p.code, reason: 'No active compliance profile for this category yet' }); continue; }
      try {
        if (v.status === 'DRAFT') await this.submit(auth, meta, v.id);
        if (['DRAFT', 'PENDING_COMPLIANCE'].includes(v.status)) await this.approve(auth, meta, v.id, legalReviewRef.trim());
        await this.activate(auth, meta, v.id);
        result.published.push(p.code);
      } catch (e) { result.skipped.push({ code: p.code, reason: (e as Error).message }); }
    }
    return result;
  }

  // ---------------------------------------------------------------- admin: full management
  /** Super admins can publish in the same step (submit → approve → activate); everyone else saves a draft for the normal approval flow. */
  private async tryPublish(auth: AuthContext, meta: RequestMeta, versionId: string, legalReviewRef?: string) {
    if (!legalReviewRef?.trim()) return { published: false, reason: 'Saved as a draft. Submit it for compliance approval to make it live.' };
    if (!auth.roles.includes('SUPER_ADMIN')) return { published: false, reason: 'Saved as a draft. Only a super admin can publish in one step; submit it for compliance approval.' };
    try {
      await this.submit(auth, meta, versionId);
      await this.approve(auth, meta, versionId, legalReviewRef.trim());
      const r = await this.activate(auth, meta, versionId);
      return { published: true, ...r };
    } catch (e) { return { published: false, reason: `Saved, but could not be published: ${(e as Error).message}` }; }
  }
  async createAndPublish(auth: AuthContext, meta: RequestMeta, cfg: ProductConfig, legalReviewRef?: string) {
    const product = await this.create(auth, meta, cfg);
    return { id: product.id, ...(await this.tryPublish(auth, meta, product.versions[0].id, legalReviewRef)) };
  }
  async reviseAndPublish(auth: AuthContext, meta: RequestMeta, productId: string, cfg: ProductConfig, legalReviewRef?: string) {
    const v = await this.newVersion(auth, meta, productId, cfg);
    return { id: productId, versionId: v.id, ...(await this.tryPublish(auth, meta, v.id, legalReviewRef)) };
  }
  /** Permanent delete — only for products nobody has applied for or borrowed on. Otherwise retire it (hidden from customers, history kept). */
  async remove(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    const p = await this.prisma.loanProduct.findUnique({ where: { id } });
    if (!p) throw notFound('Product');
    const [apps, loans] = await Promise.all([this.prisma.application.count({ where: { productId: id } }), this.prisma.loan.count({ where: { productId: id } })]);
    if (apps || loans) throw new DomainError('PRODUCT_IN_USE', `This product has ${apps} application(s) and ${loans} loan(s), so it cannot be deleted. Retire it instead — it disappears for customers and the history is kept.`, 409);
    try {
      await this.prisma.$transaction([
        this.prisma.pricingPolicy.deleteMany({ where: { productId: id } }), this.prisma.productCountry.deleteMany({ where: { productId: id } }),
        this.prisma.productVersion.deleteMany({ where: { productId: id } }), this.prisma.loanProduct.delete({ where: { id } }),
      ]);
    } catch { throw new DomainError('PRODUCT_IN_USE', 'This product is referenced by other records and cannot be deleted. Retire it instead.', 409); }
    await this.audit.record({ event: 'PRODUCT_DELETED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: id, action: 'DELETE', reason, details: { code: p.code } });
    return { ok: true };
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
    const profile = await this.compliance.anyActiveProfile(country, product.category);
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