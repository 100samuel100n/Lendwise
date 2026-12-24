import { Inject, Injectable } from '@nestjs/common';
import { authenticator } from 'otplib';
import { createHmac, randomInt } from 'node:crypto';
import Redis from 'ioredis';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { REDIS } from '../../infrastructure/redis/redis.module';
import { NotificationService } from '../notifications/notification.service';
import { DomainError } from '../../common/http';
import { randomToken, safeEqual } from '../../infrastructure/encryption/envelope';

authenticator.options = { window: 1, step: 30, digits: 6 };

@Injectable()
export class MfaService {
  constructor(private readonly prisma: PrismaService, private readonly fe: FieldEncryption, private readonly notify: NotificationService, @Inject(REDIS) private readonly redis: Redis, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  hashCode(code: string) { return createHmac('sha256', this.cfg.SESSION_SECRET).update(code).digest('hex'); }

  // ---------- TOTP ----------
  async totpStart(userId: string, email: string) {
    const secret = authenticator.generateSecret(20);
    const dev = await this.prisma.mfaDevice.create({ data: { userId, kind: 'TOTP', label: 'Authenticator app', secretEnc: await this.fe.encrypt(secret, `totp|${userId}`) } });
    return { deviceId: dev.id, secret, otpauthUri: authenticator.keyuri(email, this.cfg.RP_NAME, secret) };
  }
  async totpFinish(userId: string, deviceId: string, code: string): Promise<string[]> {
    const dev = await this.prisma.mfaDevice.findFirst({ where: { id: deviceId, userId, kind: 'TOTP', verifiedAt: null, revokedAt: null } });
    if (!dev) throw new DomainError('NOT_FOUND', 'Enrolment not found', 404);
    const secret = await this.fe.decrypt(dev.secretEnc!, `totp|${userId}`);
    if (!authenticator.check(code, secret)) throw new DomainError('MFA_INVALID', 'That code is not correct', 422);
    await this.prisma.mfaDevice.update({ where: { id: dev.id }, data: { verifiedAt: new Date() } });
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnrolledAt: new Date() } });
    return this.regenerateBackupCodes(userId);
  }
  async regenerateBackupCodes(userId: string): Promise<string[]> {
    await this.prisma.backupCode.deleteMany({ where: { userId } });
    const codes = Array.from({ length: 10 }, () => `${randomInt(10000, 99999)}-${randomInt(10000, 99999)}`);
    await this.prisma.backupCode.createMany({ data: codes.map((c) => ({ userId, codeHash: this.hashCode(c) })) });
    return codes; // shown once
  }

  async hasVerifiedFactor(userId: string) {
    return (await this.prisma.mfaDevice.count({ where: { userId, verifiedAt: { not: null }, revokedAt: null } })) > 0;
  }
  async methods(userId: string, hasPhone: boolean) {
    const d = await this.prisma.mfaDevice.findMany({ where: { userId, verifiedAt: { not: null }, revokedAt: null }, select: { kind: true } });
    const m = new Set(d.map((x) => x.kind as string));
    if (hasPhone) m.add('SMS');
    if ((await this.prisma.backupCode.count({ where: { userId, usedAt: null } })) > 0) m.add('BACKUP_CODE');
    return [...m];
  }

  // ---------- SMS / email OTP ----------
  async sendOtp(userId: string, purpose: 'LOGIN_SMS' | 'STEP_UP_SMS' | 'PHONE_VERIFY' | 'EMAIL_VERIFY', target: 'phone' | 'email', overrideTo?: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const dest = overrideTo ?? (target === 'phone' ? user.phone : user.email);
    if (!dest) throw new DomainError('NO_DESTINATION', 'No verified phone number on file', 422);
    const recent = await this.prisma.verificationCode.count({ where: { userId, purpose, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
    if (recent >= 5) throw new DomainError('RATE_LIMITED', 'Too many codes requested. Try again later.', 429);
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.prisma.verificationCode.create({ data: { userId, purpose, target: dest, codeHash: this.hashCode(code), expiresAt: new Date(Date.now() + (purpose === 'EMAIL_VERIFY' ? 15 : 10) * 60_000) } });
    await this.notify.send({ event: purpose === 'EMAIL_VERIFY' ? 'EMAIL_VERIFY' : 'OTP_CODE', userId, channels: target === 'phone' ? ['SMS'] : ['EMAIL'], vars: { code }, overrideTo: target === 'phone' ? { phone: dest } : { email: dest } });
  }
  async checkOtp(userId: string, purpose: string, code: string): Promise<boolean> {
    const row = await this.prisma.verificationCode.findFirst({ where: { userId, purpose, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
    if (!row || row.attempts >= 5) return false;
    if (!safeEqual(row.codeHash, this.hashCode(code))) {
      await this.prisma.verificationCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
      return false;
    }
    await this.prisma.verificationCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
    return true;
  }

  /** Verifies any second factor. TOTP codes are single-use within their window (replay protection). */
  async verifyFactor(userId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE', code: string, smsPurpose: 'LOGIN_SMS' | 'STEP_UP_SMS' = 'LOGIN_SMS'): Promise<boolean> {
    if (method === 'SMS') return this.checkOtp(userId, smsPurpose, code);
    if (method === 'BACKUP_CODE') {
      const row = await this.prisma.backupCode.findFirst({ where: { userId, usedAt: null, codeHash: this.hashCode(code.trim()) } });
      if (!row) return false;
      await this.prisma.backupCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
      return true;
    }
    const devs = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'TOTP', verifiedAt: { not: null }, revokedAt: null } });
    for (const d of devs) {
      const secret = await this.fe.decrypt(d.secretEnc!, `totp|${userId}`);
      if (authenticator.check(code, secret)) {
        const used = await this.redis.set(`totp:used:${userId}:${code}`, '1', 'EX', 90, 'NX');
        if (used !== 'OK') return false; // replay
        await this.prisma.mfaDevice.update({ where: { id: d.id }, data: { lastUsedAt: new Date() } });
        return true;
      }
    }
    return false;
  }

  // ---------- Passkeys (WebAuthn) ----------
  private get origins(): string[] {
    const list = [...this.cfg.WEBAUTHN_ORIGINS];
    // local development: also accept the dev server on localhost so a passkey can be added without editing env files
    if (this.cfg.NODE_ENV !== 'production') list.push('http://localhost:3000', 'http://localhost:4000');
    return list;
  }

  /**
   * The Relying Party ID MUST be the hostname (or a registrable parent of it) of the page that calls WebAuthn — otherwise the browser
   * refuses with: The RP ID "localhost" is invalid for this domain. We therefore derive it from the real origin instead of trusting a
   * static RP_ID: use RP_ID when it really is the host (or a parent domain of the host); otherwise fall back to the host itself.
   * `origin` is only honoured when it is on the WEBAUTHN_ORIGINS allow-list.
   */
  rp(origin?: string): { rpID: string; origin: string } {
    const allowed = this.origins;
    const o = origin && allowed.includes(origin) ? origin : allowed[0];
    const host = new URL(o).hostname;
    const configured = (this.cfg.RP_ID ?? '').trim().toLowerCase();
    const rpID = configured && (host === configured || host.endsWith(`.${configured}`)) ? configured : host;
    return { rpID, origin: o };
  }

  /** The kinds of passkey a person can add. Every kind still requires user verification (biometric / PIN). */
  static readonly PASSKEY_KINDS = {
    DEVICE: { label: 'This device', attachment: 'platform' as const, resident: 'preferred' as const },              // Face ID, Touch ID, Windows Hello, Android biometrics
    SECURITY_KEY: { label: 'Security key', attachment: 'cross-platform' as const, resident: 'discouraged' as const }, // USB / NFC / Bluetooth hardware key (YubiKey, Titan …)
    PHONE: { label: 'Phone or tablet', attachment: 'cross-platform' as const, resident: 'required' as const },        // use a phone by scanning a QR code (hybrid / caBLE)
    SYNCED: { label: 'Password manager', attachment: undefined, resident: 'required' as const },                      // iCloud Keychain, Google Password Manager, 1Password, Bitwarden …
  };
  async passkeyRegisterOptions(userId: string, email: string, opts: { origin?: string; kind?: keyof typeof MfaService.PASSKEY_KINDS } = {}) {
    const kind = opts.kind && MfaService.PASSKEY_KINDS[opts.kind] ? opts.kind : 'DEVICE';
    const spec = MfaService.PASSKEY_KINDS[kind];
    const { rpID, origin } = this.rp(opts.origin);
    const existing = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'PASSKEY', revokedAt: null } });
    const options = await generateRegistrationOptions({
      rpName: this.cfg.RP_NAME, rpID, userID: new TextEncoder().encode(userId), userName: email, attestationType: 'none',
      excludeCredentials: existing.map((d) => ({ id: d.credentialId!, transports: d.transports as any })),
      authenticatorSelection: { residentKey: spec.resident, userVerification: 'required', ...(spec.attachment ? { authenticatorAttachment: spec.attachment } : {}) },
    });
    await this.redis.set(`pk:reg:${userId}`, JSON.stringify({ challenge: options.challenge, rpID, origin, kind }), 'EX', 300);
    return { ...options, kind, kindLabel: spec.label };
  }
  async passkeyRegisterFinish(userId: string, response: any, label?: string) {
    const raw = await this.redis.get(`pk:reg:${userId}`);
    if (!raw) throw new DomainError('CHALLENGE_EXPIRED', 'Please start again', 422);
    const ctx = JSON.parse(raw) as { challenge: string; rpID: string; origin: string; kind: keyof typeof MfaService.PASSKEY_KINDS };
    const v = await verifyRegistrationResponse({ response, expectedChallenge: ctx.challenge, expectedOrigin: this.origins, expectedRPID: ctx.rpID, requireUserVerification: true });
    if (!v.verified || !v.registrationInfo) throw new DomainError('PASSKEY_INVALID', 'Passkey could not be verified', 422);
    const info = v.registrationInfo as any;
    const name = (label ?? '').trim().slice(0, 60) || MfaService.PASSKEY_KINDS[ctx.kind]?.label || 'Passkey';
    await this.prisma.mfaDevice.create({ data: { userId, kind: 'PASSKEY', label: name, credentialId: Buffer.from(info.credentialID).toString('base64url'), publicKey: Buffer.from(info.credentialPublicKey).toString('base64url'), counter: BigInt(info.counter), transports: response?.response?.transports ?? [], verifiedAt: new Date() } });
    await this.prisma.user.update({ where: { id: userId }, data: { mfaEnrolledAt: new Date() } });
    await this.redis.del(`pk:reg:${userId}`);
  }
  async renameDevice(userId: string, id: string, label: string) {
    const r = await this.prisma.mfaDevice.updateMany({ where: { id, userId, revokedAt: null }, data: { label: label.trim().slice(0, 60) || 'Passkey' } });
    if (!r.count) throw new DomainError('NOT_FOUND', 'Device not found', 404);
  }
  async passkeyAuthOptions(userId: string, ctxKey: string) {
    const devs = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'PASSKEY', revokedAt: null, verifiedAt: { not: null } } });
    const options = await generateAuthenticationOptions({ rpID: this.rp().rpID, userVerification: 'required', allowCredentials: devs.map((d) => ({ id: d.credentialId!, transports: d.transports as any })) });
    await this.redis.set(`pk:auth:${ctxKey}`, options.challenge, 'EX', 300);
    return options;
  }
  async passkeyAuthVerify(userId: string, ctxKey: string, response: any): Promise<boolean> {
    const expectedChallenge = await this.redis.get(`pk:auth:${ctxKey}`);
    if (!expectedChallenge) return false;
    const dev = await this.prisma.mfaDevice.findUnique({ where: { credentialId: response?.id } });
    if (!dev || dev.userId !== userId || dev.revokedAt) return false;
    try {
      const v = await verifyAuthenticationResponse({
        response, expectedChallenge, expectedOrigin: this.origins, expectedRPID: this.rp().rpID, requireUserVerification: true,
        authenticator: { credentialID: Buffer.from(dev.credentialId!, 'base64url'), credentialPublicKey: Buffer.from(dev.publicKey!, 'base64url'), counter: Number(dev.counter), transports: dev.transports as any },
      } as any);
      if (!v.verified) return false;
      await this.prisma.mfaDevice.update({ where: { id: dev.id }, data: { counter: BigInt(v.authenticationInfo.newCounter), lastUsedAt: new Date() } });
      await this.redis.del(`pk:auth:${ctxKey}`);
      return true;
    } catch { return false; }
  }

  listDevices(userId: string) {
    return this.prisma.mfaDevice.findMany({ where: { userId, revokedAt: null, verifiedAt: { not: null } }, select: { id: true, kind: true, label: true, transports: true, createdAt: true, lastUsedAt: true } });
  }
  async revokeDevice(userId: string, id: string) {
    const remaining = await this.prisma.mfaDevice.count({ where: { userId, revokedAt: null, verifiedAt: { not: null }, id: { not: id } } });
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (u.type === 'STAFF' && remaining === 0) throw new DomainError('MFA_REQUIRED', 'Staff accounts must keep at least one second factor', 422);
    await this.prisma.mfaDevice.updateMany({ where: { id, userId }, data: { revokedAt: new Date() } });
  }
  newEnrollmentToken() { return randomToken(24); }
}