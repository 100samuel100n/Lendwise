import { geoJson } from '../../common/geo';
import { Inject, Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { REDIS, RateLimiter } from '../../infrastructure/redis/redis.module';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { DomainError } from '../../common/http';
import type { RequestMeta } from '../../common/types';
import { MfaService } from './mfa.service';
import { Audience, SessionService, sha } from './session.service';
import { passwordProblems } from './password-policy';
import { randomToken } from '../../infrastructure/encryption/envelope';

const ARGON = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 1 } as const;
let DUMMY_HASH: string | undefined;

type LoginResult =
  | { status: 'OK'; session: { token: string; csrf: string; expiresAt: Date }; user: { id: string; type: string } }
  | { status: 'MFA_REQUIRED'; challengeId: string; methods: string[] }
  | { status: 'MFA_ENROLLMENT_REQUIRED'; enrollmentToken: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService, private readonly sessions: SessionService, private readonly mfa: MfaService, private readonly audit: AuditService,
    private readonly notify: NotificationService, private readonly rt: RealtimePublisher, private readonly limiter: RateLimiter,
    @Inject(REDIS) private readonly redis: Redis, @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  hash(pw: string) { return argon2.hash(pw, ARGON); }

  // ------------------------------------------------ registration ------------------------------------------------
  async register(dto: { email: string; password: string; country: string; preferredLanguage: string; accountType: 'INDIVIDUAL' | 'BUSINESS' }, meta: RequestMeta) {
    const rl = await this.limiter.hit(`register:${meta.ip}`, 10, 3600);
    if (!rl.allowed) throw new DomainError('RATE_LIMITED', 'Too many sign-up attempts. Try again later.', 429);
    const problem = passwordProblems(dto.password, dto.email);
    if (problem) throw new DomainError('WEAK_PASSWORD', problem, 422);
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      // Do not reveal that the address is registered (account-enumeration protection)
      await this.notify.send({ event: 'SECURITY_ALERT', userId: existing.id, channels: ['EMAIL'], vars: { what: 'a sign-up attempt using your email address' } });
      return { ok: true };
    }
    const hash = await this.hash(dto.password);
    const user = await this.prisma.user.create({
      data: { type: 'CUSTOMER', email: dto.email, country: dto.country, preferredLanguage: dto.preferredLanguage, passwordChangedAt: new Date(), password: { create: { hash, history: [hash] } }, customerProfile: { create: { kind: dto.accountType === 'BUSINESS' ? 'BUSINESS_REPRESENTATIVE' : 'INDIVIDUAL', countryOfResidence: dto.country, preferredLanguage: dto.preferredLanguage } } },
    });
    await this.audit.record({ event: 'CUSTOMER_REGISTERED', actorType: 'CUSTOMER', actorId: user.id, resource: 'user', resourceId: user.id, action: 'CREATE', ip: meta.ip, deviceHash: meta.deviceHash, details: { country: dto.country } });
    await this.mfa.sendOtp(user.id, 'EMAIL_VERIFY', 'email');
    return { ok: true };
  }

  async verifyEmail(email: string, code: string) {
    const rl = await this.limiter.hit(`verify-email:${email}`, 10, 900);
    if (!rl.allowed) throw new DomainError('RATE_LIMITED', 'Too many attempts. Try again later.', 429);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await this.mfa.checkOtp(user.id, 'EMAIL_VERIFY', code))) throw new DomainError('CODE_INVALID', 'That code is not valid or has expired', 422);
    await this.prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date(), status: 'ACTIVE' } });
    await this.notify.send({ event: 'REGISTRATION_CONFIRM', userId: user.id });
    return { ok: true };
  }

  // ------------------------------------------------ login ------------------------------------------------
  async login(dto: { email: string; password: string }, audience: Audience, meta: RequestMeta): Promise<LoginResult> {
    const ipRl = await this.limiter.hit(`login:ip:${meta.ip}`, 30, 300);
    const emRl = await this.limiter.hit(`login:em:${dto.email}`, 10, 300);
    if (!ipRl.allowed || !emRl.allowed) throw new DomainError('RATE_LIMITED', 'Too many sign-in attempts. Please wait a few minutes.', 429);

    const user = await this.prisma.user.findUnique({ where: { email: dto.email }, include: { password: true } });
    const wrongType = user && ((audience === 'STAFF') !== (user.type === 'STAFF'));
    if (!user || !user.password || wrongType) {
      DUMMY_HASH ??= await this.hash(randomToken(12));
      await argon2.verify(DUMMY_HASH, dto.password).catch(() => false); // equalise timing
      await this.loginEvent(null, dto.email, audience, 'BAD_PASSWORD', meta, []);
      throw new DomainError('INVALID_CREDENTIALS', 'Email or password is incorrect', 401);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      await this.loginEvent(user.id, dto.email, audience, 'LOCKED', meta, []);
      throw new DomainError('ACCOUNT_LOCKED', 'Too many failed attempts. Try again later or reset your password.', 423);
    }
    const ok = await argon2.verify(user.password.hash, dto.password).catch(() => false);
    if (!ok) {
      const n = user.failedLoginCount + 1;
      const lock = n >= this.cfg.MAX_FAILED_LOGINS;
      await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: lock ? 0 : n, lockedUntil: lock ? new Date(Date.now() + this.cfg.LOCKOUT_MINUTES * 60_000) : null } });
      await this.loginEvent(user.id, dto.email, audience, 'BAD_PASSWORD', meta, []);
      if (lock) await this.notify.send({ event: 'SECURITY_ALERT', userId: user.id, vars: { what: 'multiple failed sign-in attempts' } });
      throw new DomainError('INVALID_CREDENTIALS', 'Email or password is incorrect', 401);
    }
    if (user.status === 'PENDING') throw new DomainError('EMAIL_NOT_VERIFIED', 'Please confirm your email address first', 403);
    if (user.status !== 'ACTIVE') throw new DomainError('ACCOUNT_DISABLED', 'This account is not active', 403);
    if (user.password.hash && argon2.needsRehash(user.password.hash, ARGON)) await this.prisma.passwordCredential.update({ where: { userId: user.id }, data: { hash: await this.hash(dto.password) } });
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });

    const risk = await this.assessRisk(user.id, audience, meta);
    if (audience === 'STAFF' && risk.includes('IMPOSSIBLE_TRAVEL')) {
      await this.loginEvent(user.id, dto.email, audience, 'BLOCKED', meta, risk);
      await this.audit.record({ event: 'STAFF_LOGIN_BLOCKED_IMPOSSIBLE_TRAVEL', actorType: 'STAFF', actorId: user.id, resource: 'user', resourceId: user.id, action: 'LOGIN', result: 'DENIED', ip: meta.ip, details: { geo: meta.geoCountry } });
      await this.rt.toRole('SUPER_ADMIN', 'security_alert', { kind: 'IMPOSSIBLE_TRAVEL', userId: user.id });
      throw new DomainError('LOGIN_BLOCKED', 'This sign-in was blocked for your protection. Contact your administrator.', 403);
    }

    const factor = await this.mfa.hasVerifiedFactor(user.id);
    if (audience === 'STAFF' && !factor) {
      const token = randomToken(24);
      await this.redis.set(`mfa:enroll:${token}`, JSON.stringify({ userId: user.id }), 'EX', 900);
      return { status: 'MFA_ENROLLMENT_REQUIRED', enrollmentToken: token };
    }
    if (factor) {
      const challengeId = randomUUID();
      await this.redis.set(`mfa:ch:${challengeId}`, JSON.stringify({ userId: user.id, audience, risk, attempts: 0 }), 'EX', 300);
      return { status: 'MFA_REQUIRED', challengeId, methods: await this.mfa.methods(user.id, !!user.phoneVerifiedAt) };
    }
    return this.issue(user.id, user.type, audience, meta, risk, false, dto.email);
  }

  async completeMfa(challengeId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE' | 'PASSKEY', code: string | undefined, passkeyResponse: any, meta: RequestMeta): Promise<LoginResult> {
    const raw = await this.redis.get(`mfa:ch:${challengeId}`);
    if (!raw) throw new DomainError('CHALLENGE_EXPIRED', 'Please sign in again', 401);
    const ch = JSON.parse(raw) as { userId: string; audience: Audience; risk: string[]; attempts: number };
    if (ch.attempts >= 5) { await this.redis.del(`mfa:ch:${challengeId}`); throw new DomainError('CHALLENGE_EXPIRED', 'Too many attempts. Please sign in again.', 401); }
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ch.userId } });
    let ok = false;
    if (method === 'PASSKEY') ok = await this.mfa.passkeyAuthVerify(user.id, challengeId, passkeyResponse);
    else ok = await this.mfa.verifyFactor(user.id, method, code ?? '', 'LOGIN_SMS');
    if (!ok) {
      ch.attempts++;
      await this.redis.set(`mfa:ch:${challengeId}`, JSON.stringify(ch), 'KEEPTTL');
      await this.loginEvent(user.id, user.email, ch.audience, 'MFA_FAILED', meta, ch.risk);
      throw new DomainError('MFA_INVALID', 'That code is not correct', 401);
    }
    await this.redis.del(`mfa:ch:${challengeId}`);
    return this.issue(user.id, user.type, ch.audience, meta, ch.risk, true, user.email);
  }

  async requestLoginSms(challengeId: string) {
    const raw = await this.redis.get(`mfa:ch:${challengeId}`);
    if (!raw) throw new DomainError('CHALLENGE_EXPIRED', 'Please sign in again', 401);
    const ch = JSON.parse(raw);
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: ch.userId } });
    if (!u.phoneVerifiedAt) throw new DomainError('NO_PHONE', 'No verified phone number', 422);
    await this.mfa.sendOtp(u.id, 'LOGIN_SMS', 'phone');
    return { ok: true };
  }
  async passkeyChallenge(challengeId: string) {
    const raw = await this.redis.get(`mfa:ch:${challengeId}`);
    if (!raw) throw new DomainError('CHALLENGE_EXPIRED', 'Please sign in again', 401);
    return this.mfa.passkeyAuthOptions(JSON.parse(raw).userId, challengeId);
  }


    /**
   * Sign-in whose FIRST factor (proof of the e-mail address) was established by Google. Everything after that matches a password
   * sign-in: lockout state, risk assessment, mandatory MFA for staff, MFA for customers who enabled it, session issuing.
   * Only customers can be CREATED this way; staff accounts must already exist (they are provisioned by an administrator or the seed).
   */
  async loginWithGoogle(email: string, meta: RequestMeta): Promise<{ result: LoginResult; audience: Audience; created: boolean }> {
    const ipRl = await this.limiter.hit(`login:ip:${meta.ip}`, 30, 300);
    if (!ipRl.allowed) throw new DomainError('RATE_LIMITED', 'Too many sign-in attempts. Please wait a few minutes.', 429);
    let user = await this.prisma.user.findUnique({ where: { email } });
    let created = false;
    if (!user) {
      user = await this.prisma.user.create({ data: { type: 'CUSTOMER', email, status: 'ACTIVE', emailVerifiedAt: new Date(), preferredLanguage: 'en', customerProfile: { create: { kind: 'INDIVIDUAL', preferredLanguage: 'en' } } } });
      created = true;
      await this.audit.record({ event: 'CUSTOMER_REGISTERED', actorType: 'CUSTOMER', actorId: user.id, resource: 'user', resourceId: user.id, action: 'CREATE', ip: meta.ip, deviceHash: meta.deviceHash, details: { method: 'google' } });
    }
    const audience: Audience = user.type === 'STAFF' ? 'STAFF' : 'CUSTOMER';
    if (user.lockedUntil && user.lockedUntil > new Date()) throw new DomainError('ACCOUNT_LOCKED', 'Too many failed attempts. Try again later.', 423);
    if (user.status === 'PENDING') {
      // Google has just proven the owner controls this address. If somebody else registered it earlier with a password (pre-hijacking),
      // that password must not survive: remove it, the owner can set a new one via "Forgot password" if they want one.
      if (audience === 'CUSTOMER') await this.prisma.passwordCredential.deleteMany({ where: { userId: user.id } });
      user = await this.prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE', emailVerifiedAt: new Date() } });
    }
    if (user.status !== 'ACTIVE') throw new DomainError('ACCOUNT_DISABLED', 'This account is not active', 403);
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null } });

    const risk = await this.assessRisk(user.id, audience, meta);
    if (audience === 'STAFF' && risk.includes('IMPOSSIBLE_TRAVEL')) {
      await this.loginEvent(user.id, email, audience, 'BLOCKED', meta, risk);
      throw new DomainError('LOGIN_BLOCKED', 'This sign-in was blocked for your protection. Contact your administrator.', 403);
    }
    const factor = await this.mfa.hasVerifiedFactor(user.id);
    if (audience === 'STAFF' && !factor) {
      const token = randomToken(24);
      await this.redis.set(`mfa:enroll:${token}`, JSON.stringify({ userId: user.id }), 'EX', 900);
      return { result: { status: 'MFA_ENROLLMENT_REQUIRED', enrollmentToken: token }, audience, created };
    }
    if (factor) {
      const challengeId = randomUUID();
      await this.redis.set(`mfa:ch:${challengeId}`, JSON.stringify({ userId: user.id, audience, risk, attempts: 0 }), 'EX', 300);
      return { result: { status: 'MFA_REQUIRED', challengeId, methods: await this.mfa.methods(user.id, !!user.phoneVerifiedAt) }, audience, created };
    }
    return { result: await this.issue(user.id, user.type, audience, meta, risk, false, email), audience, created };
  }

  private async issue(userId: string, type: string, audience: Audience, meta: RequestMeta, risk: string[], mfaVerified: boolean, email: string): Promise<LoginResult> {
    const { token, csrf, session } = await this.sessions.create(userId, audience, meta, { mfaVerified, stepUp: mfaVerified ? { method: 'MFA' } : undefined });
    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    await this.loginEvent(userId, email, audience, mfaVerified ? 'MFA_SUCCESS' : 'SUCCESS', meta, risk);
    if (meta.deviceHash) await this.prisma.trustedDevice.upsert({ where: { userId_deviceHash: { userId, deviceHash: meta.deviceHash } }, update: { lastSeenAt: new Date() }, create: { userId, deviceHash: meta.deviceHash } });
    if (risk.some((r) => r === 'NEW_DEVICE' || r === 'NEW_COUNTRY')) {
      await this.notify.send({ event: 'SECURITY_ALERT', userId, vars: { what: `a sign-in from a ${risk.includes('NEW_COUNTRY') ? 'new location' : 'new device'}` } });
      if (audience === 'STAFF') await this.rt.toRole('SUPER_ADMIN', 'security_alert', { kind: risk.join(','), userId });
    }
    await this.audit.record({ event: 'LOGIN', actorType: audience, actorId: userId, resource: 'session', resourceId: session.id, action: 'LOGIN', ip: meta.ip, deviceHash: meta.deviceHash, details: { risk, mfa: mfaVerified } });
    return { status: 'OK', session: { token, csrf, expiresAt: session.expiresAt }, user: { id: userId, type } };
  }

  private async assessRisk(userId: string, audience: Audience, meta: RequestMeta): Promise<string[]> {
    const flags: string[] = [];
    if (meta.deviceHash) {
      const known = await this.prisma.trustedDevice.findUnique({ where: { userId_deviceHash: { userId, deviceHash: meta.deviceHash } } });
      if (!known || known.revokedAt) flags.push('NEW_DEVICE');
    }
    if (meta.geoCountry) {
      const recent = await this.prisma.loginEvent.findMany({ where: { userId, result: { in: ['SUCCESS', 'MFA_SUCCESS'] }, createdAt: { gt: new Date(Date.now() - 90 * 86_400_000) } }, select: { geoCountry: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50 });
      if (recent.length && !recent.some((r) => r.geoCountry === meta.geoCountry)) flags.push('NEW_COUNTRY');
      const last = recent[0];
      if (last?.geoCountry && last.geoCountry !== meta.geoCountry && Date.now() - last.createdAt.getTime() < 2 * 3_600_000) flags.push('IMPOSSIBLE_TRAVEL');
    }
    return flags;
  }
  private loginEvent(userId: string | null, email: string, audience: Audience, result: string, meta: RequestMeta, riskFlags: string[]) {
    return this.prisma.loginEvent.create({ data: { userId, emailHash: sha(email.toLowerCase()), audience, result, ip: meta.ip, geoCountry: meta.geoCountry, geo: geoJson(meta), deviceHash: meta.deviceHash, userAgent: meta.userAgent, riskFlags } }).catch(() => undefined);
  }

  // ------------------------------------------------ enrolment for staff without MFA ------------------------------------------------
  async enrolmentStart(token: string) {
    const raw = await this.redis.get(`mfa:enroll:${token}`);
    if (!raw) throw new DomainError('TOKEN_EXPIRED', 'Please sign in again', 401);
    const { userId } = JSON.parse(raw);
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    return this.mfa.totpStart(userId, u.email);
  }
  async enrolmentFinish(token: string, deviceId: string, code: string, meta: RequestMeta) {
    const raw = await this.redis.get(`mfa:enroll:${token}`);
    if (!raw) throw new DomainError('TOKEN_EXPIRED', 'Please sign in again', 401);
    const { userId } = JSON.parse(raw);
    const backupCodes = await this.mfa.totpFinish(userId, deviceId, code);
    await this.redis.del(`mfa:enroll:${token}`);
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const res = await this.issue(userId, u.type, 'STAFF', meta, [], true, u.email);
    return { ...res, backupCodes };
  }

  // ------------------------------------------------ step-up ------------------------------------------------
  async stepUp(sessionId: string, userId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE' | 'PASSKEY', code: string | undefined, passkeyResponse: any) {
    const rl = await this.limiter.hit(`stepup:${userId}`, 8, 600);
    if (!rl.allowed) throw new DomainError('RATE_LIMITED', 'Too many attempts. Try again later.', 429);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    let ok = false;
    if (method === 'PASSKEY') ok = await this.mfa.passkeyAuthVerify(userId, `stepup:${sessionId}`, passkeyResponse);
    else ok = await this.mfa.verifyFactor(userId, method, code ?? '', 'STEP_UP_SMS');
    if (!ok) {
      await this.audit.record({ event: 'STEP_UP_FAILED', actorType: user.type === 'STAFF' ? 'STAFF' : 'CUSTOMER', actorId: userId, resource: 'session', resourceId: sessionId, action: 'STEP_UP', result: 'FAILURE' });
      throw new DomainError('MFA_INVALID', 'That code is not correct', 401);
    }
    await this.sessions.markStepUp(sessionId, method);
    await this.audit.record({ event: 'STEP_UP_OK', actorType: user.type === 'STAFF' ? 'STAFF' : 'CUSTOMER', actorId: userId, resource: 'session', resourceId: sessionId, action: 'STEP_UP', details: { method } });
    return { ok: true };
  }
  async stepUpOptions(sessionId: string, userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const methods = await this.mfa.methods(userId, !!u.phoneVerifiedAt);
    const passkey = methods.includes('PASSKEY') ? await this.mfa.passkeyAuthOptions(userId, `stepup:${sessionId}`) : undefined;
    return { methods, passkey };
  }
  async stepUpSms(userId: string) { await this.mfa.sendOtp(userId, 'STEP_UP_SMS', 'phone'); return { ok: true }; }

  // ------------------------------------------------ password management ------------------------------------------------
  async changePassword(userId: string, email: string, current: string, next: string, keepSessionId: string) {
    const cred = await this.prisma.passwordCredential.findUniqueOrThrow({ where: { userId } });
    if (!(await argon2.verify(cred.hash, current).catch(() => false))) throw new DomainError('INVALID_CREDENTIALS', 'Current password is incorrect', 422);
    await this.setPassword(userId, email, next, cred.history);
    await this.sessions.revokeAll(userId, 'PASSWORD_CHANGED', keepSessionId);
    await this.notify.send({ event: 'SECURITY_ALERT', userId, vars: { what: 'your password being changed' } });
  }
  private async setPassword(userId: string, email: string, pw: string, history: string[]) {
    const problem = passwordProblems(pw, email);
    if (problem) throw new DomainError('WEAK_PASSWORD', problem, 422);
    for (const h of history.slice(-5)) if (await argon2.verify(h, pw).catch(() => false)) throw new DomainError('PASSWORD_REUSED', 'You cannot reuse a recent password', 422);
    const hash = await this.hash(pw);
    await this.prisma.passwordCredential.update({ where: { userId }, data: { hash, history: [...history.slice(-5), hash] } });
    await this.prisma.user.update({ where: { id: userId }, data: { passwordChangedAt: new Date(), failedLoginCount: 0, lockedUntil: null } });
  }

  /** Which audience (and therefore which session cookie / landing area) an email address signs in to. Unknown ⇒ CUSTOMER so that responses are identical. */
  async audienceFor(email: string): Promise<Audience> {
    const u = await this.prisma.user.findUnique({ where: { email }, select: { type: true } });
    return u?.type === 'STAFF' ? 'STAFF' : 'CUSTOMER';
  }

  async requestReset(email: string) {
    const rl = await this.limiter.hit(`reset:${email}`, 3, 3600);
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (rl.allowed && user) {
      const token = randomToken(32);
      await this.prisma.verificationCode.create({ data: { userId: user.id, purpose: 'PASSWORD_RESET', target: email, codeHash: sha(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
      await this.notify.send({ event: 'PASSWORD_RESET', userId: user.id, channels: ['EMAIL'], vars: { link: `${this.cfg.PUBLIC_WEB_URL}/reset-password?token=${token}` } });
    }
    return { ok: true }; // identical response either way
  }
  async resetPassword(token: string, password: string) {
    const row = await this.prisma.verificationCode.findFirst({ where: { purpose: 'PASSWORD_RESET', codeHash: sha(token), consumedAt: null, expiresAt: { gt: new Date() } }, include: { user: { include: { password: true } } } });
    if (!row) throw new DomainError('TOKEN_INVALID', 'This reset link is invalid or has expired', 422);
    await this.setPassword(row.userId, row.user.email, password, row.user.password?.history ?? []);
    await this.prisma.verificationCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
    await this.sessions.revokeAll(row.userId, 'PASSWORD_RESET');
    await this.audit.record({ event: 'PASSWORD_RESET', actorType: 'CUSTOMER', actorId: row.userId, resource: 'user', resourceId: row.userId, action: 'UPDATE' });
    await this.notify.send({ event: 'SECURITY_ALERT', userId: row.userId, vars: { what: 'your password being reset' } });
    return { ok: true };
  }

  // ------------------------------------------------ phone verification ------------------------------------------------
  async phoneStart(userId: string, phone: string) {
    await this.mfa.sendOtp(userId, 'PHONE_VERIFY', 'phone', phone);
    await this.redis.set(`phone:pending:${userId}`, phone, 'EX', 900);
  }
  async phoneFinish(userId: string, code: string) {
    const phone = await this.redis.get(`phone:pending:${userId}`);
    if (!phone || !(await this.mfa.checkOtp(userId, 'PHONE_VERIFY', code))) throw new DomainError('CODE_INVALID', 'That code is not valid or has expired', 422);
    await this.prisma.user.update({ where: { id: userId }, data: { phone, phoneVerifiedAt: new Date() } });
    await this.redis.del(`phone:pending:${userId}`);
  }

  loginHistory(userId: string) {
    return this.prisma.loginEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, result: true, ip: true, geoCountry: true, userAgent: true, riskFlags: true, createdAt: true } });
  }
}