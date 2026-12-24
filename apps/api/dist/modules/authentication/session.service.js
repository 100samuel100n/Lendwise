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
exports.SessionService = exports.sha = void 0;
const geo_1 = require("../../common/geo");
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const config_1 = require("../../config/config");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const sha = (s) => (0, node_crypto_1.createHash)('sha256').update(s).digest('hex');
exports.sha = sha;
/**
 * Server-side opaque sessions (not self-contained JWTs): instantly revocable, bound to device/IP context,
 * idle + absolute timeouts, httpOnly + Secure + SameSite=Strict cookie, double-submit CSRF token.
 */
let SessionService = class SessionService {
    prisma;
    cfg;
    constructor(prisma, cfg) {
        this.prisma = prisma;
        this.cfg = cfg;
    }
    cookieNames(a) {
        const p = this.cfg.COOKIE_PREFIX;
        return a === 'STAFF' ? { sid: `${p}staff_sid`, csrf: `${p}staff_csrf` } : { sid: `${p}cust_sid`, csrf: `${p}cust_csrf` };
    }
    limits(a) {
        return a === 'STAFF'
            ? { idleMs: this.cfg.STAFF_SESSION_IDLE_MIN * 60_000, absMs: this.cfg.STAFF_SESSION_MAX_HOURS * 3_600_000 }
            : { idleMs: this.cfg.CUSTOMER_SESSION_IDLE_MIN * 60_000, absMs: this.cfg.CUSTOMER_SESSION_MAX_HOURS * 3_600_000 };
    }
    async create(userId, audience, meta, opts) {
        const token = (0, envelope_1.randomToken)(32);
        const csrf = (0, envelope_1.randomToken)(24);
        const { idleMs, absMs } = this.limits(audience);
        const now = Date.now();
        const s = await this.prisma.session.create({
            data: {
                userId, audience, tokenHash: (0, exports.sha)(token), csrfHash: (0, exports.sha)(csrf), deviceHash: meta.deviceHash, userAgent: meta.userAgent, ip: meta.ip, geoCountry: meta.geoCountry, geo: (0, geo_1.geoJson)(meta),
                mfaVerifiedAt: opts.mfaVerified ? new Date() : null, stepUpAt: opts.mfaVerified ? new Date() : null, stepUpMethod: opts.stepUp?.method ?? null, breakGlass: !!opts.breakGlass,
                idleExpiresAt: new Date(now + idleMs), expiresAt: new Date(now + absMs),
            },
        });
        return { token, csrf, session: s };
    }
    setCookies(res, a, token, csrf, expiresAt) {
        const n = this.cookieNames(a);
        const base = { secure: this.cfg.APP_ENV !== 'development', sameSite: 'strict', path: '/', domain: this.cfg.COOKIE_PREFIX.startsWith('__Host-') ? undefined : this.cfg.COOKIE_DOMAIN, expires: expiresAt };
        res.cookie(n.sid, token, { ...base, httpOnly: true });
        res.cookie(n.csrf, csrf, { ...base, httpOnly: false }); // readable by the SPA to echo in x-csrf-token
    }
    clearCookies(res, a) {
        const n = this.cookieNames(a);
        res.clearCookie(n.sid, { path: '/' });
        res.clearCookie(n.csrf, { path: '/' });
    }
    async resolve(token, audience) {
        const s = await this.prisma.session.findUnique({ where: { tokenHash: (0, exports.sha)(token) } });
        if (!s || s.audience !== audience || s.revokedAt)
            return null;
        const now = new Date();
        if (s.expiresAt < now || s.idleExpiresAt < now) {
            await this.prisma.session.update({ where: { id: s.id }, data: { revokedAt: now, revokeReason: 'EXPIRED' } }).catch(() => undefined);
            return null;
        }
        if (now.getTime() - s.lastSeenAt.getTime() > 30_000) {
            const { idleMs } = this.limits(audience);
            await this.prisma.session.update({ where: { id: s.id }, data: { lastSeenAt: now, idleExpiresAt: new Date(Math.min(now.getTime() + idleMs, s.expiresAt.getTime())) } });
        }
        return s;
    }
    /** Read-only check used by the public site to show "Go to your dashboard". Never extends or revokes a session. */
    async peek(token, audience) {
        const s = await this.prisma.session.findUnique({ where: { tokenHash: (0, exports.sha)(token) }, select: { audience: true, revokedAt: true, expiresAt: true, idleExpiresAt: true, userId: true } });
        const now = new Date();
        if (!s || s.audience !== audience || s.revokedAt || s.expiresAt < now || s.idleExpiresAt < now)
            return null;
        return s;
    }
    markStepUp(id, method) {
        return this.prisma.session.update({ where: { id }, data: { stepUpAt: new Date(), stepUpMethod: method } });
    }
    revoke(id, reason) {
        return this.prisma.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: reason } });
    }
    revokeAll(userId, reason, exceptId) {
        return this.prisma.session.updateMany({ where: { userId, revokedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) }, data: { revokedAt: new Date(), revokeReason: reason } });
    }
    list(userId) {
        return this.prisma.session.findMany({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: 'desc' }, select: { id: true, ip: true, geoCountry: true, userAgent: true, createdAt: true, lastSeenAt: true } });
    }
};
exports.SessionService = SessionService;
exports.SessionService = SessionService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, Object])
], SessionService);
//# sourceMappingURL=session.service.js.map