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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GoogleAuthService = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = __importDefault(require("ioredis"));
const node_crypto_1 = require("node:crypto");
const config_1 = require("../../config/config");
const redis_module_1 = require("../../infrastructure/redis/redis.module");
const http_1 = require("../../common/http");
const auth_service_1 = require("./auth.service");
const b64url = (b) => b.toString('base64url');
/**
 * "Continue with Google" — OpenID Connect authorization-code flow with PKCE, run entirely on the server.
 * Google only proves ownership of an e-mail address (the FIRST factor). Everything after that — lockout, risk checks, mandatory MFA for
 * staff, MFA for customers who enabled it, session issuing — is the same code path as a password sign-in (AuthService.loginWithGoogle).
 * Staff accounts are never created here: only a pre-provisioned STAFF user can sign in this way, and they still pass MFA.
 */
let GoogleAuthService = class GoogleAuthService {
    auth;
    redis;
    cfg;
    constructor(auth, redis, cfg) {
        this.auth = auth;
        this.redis = redis;
        this.cfg = cfg;
    }
    get enabled() { return !!(this.cfg.GOOGLE_CLIENT_ID && this.cfg.GOOGLE_CLIENT_SECRET); }
    /** Register EXACTLY this URL as an "Authorized redirect URI" in the Google Cloud console. */
    get redirectUri() { return `${this.cfg.PUBLIC_WEB_URL}/api/v1/auth/google/callback`; }
    /** Deep links are honoured only inside our own two areas. */
    safeNext(next) { return next && next.startsWith('/') && !next.startsWith('//') && /^\/(portal|admin)(\/|$)/.test(next) ? next : undefined; }
    async begin(next) {
        if (!this.enabled)
            throw new http_1.DomainError('GOOGLE_DISABLED', 'Google sign-in is not configured', 404);
        const state = b64url((0, node_crypto_1.randomBytes)(24)), verifier = b64url((0, node_crypto_1.randomBytes)(48)), nonce = b64url((0, node_crypto_1.randomBytes)(16));
        await this.redis.set(`g:oauth:${state}`, JSON.stringify({ verifier, nonce, next: this.safeNext(next) }), 'EX', 600);
        const q = new URLSearchParams({
            client_id: this.cfg.GOOGLE_CLIENT_ID, redirect_uri: this.redirectUri, response_type: 'code', scope: 'openid email profile',
            state, nonce, code_challenge: b64url((0, node_crypto_1.createHash)('sha256').update(verifier).digest()), code_challenge_method: 'S256', prompt: 'select_account',
        });
        return { state, url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` };
    }
    async complete(q, cookieState, meta) {
        if (q.error)
            throw new http_1.DomainError(q.error === 'access_denied' ? 'access_denied' : 'GOOGLE_FAILED', 'Google sign-in was cancelled or failed', 400);
        if (!q.code || !q.state || !cookieState || q.state !== cookieState)
            throw new http_1.DomainError('GOOGLE_STATE', 'Invalid sign-in state', 400);
        const raw = await this.redis.get(`g:oauth:${q.state}`);
        await this.redis.del(`g:oauth:${q.state}`); // single use
        if (!raw)
            throw new http_1.DomainError('GOOGLE_STATE', 'Sign-in expired', 400);
        const saved = JSON.parse(raw);
        const res = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10_000),
            body: new URLSearchParams({ code: q.code, client_id: this.cfg.GOOGLE_CLIENT_ID, client_secret: this.cfg.GOOGLE_CLIENT_SECRET, redirect_uri: this.redirectUri, grant_type: 'authorization_code', code_verifier: saved.verifier }),
        }).catch(() => null);
        if (!res || !res.ok)
            throw new http_1.DomainError('GOOGLE_FAILED', 'Google did not accept the sign-in', 400);
        const tok = (await res.json());
        if (!tok.id_token)
            throw new http_1.DomainError('GOOGLE_FAILED', 'Google did not return an identity', 400);
        // The ID token came straight from Google's token endpoint over TLS, so (per OpenID Connect Core §3.1.3.7) the signature check may be
        // skipped; we still validate every claim that matters.
        const claims = JSON.parse(Buffer.from(tok.id_token.split('.')[1] ?? '', 'base64url').toString('utf8'));
        if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss ?? '') || claims.aud !== this.cfg.GOOGLE_CLIENT_ID || (claims.exp ?? 0) * 1000 < Date.now() || claims.nonce !== saved.nonce)
            throw new http_1.DomainError('GOOGLE_FAILED', 'Identity could not be validated', 400);
        if (!claims.email || !(claims.email_verified === true || claims.email_verified === 'true'))
            throw new http_1.DomainError('GOOGLE_EMAIL_UNVERIFIED', 'Google email is not verified', 403);
        const out = await this.auth.loginWithGoogle(claims.email.toLowerCase(), meta);
        return { ...out, next: saved.next };
    }
    /** Park "what happens next" (MFA challenge / enrolment) so the browser can resume it without secrets in the URL. */
    async park(value) {
        const id = b64url((0, node_crypto_1.randomBytes)(24));
        await this.redis.set(`g:pending:${id}`, JSON.stringify(value), 'EX', 300);
        return id;
    }
    async takeParked(id) {
        if (!id)
            return null;
        const raw = await this.redis.get(`g:pending:${id}`);
        if (raw)
            await this.redis.del(`g:pending:${id}`);
        return raw ? JSON.parse(raw) : null;
    }
};
exports.GoogleAuthService = GoogleAuthService;
exports.GoogleAuthService = GoogleAuthService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(redis_module_1.REDIS)),
    __param(2, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [auth_service_1.AuthService, ioredis_1.default, Object])
], GoogleAuthService);
//# sourceMappingURL=google-auth.service.js.map