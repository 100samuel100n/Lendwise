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
exports.TwoPersonService = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const http_1 = require("../../common/http");
const hashPayload = (p) => (0, node_crypto_1.createHash)('sha256').update(JSON.stringify(p)).digest('hex');
/**
 * Two-person rule: a second, different, authorised person must approve; approval is bound to a payload hash,
 * expires, and is single-use (consumed by the executing service). Required for: identifier reveal, bank detail
 * changes, high-value disbursement, loan balance/terms changes, sensitive exports, privileged role grants.
 */
let TwoPersonService = class TwoPersonService {
    prisma;
    audit;
    constructor(prisma, audit) {
        this.prisma = prisma;
        this.audit = audit;
    }
    async request(auth, a, tx) {
        const db = tx ?? this.prisma;
        const open = await db.twoPersonRequest.findFirst({ where: { action: a.action, resourceType: a.resourceType, resourceId: a.resourceId, requesterId: auth.user.id, status: 'PENDING', expiresAt: { gt: new Date() } } });
        if (open)
            return open;
        const r = await db.twoPersonRequest.create({ data: { action: a.action, resourceType: a.resourceType, resourceId: a.resourceId, requesterId: auth.user.id, payload: a.payload, payloadHash: hashPayload(a.payload), expiresAt: new Date(Date.now() + (a.ttlMinutes ?? 60) * 60_000) } });
        await this.audit.record({ event: 'TWO_PERSON_REQUESTED', ...this.audit.fromAuth(auth), resource: a.resourceType, resourceId: a.resourceId, action: a.action, details: { requestId: r.id } }, tx);
        return r;
    }
    /** `approvePermission` is the permission the approver must hold for that action type. */
    async decide(auth, id, approve, approvePermission, comment) {
        const r = await this.prisma.twoPersonRequest.findUnique({ where: { id } });
        if (!r)
            throw (0, http_1.notFound)('Approval request');
        if (r.status !== 'PENDING' || r.expiresAt < new Date())
            throw new http_1.DomainError('REQUEST_CLOSED', 'This request is no longer open', 409);
        if (r.requesterId === auth.user.id)
            throw (0, http_1.forbidden)('You cannot approve your own request', 'TWO_PERSON_SELF_APPROVAL');
        if (!auth.permissions.has(approvePermission))
            throw (0, http_1.forbidden)(`Approver needs ${approvePermission}`);
        const upd = await this.prisma.twoPersonRequest.update({ where: { id }, data: { status: approve ? 'APPROVED' : 'REJECTED', approverId: auth.user.id, decidedAt: new Date(), comment } });
        await this.audit.record({ event: approve ? 'TWO_PERSON_APPROVED' : 'TWO_PERSON_REJECTED', ...this.audit.fromAuth(auth), resource: r.resourceType, resourceId: r.resourceId, action: r.action, details: { requestId: id, requesterId: r.requesterId } });
        return upd;
    }
    /** Single-use: marks CONSUMED. The payload hash must match what was approved. */
    async consume(requesterId, action, resourceType, resourceId, payload, tx) {
        const db = tx ?? this.prisma;
        const r = await db.twoPersonRequest.findFirst({ where: { action, resourceType, resourceId, requesterId, status: 'APPROVED', expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
        if (!r)
            throw new http_1.DomainError('TWO_PERSON_REQUIRED', 'This action needs approval from a second authorised person', 403, { action });
        if (r.payloadHash !== hashPayload(payload))
            throw new http_1.DomainError('TWO_PERSON_MISMATCH', 'The approved request does not match this action', 403);
        await db.twoPersonRequest.update({ where: { id: r.id }, data: { status: 'CONSUMED', consumedAt: new Date() } });
        return r.id;
    }
    pending(approverId, action) {
        return this.prisma.twoPersonRequest.findMany({ where: { status: 'PENDING', expiresAt: { gt: new Date() }, requesterId: { not: approverId }, ...(action ? { action } : {}) }, orderBy: { createdAt: 'asc' }, take: 100 });
    }
};
exports.TwoPersonService = TwoPersonService;
exports.TwoPersonService = TwoPersonService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService])
], TwoPersonService);
//# sourceMappingURL=two-person.service.js.map