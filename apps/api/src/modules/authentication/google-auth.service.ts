import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { createHash, randomBytes } from 'node:crypto';
import { CONFIG, AppConfig } from '../../config/config';
import { REDIS } from '../../infrastructure/redis/redis.module';
import { DomainError } from '../../common/http';
import type { RequestMeta } from '../../common/types';
import { AuthService } from './auth.service';

const b64url = (b: Buffer) => b.toString('base64url');

/**
 * "Continue with Google" — OpenID Connect authorization-code flow with PKCE, run entirely on the server.
 * Google only proves ownership of an e-mail address (the FIRST factor). Everything after that — lockout, risk checks, mandatory MFA for
 * staff, MFA for customers who enabled it, session issuing — is the same code path as a password sign-in (AuthService.loginWithGoogle).
 * Staff accounts are never created here: only a pre-provisioned STAFF user can sign in this way, and they still pass MFA.
 */
@Injectable()
export class GoogleAuthService {
  constructor(private readonly auth: AuthService, @Inject(REDIS) private readonly redis: Redis, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  get enabled() { return !!(this.cfg.GOOGLE_CLIENT_ID && this.cfg.GOOGLE_CLIENT_SECRET); }
  /** Register EXACTLY this URL as an "Authorized redirect URI" in the Google Cloud console. */
  get redirectUri() { return `${this.cfg.PUBLIC_WEB_URL}/api/v1/auth/google/callback`; }

  /** Deep links are honoured only inside our own two areas. */
  private safeNext(next?: string) { return next && next.startsWith('/') && !next.startsWith('//') && /^\/(portal|admin)(\/|$)/.test(next) ? next : undefined; }

  async begin(next?: string): Promise<{ state: string; url: string }> {
    if (!this.enabled) throw new DomainError('GOOGLE_DISABLED', 'Google sign-in is not configured', 404);
    const state = b64url(randomBytes(24)), verifier = b64url(randomBytes(48)), nonce = b64url(randomBytes(16));
    await this.redis.set(`g:oauth:${state}`, JSON.stringify({ verifier, nonce, next: this.safeNext(next) }), 'EX', 600);
    const q = new URLSearchParams({
      client_id: this.cfg.GOOGLE_CLIENT_ID!, redirect_uri: this.redirectUri, response_type: 'code', scope: 'openid email profile',
      state, nonce, code_challenge: b64url(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', prompt: 'select_account',
    });
    return { state, url: `https://accounts.google.com/o/oauth2/v2/auth?${q}` };
  }

  async complete(q: { code?: string; state?: string; error?: string }, cookieState: string | undefined, meta: RequestMeta) {
    if (q.error) throw new DomainError(q.error === 'access_denied' ? 'access_denied' : 'GOOGLE_FAILED', 'Google sign-in was cancelled or failed', 400);
    if (!q.code || !q.state || !cookieState || q.state !== cookieState) throw new DomainError('GOOGLE_STATE', 'Invalid sign-in state', 400);
    const raw = await this.redis.get(`g:oauth:${q.state}`);
    await this.redis.del(`g:oauth:${q.state}`); // single use
    if (!raw) throw new DomainError('GOOGLE_STATE', 'Sign-in expired', 400);
    const saved = JSON.parse(raw) as { verifier: string; nonce: string; next?: string };

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ code: q.code, client_id: this.cfg.GOOGLE_CLIENT_ID!, client_secret: this.cfg.GOOGLE_CLIENT_SECRET!, redirect_uri: this.redirectUri, grant_type: 'authorization_code', code_verifier: saved.verifier }),
    }).catch(() => null);
    if (!res || !res.ok) throw new DomainError('GOOGLE_FAILED', 'Google did not accept the sign-in', 400);
    const tok = (await res.json()) as { id_token?: string };
    if (!tok.id_token) throw new DomainError('GOOGLE_FAILED', 'Google did not return an identity', 400);

    // The ID token came straight from Google's token endpoint over TLS, so (per OpenID Connect Core §3.1.3.7) the signature check may be
    // skipped; we still validate every claim that matters.
    const claims = JSON.parse(Buffer.from(tok.id_token.split('.')[1] ?? '', 'base64url').toString('utf8')) as { iss?: string; aud?: string; exp?: number; nonce?: string; email?: string; email_verified?: boolean | string };
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss ?? '') || claims.aud !== this.cfg.GOOGLE_CLIENT_ID || (claims.exp ?? 0) * 1000 < Date.now() || claims.nonce !== saved.nonce) throw new DomainError('GOOGLE_FAILED', 'Identity could not be validated', 400);
    if (!claims.email || !(claims.email_verified === true || claims.email_verified === 'true')) throw new DomainError('GOOGLE_EMAIL_UNVERIFIED', 'Google email is not verified', 403);

    const out = await this.auth.loginWithGoogle(claims.email.toLowerCase(), meta);
    return { ...out, next: saved.next };
  }

  /** Park "what happens next" (MFA challenge / enrolment) so the browser can resume it without secrets in the URL. */
  async park(value: unknown): Promise<string> {
    const id = b64url(randomBytes(24));
    await this.redis.set(`g:pending:${id}`, JSON.stringify(value), 'EX', 300);
    return id;
  }
  async takeParked(id?: string) {
    if (!id) return null;
    const raw = await this.redis.get(`g:pending:${id}`);
    if (raw) await this.redis.del(`g:pending:${id}`);
    return raw ? JSON.parse(raw) : null;
  }
}