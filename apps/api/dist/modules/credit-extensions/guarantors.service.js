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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GuarantorsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const config_1 = require("../../config/config");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const http_1 = require("../../common/http");
const EDITABLE = ['DRAFT', 'AWAITING_DOCUMENTS', 'AWAITING_VERIFICATION', 'UNDER_REVIEW', 'REFERRED'];
/** Guarantor lifecycle: INVITED → CONSENTED (guarantor signs in and agrees) → VERIFIED (staff verify identity) → RELEASED (loan closed). */
let GuarantorsService = class GuarantorsService {
    prisma;
    audit;
    policy;
    notify;
    cfg;
    constructor(prisma, audit, policy, notify, cfg) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
        this.cfg = cfg;
    }
    view(g) {
        return { id: g.id, applicationId: g.applicationId, fullName: g.fullName, email: g.email, relationship: g.relationship, status: g.status, guaranteeLimitMinor: g.guaranteeLimitMinor === null ? null : (0, http_1.num)(g.guaranteeLimitMinor), consentedAt: g.consentedAt, verifiedAt: g.verifiedAt, createdAt: g.createdAt };
    }
    // ---------------------------------------------------------------- applicant
    async list(customerId, applicationId) {
        const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        return (await this.prisma.guarantor.findMany({ where: { applicationId }, orderBy: { createdAt: 'asc' } })).map((g) => this.view(g));
    }
    async invite(customerId, applicationId, d) {
        const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId }, include: { customer: { include: { user: { select: { email: true } } } } } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        if (!EDITABLE.includes(app.status))
            throw new http_1.DomainError('NOT_EDITABLE', 'Guarantors can no longer be changed for this application', 422);
        const email = d.email.trim().toLowerCase();
        if (email === app.customer?.user?.email?.toLowerCase())
            throw new http_1.DomainError('SELF_GUARANTEE', 'You cannot guarantee your own loan', 422);
        if (await this.prisma.guarantor.count({ where: { applicationId, email, status: { notIn: ['DECLINED', 'RELEASED'] } } }))
            throw new http_1.DomainError('DUPLICATE', 'That person has already been invited', 409);
        if ((await this.prisma.guarantor.count({ where: { applicationId, status: { notIn: ['DECLINED', 'RELEASED'] } } })) >= 4)
            throw new http_1.DomainError('TOO_MANY', 'A maximum of 4 guarantors per application', 422);
        const token = (0, envelope_1.randomToken)(24);
        const g = await this.prisma.guarantor.create({ data: { applicationId, fullName: d.fullName.trim(), email, relationship: d.relationship, guaranteeLimitMinor: d.guaranteeLimitMinor !== undefined ? BigInt(d.guaranteeLimitMinor) : null, inviteTokenHash: (0, envelope_1.sha256Hex)(token), inviteExpiresAt: new Date(Date.now() + 14 * 86_400_000) } });
        await this.notify.sendDirect('GUARANTOR_INVITE', email, { link: `${this.cfg.PUBLIC_WEB_URL}/portal/guarantee?token=${token}` });
        await this.audit.record({ event: 'GUARANTOR_INVITED', actorType: 'CUSTOMER', customerId, resource: 'application', resourceId: applicationId, action: 'CREATE', details: { guarantorId: g.id } });
        return this.view(g);
    }
    async remove(customerId, id) {
        const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: true } });
        if (!g || g.application.customerId !== customerId)
            throw (0, http_1.notFound)('Guarantor');
        if (!['INVITED', 'CONSENTED'].includes(g.status))
            throw new http_1.DomainError('NOT_REMOVABLE', 'This guarantor can no longer be removed', 422);
        await this.prisma.guarantor.update({ where: { id }, data: { status: 'DECLINED', inviteTokenHash: null } });
        await this.audit.record({ event: 'GUARANTOR_REMOVED', actorType: 'CUSTOMER', customerId, resource: 'guarantor', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    // ---------------------------------------------------------------- guarantor
    async myGuarantees(customerId) {
        const rows = await this.prisma.guarantor.findMany({ where: { customerId }, include: { application: { select: { reference: true, amountMinor: true, currency: true, status: true } } }, orderBy: { createdAt: 'desc' } });
        return rows.map((g) => ({ ...this.view(g), application: { reference: g.application.reference, amountMinor: (0, http_1.num)(g.application.amountMinor), currency: g.application.currency, status: g.application.status } }));
    }
    /** What the invitee sees BEFORE agreeing (no applicant personal data beyond what is needed). */
    async inviteSummary(auth, token) {
        const g = await this.byToken(token);
        this.assertInvitee(auth, g.email);
        return { id: g.id, applicationReference: g.application.reference, amountMinor: (0, http_1.num)(g.application.amountMinor), currency: g.application.currency, termPeriods: g.application.termPeriods, guaranteeLimitMinor: g.guaranteeLimitMinor === null ? null : (0, http_1.num)(g.guaranteeLimitMinor) };
    }
    async accept(auth, meta, token) {
        const g = await this.byToken(token);
        this.assertInvitee(auth, g.email);
        if (g.application.customerId === auth.customerId)
            throw new http_1.DomainError('SELF_GUARANTEE', 'You cannot guarantee your own loan', 422);
        await this.prisma.guarantor.update({ where: { id: g.id }, data: { customerId: auth.customerId, status: 'CONSENTED', consentedAt: new Date(), inviteTokenHash: null } });
        await this.audit.record({ event: 'GUARANTOR_CONSENTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'guarantor', resourceId: g.id, action: 'UPDATE' });
        return { ok: true };
    }
    async decline(auth, meta, token) {
        const g = await this.byToken(token);
        this.assertInvitee(auth, g.email);
        await this.prisma.guarantor.update({ where: { id: g.id }, data: { status: 'DECLINED', inviteTokenHash: null } });
        await this.audit.record({ event: 'GUARANTOR_DECLINED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: g.id, action: 'UPDATE' });
        return { ok: true };
    }
    async byToken(token) {
        const g = await this.prisma.guarantor.findUnique({ where: { inviteTokenHash: (0, envelope_1.sha256Hex)(token) }, include: { application: true } });
        if (!g || g.status !== 'INVITED' || !g.inviteExpiresAt || g.inviteExpiresAt < new Date())
            throw new http_1.DomainError('INVITE_INVALID', 'This invitation is invalid or has expired', 422);
        return g;
    }
    /** The invitation is bound to the invited e-mail address: only the account holding that address can accept. */
    assertInvitee(auth, invitedEmail) {
        if (auth.user.email.toLowerCase() !== invitedEmail.toLowerCase())
            throw (0, http_1.forbidden)('Sign in with the email address that received the invitation', 'WRONG_ACCOUNT');
    }
    // ---------------------------------------------------------------- staff
    async forApplication(auth, applicationId) {
        const app = await this.prisma.application.findUnique({ where: { id: applicationId } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        this.policy.assert(auth, 'application:read', { country: app.country });
        return (await this.prisma.guarantor.findMany({ where: { applicationId }, orderBy: { createdAt: 'asc' } })).map((g) => this.view(g));
    }
    async verify(auth, meta, id, note) {
        const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: true } });
        if (!g)
            throw (0, http_1.notFound)('Guarantor');
        this.policy.assert(auth, 'verification:decide', { country: g.application.country });
        if (g.status !== 'CONSENTED')
            throw new http_1.DomainError('NOT_CONSENTED', 'The guarantor must consent before verification', 422);
        await this.prisma.guarantor.update({ where: { id }, data: { status: 'VERIFIED', verifiedAt: new Date(), verifiedBy: auth.user.id } });
        await this.audit.record({ event: 'GUARANTOR_VERIFIED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: id, action: 'UPDATE', reason: note });
        return { ok: true };
    }
    async release(auth, meta, id, reason) {
        const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: { include: { loan: true } } } });
        if (!g)
            throw (0, http_1.notFound)('Guarantor');
        this.policy.assert(auth, 'loan:modify_terms', { country: g.application.country });
        if (g.application.loan && !['CLOSED', 'REFINANCED', 'RECOVERED'].includes(g.application.loan.status))
            throw new http_1.DomainError('LOAN_OPEN', 'A guarantor can only be released once the loan is closed (or by a documented legal release)', 422);
        await this.prisma.guarantor.update({ where: { id }, data: { status: 'RELEASED', releasedAt: new Date() } });
        await this.audit.record({ event: 'GUARANTOR_RELEASED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: id, action: 'UPDATE', reason });
        return { ok: true };
    }
};
exports.GuarantorsService = GuarantorsService;
exports.GuarantorsService = GuarantorsService = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService, Object])
], GuarantorsService);
//# sourceMappingURL=guarantors.service.js.map