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
exports.AuthController = void 0;
const common_1 = require("@nestjs/common");
const zod_1 = require("zod");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const auth_service_1 = require("./auth.service");
const mfa_service_1 = require("./mfa.service");
const session_service_1 = require("./session.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const VerifyEmailSchema = shared_1.VerifyCodeSchema.extend({ email: zod_1.z.string().email().toLowerCase() });
const EnrolFinish = zod_1.z.object({ enrollmentToken: zod_1.z.string().min(10), deviceId: zod_1.z.string().uuid(), code: zod_1.z.string().regex(/^\d{6}$/) });
const aud = (req) => (req.path.includes('/admin/') ? 'STAFF' : 'CUSTOMER');
/** Where each kind of account lands after signing in. The platform has ONE url: everyone starts at / (public) and is routed by role. */
const landing = (type) => (type === 'STAFF' ? '/admin' : '/portal/dashboard');
const audienceOf = (type) => (type === 'STAFF' ? 'STAFF' : 'CUSTOMER');
/**
 * One controller, two route prefixes. The unified sign-in flow (`POST /auth/sign-in` → `POST /auth/mfa/verify`) works out the
 * audience from the ACCOUNT TYPE, so a single login page serves customers and staff and the response says where to go next.
 * `/admin/auth/*` remains for explicit staff-only flows and is used by the API's own tests/tools.
 */
let AuthController = class AuthController {
    auth;
    mfa;
    sessions;
    prisma;
    audit;
    constructor(auth, mfa, sessions, prisma, audit) {
        this.auth = auth;
        this.mfa = mfa;
        this.sessions = sessions;
        this.prisma = prisma;
        this.audit = audit;
    }
    /** Public, read-only: lets the public site know whether a session exists and where its owner belongs. No personal data is returned. */
    async session(req) {
        for (const audience of ['STAFF', 'CUSTOMER']) {
            const token = req.cookies?.[this.sessions.cookieNames(audience).sid];
            if (token && (await this.sessions.peek(token, audience)))
                return { authenticated: true, audience, redirectTo: audience === 'STAFF' ? '/admin' : '/portal/dashboard' };
        }
        return { authenticated: false };
    }
    register(b, m) { return this.auth.register(b, m); }
    verifyEmail(b) { return this.auth.verifyEmail(b.email, b.code); }
    async login(b, req, res, m) {
        const r = await this.auth.login(b, aud(req), m);
        if (r.status === 'OK') {
            this.sessions.setCookies(res, aud(req), r.session.token, r.session.csrf, r.session.expiresAt);
            return { status: 'OK', user: r.user };
        }
        return r;
    }
    /** Unified sign-in: the account's type decides the audience, session cookies and landing area. */
    async signIn(b, res, m) {
        const audience = await this.auth.audienceFor(b.email);
        const r = await this.auth.login(b, audience, m);
        if (r.status === 'OK') {
            this.sessions.setCookies(res, audience, r.session.token, r.session.csrf, r.session.expiresAt);
            return { status: 'OK', audience, redirectTo: landing(r.user.type), user: r.user };
        }
        return { ...r, audience };
    }
    async mfaVerify(b, res, m) {
        const method = zod_1.z.enum(['TOTP', 'SMS', 'BACKUP_CODE', 'PASSKEY']).parse(b.method ?? 'TOTP');
        const base = shared_1.MfaChallengeSchema.pick({ challengeId: true }).parse(b);
        const r = await this.auth.completeMfa(base.challengeId, method, b.code, b.passkeyResponse, m);
        if (r.status === 'OK') {
            const audience = audienceOf(r.user.type); // the challenge was issued for this account's audience — never trust the request path
            this.sessions.setCookies(res, audience, r.session.token, r.session.csrf, r.session.expiresAt);
            return { status: 'OK', audience, redirectTo: landing(r.user.type), user: r.user };
        }
        return r;
    }
    mfaSms(b) { return this.auth.requestLoginSms(b.challengeId); }
    mfaPasskeyOptions(b) { return this.auth.passkeyChallenge(b.challengeId); }
    // staff first-login enrolment (before a session exists)
    enrolStart(b) { return this.auth.enrolmentStart(b.enrollmentToken); }
    async enrolFinish(b, req, res, m) {
        const r = await this.auth.enrolmentFinish(b.enrollmentToken, b.deviceId, b.code, m);
        this.sessions.setCookies(res, 'STAFF', r.session.token, r.session.csrf, r.session.expiresAt);
        return { status: 'OK', audience: 'STAFF', redirectTo: landing('STAFF'), user: r.user, backupCodes: r.backupCodes };
    }
    forgot(b) { return this.auth.requestReset(b.email); }
    reset(b) { return this.auth.resetPassword(b.token, b.password); }
    async logout(a, req, res) {
        await this.sessions.revoke(a.session.id, 'LOGOUT');
        this.sessions.clearCookies(res, aud(req));
        await this.audit.recordSafe({ event: 'LOGOUT', actorType: a.user.type, actorId: a.user.id, resource: 'session', resourceId: a.session.id, action: 'LOGOUT' });
        return { ok: true };
    }
    async me(a) {
        const u = await this.prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
        return { id: u.id, type: u.type, email: u.email, emailVerified: !!u.emailVerifiedAt, phoneVerified: !!u.phoneVerifiedAt, country: u.country, language: u.preferredLanguage, mfaEnrolled: !!u.mfaEnrolledAt, roles: a.roles, permissions: [...a.permissions], staff: a.staff, customerId: a.customerId, stepUpAt: a.session.stepUpAt, breakGlass: a.session.breakGlass };
    }
    // ---- step-up
    stepUpOptions(a) { return this.auth.stepUpOptions(a.session.id, a.user.id); }
    stepUpSms(a) { return this.auth.stepUpSms(a.user.id); }
    stepUp(b, a) { return this.auth.stepUp(a.session.id, a.user.id, b.method, b.code, b.passkeyResponse); }
    // ---- security settings (authenticated)
    devices(a) { return this.mfa.listDevices(a.user.id); }
    async revokeDevice(id, a) { await this.mfa.revokeDevice(a.user.id, id); return { ok: true }; }
    totpStart(a) { return this.mfa.totpStart(a.user.id, a.user.email); }
    async totpFinish(b, a) { return { backupCodes: await this.mfa.totpFinish(a.user.id, b.deviceId, b.code) }; }
    async backup(a) { return { backupCodes: await this.mfa.regenerateBackupCodes(a.user.id) }; }
    passkeyOptions(a) { return this.mfa.passkeyRegisterOptions(a.user.id, a.user.email); }
    async passkeyFinish(b, a) { await this.mfa.passkeyRegisterFinish(a.user.id, b.response, b.label); return { ok: true }; }
    async changePw(b, a) { await this.auth.changePassword(a.user.id, a.user.email, b.currentPassword, b.newPassword, a.session.id); return { ok: true }; }
    sessionsList(a) { return this.sessions.list(a.user.id).then((rows) => rows.map((r) => ({ ...r, current: r.id === a.session.id }))); }
    async revokeSession(id, a) {
        const s = await this.prisma.session.findFirst({ where: { id, userId: a.user.id } });
        if (s)
            await this.sessions.revoke(id, 'USER_REVOKED');
        return { ok: true };
    }
    async revokeOthers(a) { await this.sessions.revokeAll(a.user.id, 'USER_REVOKED_ALL', a.session.id); return { ok: true }; }
    history(a) { return this.auth.loginHistory(a.user.id); }
    phoneStart(b, a) { return this.auth.phoneStart(a.user.id, b.phone).then(() => ({ ok: true })); }
    phoneFinish(b, a) { return this.auth.phoneFinish(a.user.id, b.code).then(() => ({ ok: true })); }
};
exports.AuthController = AuthController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('session'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "session", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.RegisterSchema))),
    __param(1, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "register", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('verify-email'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(VerifyEmailSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "verifyEmail", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('login'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.LoginSchema))),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "login", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('sign-in'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.LoginSchema))),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "signIn", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('mfa/verify'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "mfaVerify", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('mfa/sms'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "mfaSms", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('mfa/passkey-options'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "mfaPasskeyOptions", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('enrol/start'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "enrolStart", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('enrol/finish'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(EnrolFinish))),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "enrolFinish", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('password/forgot'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.PasswordResetRequestSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "forgot", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('password/reset'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.PasswordResetSchema))),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "reset", null);
__decorate([
    (0, common_1.Post)('logout'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "logout", null);
__decorate([
    (0, common_1.Get)('me'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "me", null);
__decorate([
    (0, common_1.Get)('step-up/options'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "stepUpOptions", null);
__decorate([
    (0, common_1.Post)('step-up/sms'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "stepUpSms", null);
__decorate([
    (0, common_1.Post)('step-up'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.StepUpSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "stepUp", null);
__decorate([
    (0, common_1.Get)('security/devices'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "devices", null);
__decorate([
    (0, common_1.Delete)('security/devices/:id'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "revokeDevice", null);
__decorate([
    (0, common_1.Post)('security/totp/start'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "totpStart", null);
__decorate([
    (0, common_1.Post)('security/totp/finish'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "totpFinish", null);
__decorate([
    (0, common_1.Post)('security/backup-codes'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "backup", null);
__decorate([
    (0, common_1.Post)('security/passkey/options'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "passkeyOptions", null);
__decorate([
    (0, common_1.Post)('security/passkey/finish'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "passkeyFinish", null);
__decorate([
    (0, common_1.Post)('security/password'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.ChangePasswordSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "changePw", null);
__decorate([
    (0, common_1.Get)('security/sessions'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "sessionsList", null);
__decorate([
    (0, common_1.Delete)('security/sessions/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "revokeSession", null);
__decorate([
    (0, common_1.Post)('security/sessions/revoke-others'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AuthController.prototype, "revokeOthers", null);
__decorate([
    (0, common_1.Get)('security/login-history'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "history", null);
__decorate([
    (0, common_1.Post)('security/phone/start'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.PhoneStartSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "phoneStart", null);
__decorate([
    (0, common_1.Post)('security/phone/finish'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.VerifyCodeSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], AuthController.prototype, "phoneFinish", null);
exports.AuthController = AuthController = __decorate([
    (0, common_1.Controller)(['auth', 'admin/auth']),
    __metadata("design:paramtypes", [auth_service_1.AuthService, mfa_service_1.MfaService, session_service_1.SessionService, prisma_service_1.PrismaService, audit_service_1.AuditService])
], AuthController);
//# sourceMappingURL=auth.controller.js.map