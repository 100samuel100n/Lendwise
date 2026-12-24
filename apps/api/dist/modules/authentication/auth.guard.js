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
exports.PermissionsGuard = exports.AuthGuard = exports.BREAK_GLASS_ALLOWED = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const node_crypto_1 = require("node:crypto");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const session_service_1 = require("./session.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const policy_service_1 = require("../authorization/policy.service");
const config_1 = require("../../config/config");
const envelope_1 = require("../../infrastructure/encryption/envelope");
exports.BREAK_GLASS_ALLOWED = ['customer:read', 'application:read', 'loan:read', 'payment:read', 'ledger:read', 'document:read', 'verification:read', 'audit:read'];
let AuthGuard = class AuthGuard {
    reflector;
    sessions;
    prisma;
    policy;
    cfg;
    constructor(reflector, sessions, prisma, policy, cfg) {
        this.reflector = reflector;
        this.sessions = sessions;
        this.prisma = prisma;
        this.policy = policy;
        this.cfg = cfg;
    }
    async canActivate(ctx) {
        const req = ctx.switchToHttp().getRequest();
        req.requestId = req.headers['x-request-id'] || (0, node_crypto_1.randomUUID)();
        const isPublic = this.reflector.getAllAndOverride(decorators_1.IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
        if (isPublic)
            return true;
        const audience = this.reflector.getAllAndOverride(decorators_1.AUDIENCE, [ctx.getHandler(), ctx.getClass()]) ?? (req.path.includes('/admin/') ? 'STAFF' : 'CUSTOMER');
        const names = this.sessions.cookieNames(audience);
        const token = req.cookies?.[names.sid];
        if (!token)
            throw new http_1.DomainError('UNAUTHENTICATED', 'Please sign in', 401);
        const s = await this.sessions.resolve(token, audience);
        if (!s)
            throw new http_1.DomainError('SESSION_EXPIRED', 'Your session has expired. Please sign in again.', 401);
        if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
            const csrf = req.headers['x-csrf-token'];
            if (typeof csrf !== 'string' || !(0, envelope_1.safeEqual)((0, session_service_1.sha)(csrf), s.csrfHash))
                throw new http_1.DomainError('CSRF_FAILED', 'Request could not be verified. Refresh and try again.', 403);
        }
        const user = await this.prisma.user.findUnique({ where: { id: s.userId }, include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } }, customerProfile: { select: { id: true } } } });
        // A session whose user no longer exists (e.g. the database was reset) is simply an expired session.
        if (!user)
            throw new http_1.DomainError('SESSION_EXPIRED', 'Your session has expired. Please sign in again.', 401);
        if (user.status !== 'ACTIVE')
            throw new http_1.DomainError('ACCOUNT_DISABLED', `Your account status is ${user.status}; it must be ACTIVE.`, 403);
        if (audience === 'STAFF') {
            // ANY active staff member may enter the console. Roles/levels only decide what they can DO once inside (see permissions below).
            if (user.type !== 'STAFF')
                throw new http_1.DomainError('NOT_STAFF', 'This account is not a staff account.', 403);
            if (!user.staffProfile)
                throw new http_1.DomainError('STAFF_PROFILE_MISSING', 'This staff account has no staff profile.', 403);
            if (user.staffProfile.status !== 'ACTIVE')
                throw new http_1.DomainError('STAFF_INACTIVE', `Your staff profile status is ${user.staffProfile.status}; it must be ACTIVE.`, 403);
        }
        const roles = (user.staffProfile?.roles.map((r) => r.role) ?? []);
        let permissions = this.policy.permissionsFor(roles);
        let staffScope = user.staffProfile ? { countries: user.staffProfile.countries, specialisms: user.staffProfile.specialisms, fullName: user.staffProfile.fullName } : undefined;
        if (audience === 'STAFF') {
            // Break-glass: time-boxed, READ-ONLY emergency widening; separately alerted and reviewed afterwards
            const bg = await this.prisma.breakGlassSession.findFirst({ where: { staffUserId: user.id, endedAt: null, expiresAt: { gt: new Date() } } });
            if (bg) {
                permissions = new Set([...permissions, ...(bg.scope?.permissions ?? []).filter((x) => exports.BREAK_GLASS_ALLOWED.includes(x))]);
                if (staffScope)
                    staffScope = { ...staffScope, countries: ['*'] };
            }
        }
        req.auth = {
            user: { id: user.id, type: user.type, email: user.email, country: user.country },
            session: { id: s.id, mfaVerifiedAt: s.mfaVerifiedAt, stepUpAt: s.stepUpAt, breakGlass: s.breakGlass, ip: s.ip, deviceHash: s.deviceHash },
            roles, permissions, staff: staffScope,
            customerId: user.customerProfile?.id,
        };
        return true;
    }
};
exports.AuthGuard = AuthGuard;
exports.AuthGuard = AuthGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [core_1.Reflector, session_service_1.SessionService, prisma_service_1.PrismaService, policy_service_1.PolicyService, Object])
], AuthGuard);
let PermissionsGuard = class PermissionsGuard {
    reflector;
    cfg;
    constructor(reflector, cfg) {
        this.reflector = reflector;
        this.cfg = cfg;
    }
    canActivate(ctx) {
        const req = ctx.switchToHttp().getRequest();
        if (this.reflector.getAllAndOverride(decorators_1.IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]))
            return true;
        const auth = req.auth;
        if (!auth)
            throw new http_1.DomainError('UNAUTHENTICATED', 'Please sign in', 401);
        const audience = this.reflector.getAllAndOverride(decorators_1.AUDIENCE, [ctx.getHandler(), ctx.getClass()]);
        if (audience && auth.user.type !== audience)
            throw (0, http_1.forbidden)('Wrong account type for this resource');
        const all = this.reflector.getAllAndOverride(decorators_1.PERMS, [ctx.getHandler(), ctx.getClass()]);
        if (all?.length)
            for (const p of all)
                if (!auth.permissions.has(p))
                    throw (0, http_1.forbidden)(`Missing permission: ${p}`);
        const any = this.reflector.getAllAndOverride(decorators_1.ANY_PERMS, [ctx.getHandler(), ctx.getClass()]);
        if (any?.length && !any.some((p) => auth.permissions.has(p)))
            throw (0, http_1.forbidden)('Missing permission');
        const stepUp = this.reflector.getAllAndOverride(decorators_1.STEP_UP, [ctx.getHandler(), ctx.getClass()]);
        if (stepUp) {
            const maxAge = (typeof stepUp === 'number' ? stepUp : this.cfg.STEP_UP_MAX_AGE_SEC) * 1000;
            if (!auth.session.stepUpAt || Date.now() - auth.session.stepUpAt.getTime() > maxAge) {
                throw new http_1.DomainError('STEP_UP_REQUIRED', 'Please confirm it is you to continue', 403, { maxAgeSec: maxAge / 1000 });
            }
        }
        return true;
    }
};
exports.PermissionsGuard = PermissionsGuard;
exports.PermissionsGuard = PermissionsGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [core_1.Reflector, Object])
], PermissionsGuard);
//# sourceMappingURL=auth.guard.js.map