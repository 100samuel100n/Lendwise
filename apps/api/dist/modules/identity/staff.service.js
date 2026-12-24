"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.StaffService = exports.PRIVILEGED_ROLES = void 0;
const common_1 = require("@nestjs/common");
const argon2 = __importStar(require("argon2"));
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const two_person_service_1 = require("../authorization/two-person.service");
const auth_service_1 = require("../authentication/auth.service");
const session_service_1 = require("../authentication/session.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
exports.PRIVILEGED_ROLES = ['SUPER_ADMIN', 'LENDING_ADMIN', 'FINANCE_OFFICER', 'COMPLIANCE_OFFICER', 'SENIOR_UNDERWRITER', 'RISK_MANAGER'];
let StaffService = class StaffService {
    prisma;
    audit;
    policy;
    twoPerson;
    auth;
    sessions;
    constructor(prisma, audit, policy, twoPerson, auth, sessions) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.twoPerson = twoPerson;
        this.auth = auth;
        this.sessions = sessions;
    }
    list(q) {
        return this.prisma.staffProfile.findMany({ where: { ...(q.status ? { status: q.status } : {}), ...(q.role ? { roles: { some: { role: q.role, revokedAt: null } } } : {}) }, include: { user: { select: { email: true, lastLoginAt: true, mfaEnrolledAt: true, status: true } }, roles: { where: { revokedAt: null }, select: { role: true, grantedAt: true } } }, orderBy: { fullName: 'asc' }, take: 200 });
    }
    /** Create staff. Privileged roles require a prior approved two-person request; the new person must enrol MFA at first login. */
    async create(actor, dto, meta) {
        const bad = this.policy.validateRoleSet(dto.roles);
        if (bad)
            throw new http_1.DomainError('INVALID_ROLE_SET', bad, 422);
        if (await this.prisma.user.findUnique({ where: { email: dto.email } }))
            throw (0, http_1.conflict)('EMAIL_EXISTS', 'A user with this email already exists');
        const privileged = dto.roles.filter((r) => exports.PRIVILEGED_ROLES.includes(r));
        const payload = { email: dto.email, roles: dto.roles, countries: dto.countries };
        if (privileged.length && !actor.roles.includes('SUPER_ADMIN')) {
            try {
                await this.twoPerson.consume(actor.user.id, 'PRIVILEGED_ROLE_GRANT', 'staff', dto.email, payload);
            }
            catch (e) {
                if (e.code !== 'TWO_PERSON_REQUIRED')
                    throw e;
                const r = await this.twoPerson.request(actor, { action: 'PRIVILEGED_ROLE_GRANT', resourceType: 'staff', resourceId: dto.email, payload });
                return { pendingApproval: true, approvalRequestId: r.id };
            }
        }
        const hash = await argon2.hash((0, envelope_1.randomToken)(32), { type: argon2.argon2id });
        const user = await this.prisma.user.create({
            data: { type: 'STAFF', email: dto.email, status: 'ACTIVE', emailVerifiedAt: new Date(), mfaRequired: true, country: dto.countries[0] === '*' ? null : dto.countries[0], password: { create: { hash, history: [hash] } },
                staffProfile: { create: { fullName: dto.fullName, department: dto.department, managerId: dto.managerId, countries: dto.countries, specialisms: dto.specialisms ?? [], roles: { create: dto.roles.map((role) => ({ role, grantedBy: actor.user.id })) } } } },
        });
        await this.audit.record({ event: 'STAFF_CREATED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: user.id, action: 'CREATE', details: { roles: dto.roles, countries: dto.countries } });
        await this.auth.requestReset(dto.email); // sets initial password via emailed link
        return { id: user.id, pendingApproval: false };
    }
    async grantRole(actor, userId, role, meta) {
        const s = await this.prisma.staffProfile.findUnique({ where: { userId }, include: { roles: { where: { revokedAt: null } } } });
        if (!s)
            throw (0, http_1.notFound)('Staff member');
        const next = [...new Set([...s.roles.map((r) => r.role), role])];
        const bad = this.policy.validateRoleSet(next);
        if (bad)
            throw new http_1.DomainError('INVALID_ROLE_SET', bad, 422);
        if (exports.PRIVILEGED_ROLES.includes(role) && !actor.roles.includes('SUPER_ADMIN')) {
            const payload = { userId, role };
            try {
                await this.twoPerson.consume(actor.user.id, 'PRIVILEGED_ROLE_GRANT', 'staff', userId, payload);
            }
            catch (e) {
                if (e.code !== 'TWO_PERSON_REQUIRED')
                    throw e;
                const r = await this.twoPerson.request(actor, { action: 'PRIVILEGED_ROLE_GRANT', resourceType: 'staff', resourceId: userId, payload });
                return { pendingApproval: true, approvalRequestId: r.id };
            }
        }
        await this.prisma.staffRoleAssignment.create({ data: { userId, role, grantedBy: actor.user.id } });
        await this.sessions.revokeAll(userId, 'ROLE_CHANGED');
        await this.audit.record({ event: 'STAFF_ROLE_GRANTED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { role } });
        return { pendingApproval: false };
    }
    async revokeRole(actor, userId, role, meta) {
        await this.prisma.staffRoleAssignment.updateMany({ where: { userId, role, revokedAt: null }, data: { revokedAt: new Date() } });
        await this.sessions.revokeAll(userId, 'ROLE_CHANGED');
        await this.audit.record({ event: 'STAFF_ROLE_REVOKED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { role } });
    }
    async updateScope(actor, userId, data, meta) {
        await this.prisma.staffProfile.update({ where: { userId }, data });
        await this.audit.record({ event: 'STAFF_SCOPE_CHANGED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: data });
    }
    /** Immediate offboarding: no residual access (sessions, passkeys/TOTP, roles all revoked). */
    async offboard(actor, userId, reason, meta) {
        if (userId === actor.user.id)
            throw new http_1.DomainError('INVALID', 'You cannot offboard yourself', 422);
        await this.prisma.$transaction([
            this.prisma.user.update({ where: { id: userId }, data: { status: 'DISABLED' } }),
            this.prisma.staffProfile.update({ where: { userId }, data: { status: 'OFFBOARDED', employmentEndedAt: new Date() } }),
            this.prisma.staffRoleAssignment.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
            this.prisma.mfaDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
            this.prisma.breakGlassSession.updateMany({ where: { staffUserId: userId, endedAt: null }, data: { endedAt: new Date() } }),
        ]);
        await this.sessions.revokeAll(userId, 'OFFBOARDED');
        await this.audit.record({ event: 'STAFF_OFFBOARDED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', reason });
    }
    // ---------- break-glass ----------
    async startBreakGlass(actor, dto, meta) {
        const bg = await this.prisma.breakGlassSession.create({ data: { staffUserId: actor.user.id, reason: dto.reason, incidentRef: dto.incidentRef, scope: { permissions: dto.permissions }, expiresAt: new Date(Date.now() + 30 * 60_000) } });
        await this.audit.record({ event: 'BREAK_GLASS_STARTED', ...this.audit.fromAuth(actor, meta), resource: 'break_glass', resourceId: bg.id, action: 'CREATE', reason: dto.reason, details: { incidentRef: dto.incidentRef, permissions: dto.permissions } });
        return { id: bg.id, expiresAt: bg.expiresAt };
    }
    endBreakGlass(actor, id) {
        return this.prisma.breakGlassSession.updateMany({ where: { id, staffUserId: actor.user.id, endedAt: null }, data: { endedAt: new Date() } });
    }
    breakGlassSessions() { return this.prisma.breakGlassSession.findMany({ orderBy: { startedAt: 'desc' }, take: 100 }); }
    async reviewBreakGlass(actor, id, outcome, meta) {
        const bg = await this.prisma.breakGlassSession.findUnique({ where: { id } });
        if (!bg)
            throw (0, http_1.notFound)('Break-glass session');
        if (bg.staffUserId === actor.user.id)
            throw new http_1.DomainError('SELF_REVIEW', 'You cannot review your own emergency access', 403);
        await this.prisma.breakGlassSession.update({ where: { id }, data: { reviewedBy: actor.user.id, reviewedAt: new Date(), reviewOutcome: outcome } });
        await this.audit.record({ event: 'BREAK_GLASS_REVIEWED', ...this.audit.fromAuth(actor, meta), resource: 'break_glass', resourceId: id, action: 'UPDATE', details: { outcome } });
    }
    // ---------- periodic access reviews ----------
    async startAccessReview(actor, name, dueInDays) {
        const staff = await this.prisma.staffProfile.findMany({ where: { status: 'ACTIVE' }, include: { roles: { where: { revokedAt: null } } } });
        const rv = await this.prisma.accessReview.create({ data: { name, startedBy: actor.user.id, dueAt: new Date(Date.now() + dueInDays * 86_400_000), items: { create: staff.map((s) => ({ staffUserId: s.userId, roles: s.roles.map((r) => r.role) })) } } });
        await this.audit.record({ event: 'ACCESS_REVIEW_STARTED', ...this.audit.fromAuth(actor), resource: 'access_review', resourceId: rv.id, action: 'CREATE' });
        return rv;
    }
    accessReviews() { return this.prisma.accessReview.findMany({ orderBy: { createdAt: 'desc' }, include: { items: true }, take: 20 }); }
    async decideReviewItem(actor, itemId, decision, comment) {
        const item = await this.prisma.accessReviewItem.findUnique({ where: { id: itemId } });
        if (!item)
            throw (0, http_1.notFound)('Review item');
        if (item.staffUserId === actor.user.id)
            throw new http_1.DomainError('SELF_REVIEW', 'You cannot certify your own access', 403);
        await this.prisma.accessReviewItem.update({ where: { id: itemId }, data: { decision, reviewerId: actor.user.id, decidedAt: new Date(), comment } });
        if (decision === 'REVOKED') {
            await this.prisma.staffRoleAssignment.updateMany({ where: { userId: item.staffUserId, revokedAt: null }, data: { revokedAt: new Date() } });
            await this.sessions.revokeAll(item.staffUserId, 'ACCESS_REVIEW_REVOKED');
        }
        await this.prisma.staffProfile.update({ where: { userId: item.staffUserId }, data: { lastAccessReviewAt: new Date() } });
        await this.audit.record({ event: 'ACCESS_REVIEW_DECISION', ...this.audit.fromAuth(actor), resource: 'staff', resourceId: item.staffUserId, action: 'UPDATE', details: { decision } });
    }
};
exports.StaffService = StaffService;
exports.StaffService = StaffService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, two_person_service_1.TwoPersonService, auth_service_1.AuthService, session_service_1.SessionService])
], StaffService);
//# sourceMappingURL=staff.service.js.map