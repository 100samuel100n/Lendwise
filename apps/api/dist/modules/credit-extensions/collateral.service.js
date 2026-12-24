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
exports.CollateralService = void 0;
const shared_1 = require("@lending/shared");
const common_1 = require("@nestjs/common");
const shared_2 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const http_1 = require("../../common/http");
const INSURED = new Set(['RESIDENTIAL_PROPERTY', 'COMMERCIAL_PROPERTY', 'VEHICLE', 'EQUIPMENT', 'MACHINERY']);
const VALUATION_METHODS = ['FULL_APPRAISAL', 'DESKTOP', 'AVM', 'INDEX', 'MARKET_QUOTE'];
/**
 * Collateral registry: assets, point-in-time valuations (append-only history) and liens with a computed loan-to-value at the time
 * the lien is attached. The daily LTV monitor (ServicingJobs.ltvMonitor) reads the same tables, so what staff register here is
 * what drives monitoring and the origination readiness gate.
 */
let CollateralService = class CollateralService {
    prisma;
    audit;
    policy;
    constructor(prisma, audit, policy) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
    }
    view(a) {
        const v = a.valuations?.[0];
        return {
            id: a.id, type: a.type, description: a.description, country: a.country, status: a.status, registryRef: a.registryRef, insuranceExpiry: a.insuranceExpiry?.toISOString().slice(0, 10) ?? null, createdAt: a.createdAt,
            latestValuation: v ? { valueMinor: (0, http_1.num)(v.valueMinor), currency: v.currency, method: v.method, valuer: v.valuer, valuationDate: v.valuationDate.toISOString().slice(0, 10), nextDue: v.nextDue?.toISOString().slice(0, 10) ?? null } : null,
            liens: (a.liens ?? []).map((l) => ({ id: l.id, loanId: l.loanId, applicationId: l.applicationId, rank: l.rank, maxAdvanceMinor: l.maxAdvanceMinor === null ? null : (0, http_1.num)(l.maxAdvanceMinor), ltvAtOriginationPct: l.ltvAtOriginationPct === null ? null : (0, http_1.dec)(l.ltvAtOriginationPct), registeredAt: l.registeredAt, registryRef: l.registryRef, releasedAt: l.releasedAt })),
        };
    }
    include = { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 }, liens: true };
    // ------------------------------------------------------------------ customer
    async mine(customerId) {
        const rows = await this.prisma.collateralAsset.findMany({ where: { ownerCustomerId: customerId }, include: this.include, orderBy: { createdAt: 'desc' } });
        return rows.map((a) => this.view(a));
    }
    /** A customer can DECLARE an asset they intend to pledge. It stays PENDING until staff verify evidence and value it. */
    async declare(customerId, country, d) {
        if (!shared_2.COLLATERAL_TYPES.includes(d.type))
            throw new http_1.DomainError('INVALID_TYPE', 'Unknown asset type', 422);
        const problems = (0, shared_1.checkCollateralDeclaration)(d.type, d.details);
        if (problems.length)
            throw new http_1.DomainError('INCOMPLETE_DECLARATION', 'Please complete the asset declaration', 422, { missing: problems });
        const ev = (d.details?.evidence ?? []);
        if (ev.length) {
            const mine = await this.prisma.document.count({ where: { id: { in: ev.map((e) => e.documentId) }, ownerCustomerId: customerId } });
            if (mine !== new Set(ev.map((e) => e.documentId)).size)
                throw new http_1.DomainError('EVIDENCE_NOT_YOURS', 'One of the uploaded files could not be found', 422);
        }
        const a = await this.prisma.collateralAsset.create({ data: { type: d.type, description: d.description.slice(0, 300), ownerCustomerId: customerId, country, details: (d.details ?? {}), insuranceExpiry: d.insuranceExpiry ? (0, http_1.toDate)(d.insuranceExpiry) : null, status: 'PENDING' }, include: this.include });
        await this.audit.record({ event: 'COLLATERAL_DECLARED', actorType: 'CUSTOMER', customerId, resource: 'collateral', resourceId: a.id, action: 'CREATE' });
        return this.view(a);
    }
    // ------------------------------------------------------------------ staff
    async list(auth, q) {
        this.policy.assert(auth, 'collateral:read');
        const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
        const rows = await this.prisma.collateralAsset.findMany({
            where: { ...scope, ...(q.status ? { status: q.status } : {}), ...(q.customerId ? { ownerCustomerId: q.customerId } : {}), ...(q.applicationId || q.loanId ? { liens: { some: { ...(q.applicationId ? { applicationId: q.applicationId } : {}), ...(q.loanId ? { loanId: q.loanId } : {}) } } } : {}) },
            include: this.include, orderBy: { createdAt: 'desc' }, take: 100,
        });
        return rows.map((a) => this.view(a));
    }
    async register(auth, meta, d) {
        this.policy.assert(auth, 'collateral:write', { country: d.country });
        if (!shared_2.COLLATERAL_TYPES.includes(d.type))
            throw new http_1.DomainError('INVALID_TYPE', 'Unknown asset type', 422);
        if (!d.ownerCustomerId && !d.ownerBusinessId)
            throw new http_1.DomainError('OWNER_REQUIRED', 'An owner (customer or business) is required', 422);
        const a = await this.prisma.collateralAsset.create({ data: { type: d.type, description: d.description, country: d.country, ownerCustomerId: d.ownerCustomerId, ownerBusinessId: d.ownerBusinessId, details: (d.details ?? {}), registryRef: d.registryRef, insuranceExpiry: d.insuranceExpiry ? (0, http_1.toDate)(d.insuranceExpiry) : null, status: 'PENDING' }, include: this.include });
        await this.audit.record({ event: 'COLLATERAL_REGISTERED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: a.id, action: 'CREATE', details: { type: d.type, country: d.country } });
        return this.view(a);
    }
    async addValuation(auth, meta, id, d) {
        const a = await this.prisma.collateralAsset.findUnique({ where: { id } });
        if (!a)
            throw (0, http_1.notFound)('Collateral');
        this.policy.assert(auth, 'collateral:write', { country: a.country });
        if (!VALUATION_METHODS.includes(d.method))
            throw new http_1.DomainError('INVALID_METHOD', `Method must be one of ${VALUATION_METHODS.join(', ')}`, 422);
        if (!Number.isInteger(d.valueMinor) || d.valueMinor <= 0)
            throw new http_1.DomainError('INVALID_VALUE', 'Value must be a positive amount in minor units', 422);
        if ((0, http_1.toDate)(d.valuationDate) > new Date())
            throw new http_1.DomainError('FUTURE_DATE', 'A valuation cannot be dated in the future', 422);
        const v = await this.prisma.collateralValuation.create({ data: { assetId: id, valueMinor: BigInt(d.valueMinor), currency: d.currency, method: d.method, valuer: d.valuer, valuationDate: (0, http_1.toDate)(d.valuationDate), nextDue: d.nextDue ? (0, http_1.toDate)(d.nextDue) : null, documentId: d.documentId, createdBy: auth.user.id } });
        await this.audit.record({ event: 'COLLATERAL_VALUED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'CREATE', details: { valueMinor: d.valueMinor, method: d.method } });
        return { id: v.id };
    }
    /** PENDING → ACTIVE requires a valuation and (for insurable asset types) unexpired insurance. */
    async setStatus(auth, meta, id, status, reason) {
        const a = await this.prisma.collateralAsset.findUnique({ where: { id }, include: { valuations: { take: 1 }, liens: true } });
        if (!a)
            throw (0, http_1.notFound)('Collateral');
        this.policy.assert(auth, 'collateral:write', { country: a.country });
        if (status === 'ACTIVE') {
            if (!a.valuations.length)
                throw new http_1.DomainError('VALUATION_REQUIRED', 'Record a valuation before activating', 422);
            if (INSURED.has(a.type) && (!a.insuranceExpiry || a.insuranceExpiry < new Date()))
                throw new http_1.DomainError('INSURANCE_REQUIRED', 'Valid insurance is required for this asset type', 422);
        }
        if (status === 'RELEASED' && a.liens.some((l) => !l.releasedAt))
            throw new http_1.DomainError('LIEN_ACTIVE', 'Release all liens first', 422);
        await this.prisma.collateralAsset.update({ where: { id }, data: { status } });
        await this.audit.record({ event: 'COLLATERAL_STATUS', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'UPDATE', reason, details: { status } });
        return { ok: true };
    }
    /** Attach a lien to an application or loan; LTV is computed from the latest valuation and the amount secured. */
    async attachLien(auth, meta, id, d) {
        const a = await this.prisma.collateralAsset.findUnique({ where: { id }, include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 }, liens: { where: { releasedAt: null } } } });
        if (!a)
            throw (0, http_1.notFound)('Collateral');
        this.policy.assert(auth, 'collateral:write', { country: a.country });
        if (a.status !== 'ACTIVE')
            throw new http_1.DomainError('NOT_ACTIVE', 'Only ACTIVE collateral can be pledged', 422);
        if (!!d.loanId === !!d.applicationId)
            throw new http_1.DomainError('TARGET_REQUIRED', 'Provide exactly one of loanId or applicationId', 422);
        const val = a.valuations[0];
        let secured = 0;
        if (d.loanId) {
            const l = await this.prisma.loan.findUnique({ where: { id: d.loanId } });
            if (!l)
                throw (0, http_1.notFound)('Loan');
            secured = (0, http_1.num)(l.outstandingPrincipalMinor);
            if (l.currency !== val.currency)
                throw new http_1.DomainError('CURRENCY_MISMATCH', 'Valuation and loan currencies differ', 422);
        }
        else {
            const ap = await this.prisma.application.findUnique({ where: { id: d.applicationId } });
            if (!ap)
                throw (0, http_1.notFound)('Application');
            secured = (0, http_1.num)(ap.amountMinor);
            if (ap.currency !== val.currency)
                throw new http_1.DomainError('CURRENCY_MISMATCH', 'Valuation and application currencies differ', 422);
        }
        const rank = d.rank ?? a.liens.length + 1;
        // Prior-ranking liens reduce the value available to this lien; ltv is cumulative exposure ÷ value.
        const senior = a.liens.filter((l) => l.rank < rank).reduce((t, l) => t + (0, http_1.num)(l.maxAdvanceMinor), 0);
        const ltv = Math.round(((senior + secured) / (0, http_1.num)(val.valueMinor)) * 10000) / 100;
        const lien = await this.prisma.collateralLien.create({ data: { assetId: id, loanId: d.loanId, applicationId: d.applicationId, rank, maxAdvanceMinor: d.maxAdvanceMinor !== undefined ? BigInt(d.maxAdvanceMinor) : BigInt(secured), ltvAtOriginationPct: ltv, registeredAt: d.registeredAt ? (0, http_1.toDate)(d.registeredAt) : null, registryRef: d.registryRef } });
        await this.audit.record({ event: 'COLLATERAL_LIEN_ATTACHED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'CREATE', details: { lienId: lien.id, ltvPct: ltv, rank } });
        return { id: lien.id, ltvPct: ltv };
    }
    async releaseLien(auth, meta, lienId, reason) {
        const l = await this.prisma.collateralLien.findUnique({ where: { id: lienId }, include: { asset: true, loan: true } });
        if (!l)
            throw (0, http_1.notFound)('Lien');
        this.policy.assert(auth, 'collateral:write', { country: l.asset.country });
        if (l.releasedAt)
            return { ok: true };
        if (l.loan && !['CLOSED', 'REFINANCED', 'RECOVERED', 'CHARGED_OFF'].includes(l.loan.status))
            throw new http_1.DomainError('LOAN_OPEN', 'A lien can only be released once the loan is closed', 422);
        await this.prisma.collateralLien.update({ where: { id: lienId }, data: { releasedAt: new Date() } });
        await this.audit.record({ event: 'COLLATERAL_LIEN_RELEASED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: l.assetId, action: 'UPDATE', reason, details: { lienId } });
        return { ok: true };
    }
};
exports.CollateralService = CollateralService;
exports.CollateralService = CollateralService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService])
], CollateralService);
//# sourceMappingURL=collateral.service.js.map