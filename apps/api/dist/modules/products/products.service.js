"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const compliance_service_1 = require("../regulatory-config/compliance.service");
const http_1 = require("../../common/http");
const pricing_1 = require("./pricing");
let ProductsService = class ProductsService {
    prisma;
    audit;
    compliance;
    constructor(prisma, audit, compliance) {
        this.prisma = prisma;
        this.audit = audit;
        this.compliance = compliance;
    }
    async create(auth, meta, cfg) {
        if (!shared_1.PRODUCT_TYPE_BY_CODE[cfg.productType])
            throw new http_1.DomainError('UNKNOWN_PRODUCT_TYPE', 'Unknown product type', 422);
        const problems = (0, pricing_1.validateProductConfig)(cfg).filter((p) => !p.startsWith('NOTICE'));
        if (problems.length)
            throw new http_1.DomainError('INVALID_PRODUCT', 'Product configuration is inconsistent', 422, { problems });
        for (const c of cfg.countries)
            if (!shared_1.COUNTRY_BY_CODE[c])
                throw new http_1.DomainError('UNKNOWN_COUNTRY', `Unknown country ${c}`, 422);
        const p = await this.prisma.loanProduct.create({
            data: { code: cfg.code, productType: cfg.productType, name: cfg.name, category: cfg.category, currency: cfg.currency, minAmountMinor: BigInt(cfg.minAmountMinor), maxAmountMinor: BigInt(cfg.maxAmountMinor), minTermPeriods: cfg.minTermPeriods, maxTermPeriods: cfg.maxTermPeriods, secured: cfg.secured, createdBy: auth.user.id,
                versions: { create: { version: 1, config: cfg, createdBy: auth.user.id } }, countries: { create: cfg.countries.map((c) => ({ country: c, region: '*', enabled: false })) } },
            include: { versions: true },
        });
        await this.audit.record({ event: 'PRODUCT_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: p.id, action: 'CREATE', details: { code: cfg.code } });
        return p;
    }
    async newVersion(auth, meta, productId, cfg) {
        const p = await this.prisma.loanProduct.findUnique({ where: { id: productId } });
        if (!p)
            throw (0, http_1.notFound)('Product');
        const problems = (0, pricing_1.validateProductConfig)(cfg).filter((x) => !x.startsWith('NOTICE'));
        if (problems.length)
            throw new http_1.DomainError('INVALID_PRODUCT', 'Product configuration is inconsistent', 422, { problems });
        const v = await this.prisma.productVersion.create({ data: { productId, version: p.currentVersion + 1, config: cfg, createdBy: auth.user.id } });
        await this.prisma.loanProduct.update({ where: { id: productId }, data: { currentVersion: v.version } });
        await this.audit.record({ event: 'PRODUCT_VERSION_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: productId, action: 'CREATE', details: { version: v.version } });
        return v;
    }
    async submit(auth, meta, versionId) {
        const v = await this.prisma.productVersion.findUnique({ where: { id: versionId } });
        if (!v || v.status !== 'DRAFT')
            throw new http_1.DomainError('INVALID_STATE', 'Only draft versions can be submitted', 409);
        await this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'PENDING_COMPLIANCE' } });
        await this.audit.record({ event: 'PRODUCT_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'product_version', resourceId: versionId, action: 'UPDATE' });
    }
    async approve(auth, meta, versionId, legalReviewRef) {
        const v = await this.prisma.productVersion.findUnique({ where: { id: versionId } });
        if (!v || v.status !== 'PENDING_COMPLIANCE')
            throw new http_1.DomainError('INVALID_STATE', 'Version is not pending compliance review', 409);
        if (v.createdBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN'))
            throw (0, http_1.forbidden)('The author cannot approve their own product version', 'FOUR_EYES');
        if (!legalReviewRef)
            throw new http_1.DomainError('LEGAL_REVIEW_REQUIRED', 'A legal review reference is required', 422);
        await this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'APPROVED', legalReviewRef, complianceApprovedBy: auth.user.id, complianceApprovedAt: new Date() } });
        await this.audit.record({ event: 'PRODUCT_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'product_version', resourceId: versionId, action: 'DECIDE', details: { legalReviewRef } });
    }
    /** Activation requires an approved version AND an active compliance profile for the category in each country it will be sold. */
    async activate(auth, meta, versionId) {
        const v = await this.prisma.productVersion.findUnique({ where: { id: versionId }, include: { product: true } });
        if (!v || v.status !== 'APPROVED')
            throw new http_1.DomainError('INVALID_STATE', 'Only approved versions can be activated', 409);
        if (v.complianceApprovedBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN'))
            throw (0, http_1.forbidden)('Activation needs a different person from the approver', 'FOUR_EYES');
        const cfg = v.config;
        const enabled = [];
        const missing = [];
        for (const c of cfg.countries) {
            const regions = cfg.regions?.[c];
            const targets = regions?.length ? regions : ['*'];
            for (const r of targets) {
                const profile = await this.compliance.activeProfile(c, r === '*' ? null : r, cfg.category);
                if (profile) {
                    enabled.push(`${c}:${r}`);
                    await this.prisma.productCountry.upsert({ where: { productId_country_region: { productId: v.productId, country: c, region: r } }, update: { enabled: true }, create: { productId: v.productId, country: c, region: r, enabled: true } });
                }
                else
                    missing.push(`${c}:${r}`);
            }
        }
        if (!enabled.length)
            throw new http_1.DomainError('NO_ACTIVE_MARKET', 'No selected market has an active compliance profile for this category', 422, { missing });
        await this.prisma.$transaction([
            this.prisma.productVersion.update({ where: { id: versionId }, data: { status: 'ACTIVE', activatedBy: auth.user.id, activatedAt: new Date() } }),
            this.prisma.productVersion.updateMany({ where: { productId: v.productId, status: 'ACTIVE', id: { not: versionId } }, data: { status: 'RETIRED' } }),
            this.prisma.loanProduct.update({ where: { id: v.productId }, data: { status: 'ACTIVE', activeVersionId: versionId } }),
        ]);
        await this.audit.record({ event: 'PRODUCT_ACTIVATED', ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: v.productId, action: 'DECIDE', details: { version: v.version, enabled, missing } });
        return { enabled, missing };
    }
    async setStatus(auth, meta, id, status, reason) {
        await this.prisma.loanProduct.update({ where: { id }, data: { status } });
        await this.audit.record({ event: `PRODUCT_${status}`, ...this.audit.fromAuth(auth, meta), resource: 'product', resourceId: id, action: 'UPDATE', reason });
    }
    list(q) {
        return this.prisma.loanProduct.findMany({ where: { ...(q.category ? { category: q.category } : {}), ...(q.status ? { status: q.status } : {}) }, orderBy: { name: 'asc' }, include: { versions: { select: { id: true, version: true, status: true, legalReviewRef: true }, orderBy: { version: 'desc' } }, countries: true } });
    }
    async detail(id) {
        const p = await this.prisma.loanProduct.findUnique({ where: { id }, include: { versions: { orderBy: { version: 'desc' } }, countries: true, pricingPolicies: { orderBy: { version: 'desc' } } } });
        if (!p)
            throw (0, http_1.notFound)('Product');
        return p;
    }
    /** Products a customer can actually be offered in this market right now. */
    async availableFor(country, region, category) {
        // Availability = an ACTIVE product version that lists this country (and state, if it limits states) + an ACTIVE compliance profile.
        // Derived from the live config, so it no longer depends on when the product was activated relative to the compliance profile.
        const products = await this.prisma.loanProduct.findMany({ where: { status: 'ACTIVE', ...(category ? { category: category } : {}) }, include: { versions: { where: { status: 'ACTIVE' }, take: 1 } } });
        const out = [];
        for (const p of products) {
            const v = p.versions[0];
            if (!v)
                continue;
            const cfg0 = v.config;
            if (!cfg0.countries?.includes(country))
                continue;
            const regs = cfg0.regions?.[country];
            if (regs?.length && (!region || !regs.includes(region)))
                continue;
            if (!(await this.compliance.activeProfile(country, region, p.category)))
                continue;
            const c = v.config;
            out.push({ id: p.id, code: p.code, name: p.name, category: p.category, description: c.description, currency: p.currency, minAmountMinor: (0, http_1.num)(p.minAmountMinor), maxAmountMinor: (0, http_1.num)(p.maxAmountMinor), minTermPeriods: p.minTermPeriods, maxTermPeriods: p.maxTermPeriods, frequencies: c.allowedFrequencies, secured: p.secured, rateType: c.rateType, representativeRatePct: c.baseRatePct, interestOnlyPeriodsMax: c.interestOnlyPeriodsMax ?? 0, balloonAllowed: c.balloonAllowed, fees: c.fees.map((f) => ({ name: f.name, kind: f.kind, amountMinor: f.amountMinor, pct: f.pct, timing: f.timing })), earlyRepayment: c.earlyRepayment, requiredDocuments: c.requiredDocuments.map((d) => ({ kind: d.kind, reason: d.reason, optional: d.optional })), eligibilitySummary: c.eligibilitySummary });
        }
        return out;
    }
    async activeConfig(productId) {
        const p = await this.prisma.loanProduct.findUnique({ where: { id: productId } });
        if (!p || p.status !== 'ACTIVE' || !p.activeVersionId)
            throw new http_1.DomainError('PRODUCT_UNAVAILABLE', 'This product is not currently available', 422);
        const v = await this.prisma.productVersion.findUniqueOrThrow({ where: { id: p.activeVersionId } });
        return { versionId: v.id, cfg: shared_1.ProductConfigSchema.parse(v.config), product: { id: p.id, code: p.code, category: p.category, currency: p.currency } };
    }
    async configByVersion(versionId) {
        const v = await this.prisma.productVersion.findUniqueOrThrow({ where: { id: versionId } });
        return shared_1.ProductConfigSchema.parse(v.config);
    }
    /** Rate for a risk band from an APPROVED pricing policy, else the product base rate. Never invents a rate. */
    async rateFor(productId, cfg, band, amountMinor, termPeriods) {
        const pol = await this.prisma.pricingPolicy.findFirst({ where: { productId, status: 'ACTIVE' }, orderBy: { version: 'desc' } });
        if (pol && band) {
            const tiers = pol.tiers;
            const t = tiers.find((x) => x.riskBand === band && (x.minTermPeriods === undefined || (termPeriods ?? 0) >= x.minTermPeriods) && (x.maxAmountMinor === undefined || (amountMinor ?? 0) <= x.maxAmountMinor));
            if (t)
                return { ratePct: t.annualRatePct, source: `pricing-policy-v${pol.version}:${band}` };
        }
        return { ratePct: cfg.baseRatePct + (cfg.rateSpreadPct ?? 0), source: 'product-base' };
    }
    async createPricingPolicy(auth, productId, tiers) {
        const last = await this.prisma.pricingPolicy.findFirst({ where: { productId }, orderBy: { version: 'desc' } });
        return this.prisma.pricingPolicy.create({ data: { productId, version: (last?.version ?? 0) + 1, tiers: tiers, createdBy: auth.user.id } });
    }
    async approvePricingPolicy(auth, id) {
        const pol = await this.prisma.pricingPolicy.findUnique({ where: { id } });
        if (!pol)
            throw (0, http_1.notFound)('Pricing policy');
        if (pol.createdBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN'))
            throw (0, http_1.forbidden)('A different person must approve pricing', 'FOUR_EYES');
        await this.prisma.pricingPolicy.updateMany({ where: { productId: pol.productId, status: 'ACTIVE' }, data: { status: 'RETIRED' } });
        await this.prisma.pricingPolicy.update({ where: { id }, data: { status: 'ACTIVE', approvedBy: auth.user.id, approvedAt: new Date(), effectiveFrom: new Date() } });
        await this.audit.record({ event: 'PRICING_POLICY_APPROVED', ...this.audit.fromAuth(auth), resource: 'product', resourceId: pol.productId, action: 'DECIDE', details: { version: pol.version } });
    }
    /** Public, non-binding illustration. Uses the exact pricing function used for real offers. */
    async illustrate(a, country) {
        const { cfg, product } = await this.activeConfig(a.productId);
        if (!cfg.countries.includes(country))
            throw new http_1.DomainError('NOT_AVAILABLE', 'This product is not available in your country', 422);
        const profile = await this.compliance.activeProfile(country, a.region ?? null, product.category);
        if (!profile)
            throw new http_1.DomainError('NOT_AVAILABLE', 'This product is not currently available in your area', 422);
        if (a.amountMinor < cfg.minAmountMinor || a.amountMinor > cfg.maxAmountMinor)
            throw new http_1.DomainError('AMOUNT_OUT_OF_RANGE', 'Amount is outside the range for this product', 422);
        if (a.termPeriods < cfg.minTermPeriods || a.termPeriods > cfg.maxTermPeriods)
            throw new http_1.DomainError('TERM_OUT_OF_RANGE', 'Term is outside the range for this product', 422);
        if (!cfg.allowedFrequencies.includes(a.frequency))
            throw new http_1.DomainError('FREQUENCY_NOT_ALLOWED', 'Repayment frequency not available for this product', 422);
        const { ratePct, source } = await this.rateFor(a.productId, cfg);
        const c = shared_1.COUNTRY_BY_CODE[country];
        const { quote, fees } = (0, pricing_1.priceLoan)({ cfg, principalMinor: a.amountMinor, termPeriods: a.termPeriods, frequency: a.frequency, annualRatePct: ratePct, startDate: (0, http_1.today)(), firstDueDate: a.firstDueDate, interestOnlyPeriods: Math.min(a.interestOnlyPeriods ?? 0, cfg.interestOnlyPeriodsMax ?? 0), aprConvention: profile.aprConvention ?? c.aprConvention, dayCount: profile.dayCount ?? c.defaultDayCount });
        return {
            illustrative: true, disclaimer: 'This is an illustration, not an offer or commitment to lend. The rate and terms you are offered depend on our assessment of your application.',
            currency: cfg.currency, principalMinor: a.amountMinor, annualRatePct: ratePct, rateSource: source, rateType: cfg.rateType, aprName: c.aprName, aprPct: quote.aprDisplay,
            regularInstallmentMinor: quote.schedule.regularInstallmentMinor, totalInterestMinor: quote.totalInterestMinor, totalCostOfBorrowingMinor: quote.totalCostOfBorrowingMinor, totalRepayableMinor: quote.totalRepayableMinor,
            upfrontCharges: fees.lines, installments: quote.schedule.installments.length, maturityDate: quote.schedule.maturityDate,
            schedulePreview: quote.schedule.installments.slice(0, 12).map((i) => ({ n: i.number, dueDate: i.dueDate, principalMinor: i.principalMinor, interestMinor: i.interestMinor, feeMinor: i.feeMinor, totalMinor: i.totalMinor, balanceMinor: i.closingPrincipalMinor })),
        };
    }
};
exports.ProductsService = ProductsService;
exports.ProductsService = ProductsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, compliance_service_1.ComplianceService])
], ProductsService);
//# sourceMappingURL=products.service.js.map