import Redis from 'ioredis';
import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { NotificationService } from '../notifications/notification.service';
export declare class MfaService {
    private readonly prisma;
    private readonly fe;
    private readonly notify;
    private readonly redis;
    private readonly cfg;
    constructor(prisma: PrismaService, fe: FieldEncryption, notify: NotificationService, redis: Redis, cfg: AppConfig);
    hashCode(code: string): string;
    totpStart(userId: string, email: string): Promise<{
        deviceId: string;
        secret: string;
        otpauthUri: string;
    }>;
    totpFinish(userId: string, deviceId: string, code: string): Promise<string[]>;
    regenerateBackupCodes(userId: string): Promise<string[]>;
    hasVerifiedFactor(userId: string): Promise<boolean>;
    methods(userId: string, hasPhone: boolean): Promise<string[]>;
    sendOtp(userId: string, purpose: 'LOGIN_SMS' | 'STEP_UP_SMS' | 'PHONE_VERIFY' | 'EMAIL_VERIFY', target: 'phone' | 'email', overrideTo?: string): Promise<void>;
    checkOtp(userId: string, purpose: string, code: string): Promise<boolean>;
    /** Verifies any second factor. TOTP codes are single-use within their window (replay protection). */
    verifyFactor(userId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE', code: string, smsPurpose?: 'LOGIN_SMS' | 'STEP_UP_SMS'): Promise<boolean>;
    private get origins();
    passkeyRegisterOptions(userId: string, email: string): Promise<import("@simplewebauthn/types").PublicKeyCredentialCreationOptionsJSON>;
    passkeyRegisterFinish(userId: string, response: any, label?: string): Promise<void>;
    passkeyAuthOptions(userId: string, ctxKey: string): Promise<import("@simplewebauthn/types").PublicKeyCredentialRequestOptionsJSON>;
    passkeyAuthVerify(userId: string, ctxKey: string, response: any): Promise<boolean>;
    listDevices(userId: string): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        createdAt: Date;
        kind: import(".prisma/client").$Enums.MfaKind;
        label: string;
        lastUsedAt: Date | null;
    }[]>;
    revokeDevice(userId: string, id: string): Promise<void>;
    newEnrollmentToken(): string;
}
