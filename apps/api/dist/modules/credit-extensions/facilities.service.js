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
exports.FacilitiesService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const http_1 = require("../../common/http");
const LIVE_LOAN = ['PENDING_ACTIVATION', 'CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW'];
/**
 * Facilities (revolving / committed credit lines). AVAILABILITY IS ALWAYS COMPUTED, never stored:
 *   available = limit − Σ outstanding principal of live loans drawn on the facility − Σ approved-but-unfunded drawdowns
 * so a repayment on a revolving facility restores headroom automatically and concurrent drawdowns cannot over-commit it.
 */
let FacilitiesService = class FacilitiesService {
    prisma;
    audit;
    policy;
    notify;
    constructor(prisma, audit, policy, notify) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
    }
    async availability(facilityId) {
        const f = await this.prisma.facility.findUnique({ where: { id: facilityId } });
        if (!f)
            throw (0, http_1.notFound)('Facility');
        const loans = await this.prisma.loan.aggregate({ where: { facilityId, status: { in: [...LIVE_LOAN] } }, _sum: { outstandingPrincipalMinor: true } });
        const reserved = await this.prisma.facilityDrawdown.aggregate({ where: { facilityId, status: 'APPROVED' }, _sum: { amountMinor: true } });
        const requested = await this.prisma.facilityDrawdown.aggregate({ where: { facilityId, status: 'REQUESTED' }, _sum: { amountMinor: true } });
        const drawn = (0, http_1.num)(loans._sum.outstandingPrincipalMinor);
        const limit = (0, http_1.num)(f.limitMinor);
        const expired = !!f.expiryDate && f.expiryDate < new Date();
        const available = f.status === 'ACTIVE' && !expired ? Math.max(0, limit - drawn - (0, http_1.num)(reserved._sum.amountMinor)) : 0;
        return { limitMinor: limit, drawnMinor: drawn, reservedMinor: (0, http_1.num)(reserved._sum.amountMinor), pendingRequestsMinor: (0, http_1.num)(requested._sum.amountMinor), availableMinor: available, expired };
    }
    async view(f) {
        const a = await this.availability(f.id);
        return { id: f.id, reference: f.reference, customerId: f.customerId, businessId: f.businessId, productId: f.productId, currency: f.currency, status: f.expiryDate && f.expiryDate < new Date() && f.status === 'ACTIVE' ? 'EXPIRED' : f.status, revolving: f.revolving, expiryDate: f.expiryDate?.toISOString().slice(0, 10) ?? null, ...a };
    }
    // ---------------------------------------------------------------- customer
    async mine(customerId) {
        const rows = await this.prisma.facility.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' } });
        return Promise.all(rows.map((f) => this.view(f)));
    }
    async myDrawdowns(customerId, facilityId) {
        const f = await this.prisma.facility.findFirst({ where: { id: facilityId, customerId } });
        if (!f)
            throw (0, http_1.notFound)('Facility');
        return (await this.prisma.facilityDrawdown.findMany({ where: { facilityId }, orderBy: { createdAt: 'desc' }, take: 50 })).map((d) => ({ id: d.id, amountMinor: (0, http_1.num)(d.amountMinor), termPeriods: d.termPeriods, status: d.status, purpose: d.purpose, decisionNote: d.decisionNote, createdAt: d.createdAt }));
    }
    async requestDrawdown(customerId, facilityId, d) {
        const f = await this.prisma.facility.findFirst({ where: { id: facilityId, customerId } });
        if (!f)
            throw (0, http_1.notFound)('Facility');
        if (!Number.isInteger(d.amountMinor) || d.amountMinor <= 0)
            throw new http_1.DomainError('INVALID_AMOUNT', 'Enter a valid amount', 422);
        // serialise concurrent requests on this facility
        return this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `facility:${facilityId}`);
            const a = await this.availability(facilityId);
            if (f.status !== 'ACTIVE')
                throw new http_1.DomainError('FACILITY_NOT_ACTIVE', 'This facility is not available for drawdown', 422);
            if (a.expired)
                throw new http_1.DomainError('FACILITY_EXPIRED', 'This facility has expired', 422);
            if (d.amountMinor > a.availableMinor - a.pendingRequestsMinor)
                throw new http_1.DomainError('EXCEEDS_AVAILABLE', 'The amount is more than your available credit', 422, { availableMinor: Math.max(0, a.availableMinor - a.pendingRequestsMinor) });
            const row = await tx.facilityDrawdown.create({ data: { facilityId, customerId, amountMinor: BigInt(d.amountMinor), termPeriods: d.termPeriods, purpose: d.purpose?.slice(0, 200) } });
            await this.audit.record({ event: 'DRAWDOWN_REQUESTED', actorType: 'CUSTOMER', customerId, resource: 'facility', resourceId: facilityId, action: 'CREATE', details: { amountMinor: d.amountMinor } }, tx);
            return { id: row.id, status: row.status };
        });
    }
    async cancelDrawdown(customerId, id) {
        const r = await this.prisma.facilityDrawdown.updateMany({ where: { id, customerId, status: 'REQUESTED' }, data: { status: 'CANCELLED' } });
        if (!r.count)
            throw new http_1.DomainError('NOT_CANCELLABLE', 'Only a pending request can be cancelled', 422);
        return { ok: true };
    }
    // ---------------------------------------------------------------- staff
    async list(auth, q) {
        this.policy.assert(auth, 'facility:read');
        const rows = await this.prisma.facility.findMany({ where: { ...(q.status ? { status: q.status } : {}), ...(q.customerId ? { customerId: q.customerId } : {}) }, orderBy: { createdAt: 'desc' }, take: 100 });
        return Promise.all(rows.map((f) => this.view(f)));
    }
    async detail(auth, id) {
        this.policy.assert(auth, 'facility:read');
        const f = await this.prisma.facility.findUnique({ where: { id }, include: { loans: { select: { id: true, loanNumber: true, status: true, outstandingPrincipalMinor: true } }, drawdowns: { orderBy: { createdAt: 'desc' }, take: 50 } } });
        if (!f)
            throw (0, http_1.notFound)('Facility');
        return { ...(await this.view(f)), loans: f.loans.map((l) => ({ ...l, outstandingPrincipalMinor: (0, http_1.num)(l.outstandingPrincipalMinor) })), drawdowns: f.drawdowns.map((d) => ({ id: d.id, amountMinor: (0, http_1.num)(d.amountMinor), termPeriods: d.termPeriods, status: d.status, purpose: d.purpose, createdAt: d.createdAt })) };
    }
    async create(auth, meta, d) {
        this.policy.assert(auth, 'facility:manage');
        if (!Number.isInteger(d.limitMinor) || d.limitMinor <= 0)
            throw new http_1.DomainError('INVALID_LIMIT', 'Limit must be a positive amount in minor units', 422);
        const product = await this.prisma.loanProduct.findUnique({ where: { id: d.productId } });
        if (!product || product.status !== 'ACTIVE')
            throw new http_1.DomainError('PRODUCT_INACTIVE', 'The product must be ACTIVE', 422);
        const f = await this.prisma.facility.create({ data: { reference: (0, envelope_1.referenceCode)('FAC'), customerId: d.customerId, businessId: d.businessId, productId: d.productId, currency: d.currency, limitMinor: BigInt(d.limitMinor), expiryDate: d.expiryDate ? (0, http_1.toDate)(d.expiryDate) : null, revolving: d.revolving ?? true } });
        await this.audit.record({ event: 'FACILITY_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: f.id, action: 'CREATE', details: { limitMinor: d.limitMinor } });
        return this.view(f);
    }
    async setStatus(auth, meta, id, status, reason) {
        this.policy.assert(auth, 'facility:manage');
        const f = await this.prisma.facility.findUnique({ where: { id } });
        if (!f)
            throw (0, http_1.notFound)('Facility');
        if (status === 'CLOSED' && (await this.availability(id)).drawnMinor > 0)
            throw new http_1.DomainError('BALANCE_OUTSTANDING', 'Repay all drawn loans before closing the facility', 422);
        await this.prisma.facility.update({ where: { id }, data: { status } });
        await this.audit.record({ event: 'FACILITY_STATUS', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: id, action: 'UPDATE', reason, details: { status } });
        return { ok: true };
    }
    async decideDrawdown(auth, meta, id, d) {
        this.policy.assert(auth, 'facility:manage');
        const dd = await this.prisma.facilityDrawdown.findUnique({ where: { id }, include: { facility: true } });
        if (!dd)
            throw (0, http_1.notFound)('Drawdown');
        if (dd.status !== 'REQUESTED')
            throw new http_1.DomainError('ALREADY_DECIDED', 'This request has already been decided', 409);
        await this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `facility:${dd.facilityId}`);
            if (d.approve) {
                const a = await this.availability(dd.facilityId);
                if ((0, http_1.num)(dd.amountMinor) > a.availableMinor)
                    throw new http_1.DomainError('EXCEEDS_AVAILABLE', 'The facility no longer has this much available', 422);
            }
            await tx.facilityDrawdown.update({ where: { id }, data: { status: d.approve ? 'APPROVED' : 'REJECTED', decidedBy: auth.user.id, decidedAt: new Date(), decisionNote: d.note } });
            await this.audit.record({ event: d.approve ? 'DRAWDOWN_APPROVED' : 'DRAWDOWN_REJECTED', ...this.audit.fromAuth(auth, meta), customerId: dd.customerId, resource: 'facility', resourceId: dd.facilityId, action: 'UPDATE', details: { drawdownId: id } }, tx);
        });
        const cp = await this.prisma.customerProfile.findUnique({ where: { id: dd.customerId }, select: { userId: true } });
        if (cp)
            await this.notify.send({ event: 'DRAWDOWN_UPDATE', userId: cp.userId });
        return { ok: true };
    }
    /** Link the loan originated for an approved drawdown; from then on its balance (not the reservation) counts against the limit. */
    async fundDrawdown(auth, meta, id, loanId) {
        this.policy.assert(auth, 'facility:manage');
        const dd = await this.prisma.facilityDrawdown.findUnique({ where: { id } });
        if (!dd)
            throw (0, http_1.notFound)('Drawdown');
        if (dd.status !== 'APPROVED')
            throw new http_1.DomainError('NOT_APPROVED', 'Only an approved drawdown can be funded', 422);
        const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
        if (!loan || loan.customerId !== dd.customerId)
            throw new http_1.DomainError('LOAN_MISMATCH', 'The loan does not belong to this customer', 422);
        if (loan.facilityId && loan.facilityId !== dd.facilityId)
            throw new http_1.DomainError('LOAN_MISMATCH', 'The loan is already linked to another facility', 422);
        if ((0, http_1.num)(loan.originalPrincipalMinor) > (0, http_1.num)(dd.amountMinor))
            throw new http_1.DomainError('EXCEEDS_DRAWDOWN', 'The loan is larger than the approved drawdown', 422);
        await this.prisma.$transaction([
            this.prisma.loan.update({ where: { id: loanId }, data: { facilityId: dd.facilityId } }),
            this.prisma.facilityDrawdown.update({ where: { id }, data: { status: 'FUNDED' } }),
        ]);
        const a = await this.availability(dd.facilityId);
        await this.prisma.facility.update({ where: { id: dd.facilityId }, data: { drawnMinor: BigInt(a.drawnMinor) } }); // denormalised for reporting only
        await this.audit.record({ event: 'DRAWDOWN_FUNDED', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: dd.facilityId, action: 'UPDATE', details: { drawdownId: id, loanId } });
        return { ok: true };
    }
};
exports.FacilitiesService = FacilitiesService;
exports.FacilitiesService = FacilitiesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService])
], FacilitiesService);
//# sourceMappingURL=facilities.service.js.map