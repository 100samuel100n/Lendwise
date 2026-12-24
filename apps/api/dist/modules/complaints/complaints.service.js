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
exports.ComplaintsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
let ComplaintsService = class ComplaintsService {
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
    async submit(customerId, userId, d) {
        const c = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
        const country = c.countryOfResidence ?? 'XX';
        const prof = (await this.prisma.complianceProfile.findMany({ where: { country, status: { in: ['ACTIVE', 'RESTRICTED'] } } })).find((x) => x.complaintProcess);
        const cp = prof?.complaintProcess ?? {};
        const ackDays = cp.ackDays ?? 5, resolveDays = cp.resolveDays ?? 30; // fallback clocks when no approved complaint process is configured
        const r = await this.prisma.complaint.create({ data: { reference: (0, envelope_1.referenceCode)('CMPL'), customerId, country, category: d.category, description: d.description, loanId: d.loanId, applicationId: d.applicationId, vulnerable: !!d.vulnerable || c.vulnerable, ackDueAt: new Date(Date.now() + ackDays * 86_400_000), resolveDueAt: new Date(Date.now() + resolveDays * 86_400_000), events: { create: { actorType: 'CUSTOMER', actorId: userId, kind: 'RECEIVED' } } } });
        await this.notify.send({ event: 'COMPLAINT_UPDATE', userId, vars: { reference: r.reference } });
        await this.audit.record({ event: 'COMPLAINT_RECEIVED', actorType: 'CUSTOMER', actorId: userId, customerId, resource: 'complaint', resourceId: r.id, action: 'CREATE', details: { category: d.category } });
        return { id: r.id, reference: r.reference, acknowledgeBy: r.ackDueAt, resolveBy: r.resolveDueAt };
    }
    mine(customerId) { return this.prisma.complaint.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, reference: true, category: true, status: true, createdAt: true, resolution: true, resolveDueAt: true } }); }
    async queue(auth, q) {
        this.policy.assert(auth, 'complaint:read');
        const p = (0, http_1.pageParams)(q);
        const rows = await this.prisma.complaint.findMany({ where: { status: q.status ?? { in: ['RECEIVED', 'ACKNOWLEDGED', 'INVESTIGATING', 'ESCALATED'] } }, orderBy: { resolveDueAt: 'asc' }, take: p.take, skip: p.skip });
        return rows.map((r) => ({ ...r, redressMinor: r.redressMinor === null ? null : Number(r.redressMinor), ackOverdue: !r.acknowledgedAt && r.ackDueAt < new Date(), resolveOverdue: r.resolveDueAt < new Date() && !['RESOLVED', 'CLOSED'].includes(r.status) }));
    }
    async detail(auth, id) { this.policy.assert(auth, 'complaint:read'); const c = await this.prisma.complaint.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } }); if (!c)
        throw (0, http_1.notFound)('Complaint'); return { ...c, redressMinor: c.redressMinor === null ? null : Number(c.redressMinor) }; }
    async act(auth, meta, id, d) {
        this.policy.assert(auth, 'complaint:manage');
        const c = await this.prisma.complaint.findUniqueOrThrow({ where: { id } });
        const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: c.customerId } });
        const data = {};
        if (d.action === 'ACKNOWLEDGE') {
            data.status = 'ACKNOWLEDGED';
            data.acknowledgedAt = new Date();
            data.investigatorId = c.investigatorId ?? auth.user.id;
        }
        if (d.action === 'ASSIGN') {
            data.investigatorId = auth.user.id;
            data.status = c.status === 'RECEIVED' ? 'INVESTIGATING' : c.status;
        }
        if (d.action === 'ESCALATE')
            data.status = 'ESCALATED';
        if (d.action === 'REFER_REGULATOR')
            data.regulatorReferred = true;
        if (d.action === 'RESOLVE') {
            if (!d.resolution || d.resolution.length < 10)
                throw new http_1.DomainError('RESOLUTION_REQUIRED', 'Record the resolution', 422);
            Object.assign(data, { status: 'RESOLVED', resolution: d.resolution, redressMinor: d.redressMinor !== undefined ? BigInt(d.redressMinor) : null, rootCause: d.rootCause, closedAt: new Date() });
        }
        await this.prisma.$transaction([this.prisma.complaint.update({ where: { id }, data }), this.prisma.complaintEvent.create({ data: { complaintId: id, actorType: 'STAFF', actorId: auth.user.id, kind: d.action, detail: d.note ?? d.resolution } })]);
        if (['ACKNOWLEDGE', 'RESOLVE'].includes(d.action))
            await this.notify.send({ event: 'COMPLAINT_UPDATE', userId: u.userId, vars: { reference: c.reference } });
        await this.audit.record({ event: 'COMPLAINT_ACTION', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'complaint', resourceId: id, action: d.action });
    }
    /** Root-cause analytics for management information. */
    async insights() {
        const byCat = await this.prisma.complaint.groupBy({ by: ['category', 'country'], _count: true });
        const root = await this.prisma.complaint.groupBy({ by: ['rootCause'], where: { rootCause: { not: null } }, _count: true });
        const overdue = await this.prisma.complaint.count({ where: { resolveDueAt: { lt: new Date() }, status: { notIn: ['RESOLVED', 'CLOSED'] } } });
        return { byCategory: byCat, rootCauses: root, overdue };
    }
};
exports.ComplaintsService = ComplaintsService;
exports.ComplaintsService = ComplaintsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService])
], ComplaintsService);
//# sourceMappingURL=complaints.service.js.map