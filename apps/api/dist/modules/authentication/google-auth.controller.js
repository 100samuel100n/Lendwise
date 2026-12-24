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
exports.GoogleAuthController = void 0;
const common_1 = require("@nestjs/common");
const common_2 = require("@nestjs/common");
const config_1 = require("../../config/config");
const decorators_1 = require("../../common/decorators");
const google_auth_service_1 = require("./google-auth.service");
const session_service_1 = require("./session.service");
const COOKIE_PATH = '/api/v1/auth/google';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let GoogleAuthController = class GoogleAuthController {
    google;
    sessions;
    cfg;
    constructor(google, sessions, cfg) {
        this.google = google;
        this.sessions = sessions;
        this.cfg = cfg;
    }
    cookie(res, name, value, maxAgeMs) {
        // SameSite=Lax: these cookies must survive the cross-site hop back from accounts.google.com.
        res.cookie(name, value, { httpOnly: true, secure: this.cfg.APP_ENV !== 'development', sameSite: 'lax', path: COOKIE_PATH, maxAge: maxAgeMs });
    }
    /**
     * Land on our own origin with a 200 page that redirects, instead of a 302. After a cross-site hop the browser treats a 302 chain as
     * cross-site and withholds our SameSite=Strict session cookies from the next request; a navigation started by OUR page is same-site.
     */
    bounce(res, to) {
        const t = esc(to);
        res.status(200).set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' })
            .send(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${t}"><title>Signing you in…</title><p style="font-family:sans-serif">Signing you in… <a href="${t}">Continue</a></p>`);
    }
    config() { return { enabled: this.google.enabled }; }
    async start(next, res) {
        try {
            const { state, url } = await this.google.begin(next);
            this.cookie(res, 'g_state', state, 600_000);
            res.redirect(url);
        }
        catch {
            this.bounce(res, '/login?google_error=GOOGLE_DISABLED');
        }
    }
    async callback(q, req, res, meta) {
        res.clearCookie('g_state', { path: COOKIE_PATH });
        try {
            const r = await this.google.complete(q, req.cookies?.g_state, meta);
            if (r.result.status === 'OK') {
                this.sessions.setCookies(res, r.audience, r.result.session.token, r.result.session.csrf, r.result.session.expiresAt);
                const area = r.audience === 'STAFF' ? '/admin' : '/portal';
                const to = r.next && (r.next === area || r.next.startsWith(area + '/')) ? r.next : r.audience === 'STAFF' ? '/admin' : '/portal/dashboard';
                return this.bounce(res, to);
            }
            // MFA challenge or mandatory enrolment: park it, and let the login page resume.
            const id = await this.google.park(r.result);
            this.cookie(res, 'g_pending', id, 300_000);
            return this.bounce(res, r.next ? `/login?google=1&next=${encodeURIComponent(r.next)}` : '/login?google=1');
        }
        catch (e) {
            return this.bounce(res, `/login?google_error=${encodeURIComponent(e?.code ?? 'GOOGLE_FAILED')}`);
        }
    }
    /** One-time read of the parked MFA/enrolment step. */
    async pending(req, res) {
        const id = req.cookies?.g_pending;
        res.clearCookie('g_pending', { path: COOKIE_PATH });
        return (await this.google.takeParked(id)) ?? { status: 'NONE' };
    }
};
exports.GoogleAuthController = GoogleAuthController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('config'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GoogleAuthController.prototype, "config", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('start'),
    __param(0, (0, common_1.Query)('next')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], GoogleAuthController.prototype, "start", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('callback'),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Res)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GoogleAuthController.prototype, "callback", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('pending'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Res)({ passthrough: true })),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], GoogleAuthController.prototype, "pending", null);
exports.GoogleAuthController = GoogleAuthController = __decorate([
    (0, common_1.Controller)('auth/google'),
    __param(2, (0, common_2.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [google_auth_service_1.GoogleAuthService, session_service_1.SessionService, Object])
], GoogleAuthController);
//# sourceMappingURL=google-auth.controller.js.map