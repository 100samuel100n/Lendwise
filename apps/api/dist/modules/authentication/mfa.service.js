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
exports.MfaService = void 0;
const common_1 = require("@nestjs/common");
const otplib_1 = require("otplib");
const node_crypto_1 = require("node:crypto");
const ioredis_1 = __importDefault(require("ioredis"));
const server_1 = require("@simplewebauthn/server");
const config_1 = require("../../config/config");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const field_encryption_service_1 = require("../../infrastructure/encryption/field-encryption.service");
const redis_module_1 = require("../../infrastructure/redis/redis.module");
const notification_service_1 = require("../notifications/notification.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
otplib_1.authenticator.options = { window: 1, step: 30, digits: 6 };
let MfaService = class MfaService {
    prisma;
    fe;
    notify;
    redis;
    cfg;
    constructor(prisma, fe, notify, redis, cfg) {
        this.prisma = prisma;
        this.fe = fe;
        this.notify = notify;
        this.redis = redis;
        this.cfg = cfg;
    }
    hashCode(code) { return (0, node_crypto_1.createHmac)('sha256', this.cfg.SESSION_SECRET).update(code).digest('hex'); }
    // ---------- TOTP ----------
    async totpStart(userId, email) {
        const secret = otplib_1.authenticator.generateSecret(20);
        const dev = await this.prisma.mfaDevice.create({ data: { userId, kind: 'TOTP', label: 'Authenticator app', secretEnc: await this.fe.encrypt(secret, `totp|${userId}`) } });
        return { deviceId: dev.id, secret, otpauthUri: otplib_1.authenticator.keyuri(email, this.cfg.RP_NAME, secret) };
    }
    async totpFinish(userId, deviceId, code) {
        const dev = await this.prisma.mfaDevice.findFirst({ where: { id: deviceId, userId, kind: 'TOTP', verifiedAt: null, revokedAt: null } });
        if (!dev)
            throw new http_1.DomainError('NOT_FOUND', 'Enrolment not found', 404);
        const secret = await this.fe.decrypt(dev.secretEnc, `totp|${userId}`);
        if (!otplib_1.authenticator.check(code, secret))
            throw new http_1.DomainError('MFA_INVALID', 'That code is not correct', 422);
        await this.prisma.mfaDevice.update({ where: { id: dev.id }, data: { verifiedAt: new Date() } });
        await this.prisma.user.update({ where: { id: userId }, data: { mfaEnrolledAt: new Date() } });
        return this.regenerateBackupCodes(userId);
    }
    async regenerateBackupCodes(userId) {
        await this.prisma.backupCode.deleteMany({ where: { userId } });
        const codes = Array.from({ length: 10 }, () => `${(0, node_crypto_1.randomInt)(10000, 99999)}-${(0, node_crypto_1.randomInt)(10000, 99999)}`);
        await this.prisma.backupCode.createMany({ data: codes.map((c) => ({ userId, codeHash: this.hashCode(c) })) });
        return codes; // shown once
    }
    async hasVerifiedFactor(userId) {
        return (await this.prisma.mfaDevice.count({ where: { userId, verifiedAt: { not: null }, revokedAt: null } })) > 0;
    }
    async methods(userId, hasPhone) {
        const d = await this.prisma.mfaDevice.findMany({ where: { userId, verifiedAt: { not: null }, revokedAt: null }, select: { kind: true } });
        const m = new Set(d.map((x) => x.kind));
        if (hasPhone)
            m.add('SMS');
        if ((await this.prisma.backupCode.count({ where: { userId, usedAt: null } })) > 0)
            m.add('BACKUP_CODE');
        return [...m];
    }
    // ---------- SMS / email OTP ----------
    async sendOtp(userId, purpose, target, overrideTo) {
        const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
        const dest = overrideTo ?? (target === 'phone' ? user.phone : user.email);
        if (!dest)
            throw new http_1.DomainError('NO_DESTINATION', 'No verified phone number on file', 422);
        const recent = await this.prisma.verificationCode.count({ where: { userId, purpose, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } } });
        if (recent >= 5)
            throw new http_1.DomainError('RATE_LIMITED', 'Too many codes requested. Try again later.', 429);
        const code = String((0, node_crypto_1.randomInt)(0, 1_000_000)).padStart(6, '0');
        await this.prisma.verificationCode.create({ data: { userId, purpose, target: dest, codeHash: this.hashCode(code), expiresAt: new Date(Date.now() + (purpose === 'EMAIL_VERIFY' ? 15 : 10) * 60_000) } });
        await this.notify.send({ event: purpose === 'EMAIL_VERIFY' ? 'EMAIL_VERIFY' : 'OTP_CODE', userId, channels: target === 'phone' ? ['SMS'] : ['EMAIL'], vars: { code }, overrideTo: target === 'phone' ? { phone: dest } : { email: dest } });
    }
    async checkOtp(userId, purpose, code) {
        const row = await this.prisma.verificationCode.findFirst({ where: { userId, purpose, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } });
        if (!row || row.attempts >= 5)
            return false;
        if (!(0, envelope_1.safeEqual)(row.codeHash, this.hashCode(code))) {
            await this.prisma.verificationCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
            return false;
        }
        await this.prisma.verificationCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } });
        return true;
    }
    /** Verifies any second factor. TOTP codes are single-use within their window (replay protection). */
    async verifyFactor(userId, method, code, smsPurpose = 'LOGIN_SMS') {
        if (method === 'SMS')
            return this.checkOtp(userId, smsPurpose, code);
        if (method === 'BACKUP_CODE') {
            const row = await this.prisma.backupCode.findFirst({ where: { userId, usedAt: null, codeHash: this.hashCode(code.trim()) } });
            if (!row)
                return false;
            await this.prisma.backupCode.update({ where: { id: row.id }, data: { usedAt: new Date() } });
            return true;
        }
        const devs = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'TOTP', verifiedAt: { not: null }, revokedAt: null } });
        for (const d of devs) {
            const secret = await this.fe.decrypt(d.secretEnc, `totp|${userId}`);
            if (otplib_1.authenticator.check(code, secret)) {
                const used = await this.redis.set(`totp:used:${userId}:${code}`, '1', 'EX', 90, 'NX');
                if (used !== 'OK')
                    return false; // replay
                await this.prisma.mfaDevice.update({ where: { id: d.id }, data: { lastUsedAt: new Date() } });
                return true;
            }
        }
        return false;
    }
    // ---------- Passkeys (WebAuthn) ----------
    get origins() { return this.cfg.WEBAUTHN_ORIGINS; }
    async passkeyRegisterOptions(userId, email) {
        const existing = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'PASSKEY', revokedAt: null } });
        const options = await (0, server_1.generateRegistrationOptions)({
            rpName: this.cfg.RP_NAME, rpID: this.cfg.RP_ID, userID: new TextEncoder().encode(userId), userName: email, attestationType: 'none',
            excludeCredentials: existing.map((d) => ({ id: d.credentialId, transports: d.transports })),
            authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
        });
        await this.redis.set(`pk:reg:${userId}`, options.challenge, 'EX', 300);
        return options;
    }
    async passkeyRegisterFinish(userId, response, label) {
        const expectedChallenge = await this.redis.get(`pk:reg:${userId}`);
        if (!expectedChallenge)
            throw new http_1.DomainError('CHALLENGE_EXPIRED', 'Please start again', 422);
        const v = await (0, server_1.verifyRegistrationResponse)({ response, expectedChallenge, expectedOrigin: this.origins, expectedRPID: this.cfg.RP_ID, requireUserVerification: true });
        if (!v.verified || !v.registrationInfo)
            throw new http_1.DomainError('PASSKEY_INVALID', 'Passkey could not be verified', 422);
        const info = v.registrationInfo;
        await this.prisma.mfaDevice.create({ data: { userId, kind: 'PASSKEY', label: label ?? 'Passkey', credentialId: Buffer.from(info.credentialID).toString('base64url'), publicKey: Buffer.from(info.credentialPublicKey).toString('base64url'), counter: BigInt(info.counter), transports: response?.response?.transports ?? [], verifiedAt: new Date() } });
        await this.prisma.user.update({ where: { id: userId }, data: { mfaEnrolledAt: new Date() } });
        await this.redis.del(`pk:reg:${userId}`);
    }
    async passkeyAuthOptions(userId, ctxKey) {
        const devs = await this.prisma.mfaDevice.findMany({ where: { userId, kind: 'PASSKEY', revokedAt: null, verifiedAt: { not: null } } });
        const options = await (0, server_1.generateAuthenticationOptions)({ rpID: this.cfg.RP_ID, userVerification: 'required', allowCredentials: devs.map((d) => ({ id: d.credentialId, transports: d.transports })) });
        await this.redis.set(`pk:auth:${ctxKey}`, options.challenge, 'EX', 300);
        return options;
    }
    async passkeyAuthVerify(userId, ctxKey, response) {
        const expectedChallenge = await this.redis.get(`pk:auth:${ctxKey}`);
        if (!expectedChallenge)
            return false;
        const dev = await this.prisma.mfaDevice.findUnique({ where: { credentialId: response?.id } });
        if (!dev || dev.userId !== userId || dev.revokedAt)
            return false;
        try {
            const v = await (0, server_1.verifyAuthenticationResponse)({
                response, expectedChallenge, expectedOrigin: this.origins, expectedRPID: this.cfg.RP_ID, requireUserVerification: true,
                authenticator: { credentialID: Buffer.from(dev.credentialId, 'base64url'), credentialPublicKey: Buffer.from(dev.publicKey, 'base64url'), counter: Number(dev.counter), transports: dev.transports },
            });
            if (!v.verified)
                return false;
            await this.prisma.mfaDevice.update({ where: { id: dev.id }, data: { counter: BigInt(v.authenticationInfo.newCounter), lastUsedAt: new Date() } });
            await this.redis.del(`pk:auth:${ctxKey}`);
            return true;
        }
        catch {
            return false;
        }
    }
    listDevices(userId) {
        return this.prisma.mfaDevice.findMany({ where: { userId, revokedAt: null, verifiedAt: { not: null } }, select: { id: true, kind: true, label: true, createdAt: true, lastUsedAt: true } });
    }
    async revokeDevice(userId, id) {
        const remaining = await this.prisma.mfaDevice.count({ where: { userId, revokedAt: null, verifiedAt: { not: null }, id: { not: id } } });
        const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
        if (u.type === 'STAFF' && remaining === 0)
            throw new http_1.DomainError('MFA_REQUIRED', 'Staff accounts must keep at least one second factor', 422);
        await this.prisma.mfaDevice.updateMany({ where: { id, userId }, data: { revokedAt: new Date() } });
    }
    newEnrollmentToken() { return (0, envelope_1.randomToken)(24); }
};
exports.MfaService = MfaService;
exports.MfaService = MfaService = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Inject)(redis_module_1.REDIS)),
    __param(4, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, field_encryption_service_1.FieldEncryption, notification_service_1.NotificationService, ioredis_1.default, Object])
], MfaService);
//# sourceMappingURL=mfa.service.js.map