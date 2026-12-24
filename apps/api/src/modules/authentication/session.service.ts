import { geoJson } from '../../common/geo';
import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Response } from 'express';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { randomToken } from '../../infrastructure/encryption/envelope';
import type { RequestMeta } from '../../common/types';

export type Audience = 'CUSTOMER' | 'STAFF';
export const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Server-side opaque sessions (not self-contained JWTs): instantly revocable, bound to device/IP context,
 * idle + absolute timeouts, httpOnly + Secure + SameSite=Strict cookie, double-submit CSRF token.
 */
@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  cookieNames(a: Audience) {
    const p = this.cfg.COOKIE_PREFIX;
    return a === 'STAFF' ? { sid: `${p}staff_sid`, csrf: `${p}staff_csrf` } : { sid: `${p}cust_sid`, csrf: `${p}cust_csrf` };
  }
  private limits(a: Audience) {
    return a === 'STAFF'
      ? { idleMs: this.cfg.STAFF_SESSION_IDLE_MIN * 60_000, absMs: this.cfg.STAFF_SESSION_MAX_HOURS * 3_600_000 }
      : { idleMs: this.cfg.CUSTOMER_SESSION_IDLE_MIN * 60_000, absMs: this.cfg.CUSTOMER_SESSION_MAX_HOURS * 3_600_000 };
  }

  async create(userId: string, audience: Audience, meta: RequestMeta, opts: { mfaVerified: boolean; stepUp?: { method: string }; breakGlass?: boolean }) {
    const token = randomToken(32);
    const csrf = randomToken(24);
    const { idleMs, absMs } = this.limits(audience);
    const now = Date.now();
    const s = await this.prisma.session.create({
      data: {
        userId, audience, tokenHash: sha(token), csrfHash: sha(csrf), deviceHash: meta.deviceHash, userAgent: meta.userAgent, ip: meta.ip, geoCountry: meta.geoCountry, geo: geoJson(meta),
        mfaVerifiedAt: opts.mfaVerified ? new Date() : null, stepUpAt: opts.mfaVerified ? new Date() : null, stepUpMethod: opts.stepUp?.method ?? null, breakGlass: !!opts.breakGlass,
        idleExpiresAt: new Date(now + idleMs), expiresAt: new Date(now + absMs),
      },
    });
    return { token, csrf, session: s };
  }

  setCookies(res: Response, a: Audience, token: string, csrf: string, expiresAt: Date) {
    const n = this.cookieNames(a);
    const base = { secure: this.cfg.APP_ENV !== 'development', sameSite: 'strict' as const, path: '/', domain: this.cfg.COOKIE_PREFIX.startsWith('__Host-') ? undefined : this.cfg.COOKIE_DOMAIN, expires: expiresAt };
    res.cookie(n.sid, token, { ...base, httpOnly: true });
    res.cookie(n.csrf, csrf, { ...base, httpOnly: false }); // readable by the SPA to echo in x-csrf-token
  }
  clearCookies(res: Response, a: Audience) {
    const n = this.cookieNames(a);
    res.clearCookie(n.sid, { path: '/' });
    res.clearCookie(n.csrf, { path: '/' });
  }

  async resolve(token: string, audience: Audience) {
    const s = await this.prisma.session.findUnique({ where: { tokenHash: sha(token) } });
    if (!s || s.audience !== audience || s.revokedAt) return null;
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
  async peek(token: string, audience: Audience) {
    const s = await this.prisma.session.findUnique({ where: { tokenHash: sha(token) }, select: { audience: true, revokedAt: true, expiresAt: true, idleExpiresAt: true, userId: true } });
    const now = new Date();
    if (!s || s.audience !== audience || s.revokedAt || s.expiresAt < now || s.idleExpiresAt < now) return null;
    return s;
  }

  markStepUp(id: string, method: string) {
    return this.prisma.session.update({ where: { id }, data: { stepUpAt: new Date(), stepUpMethod: method } });
  }
  revoke(id: string, reason: string) {
    return this.prisma.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: reason } });
  }
  revokeAll(userId: string, reason: string, exceptId?: string) {
    return this.prisma.session.updateMany({ where: { userId, revokedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) }, data: { revokedAt: new Date(), revokeReason: reason } });
  }
  list(userId: string) {
    return this.prisma.session.findMany({ where: { userId, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: 'desc' }, select: { id: true, ip: true, geoCountry: true, userAgent: true, createdAt: true, lastSeenAt: true } });
  }
}