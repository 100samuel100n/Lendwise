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
exports.BusinessKybService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const http_1 = require("../../common/http");
/** Owners at or above this share must be identified and verified individually (common AML/UBO threshold; confirm per country with compliance). */
const UBO_THRESHOLD_PCT = 25;
/**
 * Business verification (KYB) and beneficial-ownership (UBO) review. The service computes an AUTOMATED CHECKLIST so reviewers see
 * exactly what is missing; the verdict itself is always a human decision by someone holding `business:verify`.
 */
let BusinessKybService = class BusinessKybService {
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
    checklist(b) {
        const members = b.members ?? [];
        const owners = members.filter((m) => m.ownershipPct !== null && (0, http_1.dec)(m.ownershipPct) > 0);
        const material = owners.filter((m) => (0, http_1.dec)(m.ownershipPct) >= UBO_THRESHOLD_PCT);
        const declared = owners.reduce((t, m) => t + (0, http_1.dec)(m.ownershipPct), 0);
        const checks = [
            { key: 'REGISTRATION', ok: !!b.registrationNumber && !!b.legalName, detail: 'Legal name and registration number recorded' },
            { key: 'INCORPORATION', ok: !!b.incorporationDate, detail: 'Incorporation date recorded' },
            { key: 'DIRECTOR', ok: members.some((m) => m.role === 'DIRECTOR'), detail: 'At least one director identified' },
            { key: 'CONTROL_PERSON', ok: members.some((m) => m.isControlPerson), detail: 'A person with significant control is identified' },
            { key: 'OWNERSHIP_PLAUSIBLE', ok: declared <= 100.0001, detail: `Declared ownership totals ${declared.toFixed(2)}% (must not exceed 100%)` },
            { key: 'MATERIAL_OWNERS_LINKED', ok: material.every((m) => !!m.customerId), detail: `Every owner of ≥${UBO_THRESHOLD_PCT}% has an account linked for identity checks` },
            { key: 'MATERIAL_OWNERS_VERIFIED', ok: material.every((m) => m.verificationStatus === 'VERIFIED'), detail: `Every owner of ≥${UBO_THRESHOLD_PCT}% is identity-verified` },
            { key: 'CONTROL_VERIFIED', ok: members.filter((m) => m.isControlPerson).every((m) => m.verificationStatus === 'VERIFIED') && members.some((m) => m.isControlPerson), detail: 'Control persons are identity-verified' },
        ];
        return { checks, undeclaredOwnershipPct: Math.max(0, Math.round((100 - declared) * 100) / 100), canVerify: checks.every((c) => c.ok) };
    }
    async list(auth, q) {
        this.policy.assert(auth, 'business:read');
        const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
        const rows = await this.prisma.business.findMany({ where: { ...scope, ...(q.status ? { kybStatus: q.status } : {}), ...(q.country ? { country: q.country } : {}) }, include: { _count: { select: { members: true, applications: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
        return rows.map((b) => ({ id: b.id, legalName: b.legalName, registrationNumber: b.registrationNumber, country: b.country, kybStatus: b.kybStatus, members: b._count.members, applications: b._count.applications, createdAt: b.createdAt }));
    }
    async detail(auth, id) {
        const b = await this.prisma.business.findUnique({ where: { id }, include: { members: { include: { customer: { select: { legalFirstName: true, legalLastName: true } } } } } });
        if (!b)
            throw (0, http_1.notFound)('Business');
        this.policy.assert(auth, 'business:read', { country: b.country });
        return {
            id: b.id, legalName: b.legalName, tradingName: b.tradingName, registrationNumber: b.registrationNumber, country: b.country, region: b.region, legalForm: b.legalForm, incorporationDate: b.incorporationDate, industry: b.industry, kybStatus: b.kybStatus,
            members: b.members.map((m) => ({ id: m.id, role: m.role, ownershipPct: m.ownershipPct === null ? null : (0, http_1.dec)(m.ownershipPct), isControlPerson: m.isControlPerson, verificationStatus: m.verificationStatus, invitedEmail: m.invitedEmail, linked: !!m.customerId, name: m.customer ? `${m.customer.legalFirstName ?? ''} ${m.customer.legalLastName ?? ''}`.trim() : null, acceptedAt: m.acceptedAt })),
            review: this.checklist(b),
        };
    }
    async start(auth, meta, id) {
        const b = await this.prisma.business.findUnique({ where: { id } });
        if (!b)
            throw (0, http_1.notFound)('Business');
        this.policy.assert(auth, 'business:verify', { country: b.country });
        if (b.kybStatus === 'VERIFIED')
            return { ok: true };
        await this.prisma.business.update({ where: { id }, data: { kybStatus: 'PENDING' } });
        await this.audit.record({ event: 'KYB_STARTED', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    async decideMember(auth, meta, memberId, d) {
        const m = await this.prisma.businessMember.findUnique({ where: { id: memberId }, include: { business: true } });
        if (!m)
            throw (0, http_1.notFound)('Member');
        this.policy.assert(auth, 'business:verify', { country: m.business.country });
        if (d.decision === 'VERIFIED' && !m.customerId)
            throw new http_1.DomainError('NOT_LINKED', 'The person must have an account linked before they can be verified', 422);
        await this.prisma.businessMember.update({ where: { id: memberId }, data: { verificationStatus: d.decision } });
        await this.audit.record({ event: 'KYB_MEMBER_DECISION', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: m.businessId, action: 'UPDATE', reason: d.reason, details: { memberId, decision: d.decision } });
        return { ok: true };
    }
    async decide(auth, meta, id, d) {
        const b = await this.prisma.business.findUnique({ where: { id }, include: { members: true } });
        if (!b)
            throw (0, http_1.notFound)('Business');
        this.policy.assert(auth, 'business:verify', { country: b.country });
        if (!d.reason || d.reason.trim().length < 5)
            throw new http_1.DomainError('REASON_REQUIRED', 'A reason is required', 422);
        if (d.decision === 'VERIFIED') {
            const r = this.checklist(b);
            if (!r.canVerify)
                throw new http_1.DomainError('CHECKLIST_INCOMPLETE', 'The KYB checklist is incomplete', 422, { failing: r.checks.filter((c) => !c.ok).map((c) => c.key) });
        }
        await this.prisma.business.update({ where: { id }, data: { kybStatus: d.decision } });
        await this.audit.record({ event: 'KYB_DECISION', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: id, action: 'UPDATE', reason: d.reason, details: { decision: d.decision } });
        const creator = await this.prisma.customerProfile.findFirst({ where: { id: b.createdBy }, select: { userId: true } }) ?? await this.prisma.customerProfile.findFirst({ where: { userId: b.createdBy }, select: { userId: true } });
        if (creator)
            await this.notify.send({ event: 'KYB_UPDATE', userId: creator.userId });
        return { ok: true };
    }
};
exports.BusinessKybService = BusinessKybService;
exports.BusinessKybService = BusinessKybService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService])
], BusinessKybService);
//# sourceMappingURL=business-kyb.service.js.map