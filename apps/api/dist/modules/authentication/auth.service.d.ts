import Redis from 'ioredis';
import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RateLimiter } from '../../infrastructure/redis/redis.module';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import type { RequestMeta } from '../../common/types';
import { MfaService } from './mfa.service';
import { Audience, SessionService } from './session.service';
type LoginResult = {
    status: 'OK';
    session: {
        token: string;
        csrf: string;
        expiresAt: Date;
    };
    user: {
        id: string;
        type: string;
    };
} | {
    status: 'MFA_REQUIRED';
    challengeId: string;
    methods: string[];
} | {
    status: 'MFA_ENROLLMENT_REQUIRED';
    enrollmentToken: string;
};
export declare class AuthService {
    private readonly prisma;
    private readonly sessions;
    private readonly mfa;
    private readonly audit;
    private readonly notify;
    private readonly rt;
    private readonly limiter;
    private readonly redis;
    private readonly cfg;
    constructor(prisma: PrismaService, sessions: SessionService, mfa: MfaService, audit: AuditService, notify: NotificationService, rt: RealtimePublisher, limiter: RateLimiter, redis: Redis, cfg: AppConfig);
    hash(pw: string): Promise<string>;
    register(dto: {
        email: string;
        password: string;
        country: string;
        preferredLanguage: string;
        accountType: 'INDIVIDUAL' | 'BUSINESS';
    }, meta: RequestMeta): Promise<{
        ok: boolean;
    }>;
    verifyEmail(email: string, code: string): Promise<{
        ok: boolean;
    }>;
    login(dto: {
        email: string;
        password: string;
    }, audience: Audience, meta: RequestMeta): Promise<LoginResult>;
    completeMfa(challengeId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE' | 'PASSKEY', code: string | undefined, passkeyResponse: any, meta: RequestMeta): Promise<LoginResult>;
    requestLoginSms(challengeId: string): Promise<{
        ok: boolean;
    }>;
    passkeyChallenge(challengeId: string): Promise<import("@simplewebauthn/types").PublicKeyCredentialRequestOptionsJSON>;
    /**
   * Sign-in whose FIRST factor (proof of the e-mail address) was established by Google. Everything after that matches a password
   * sign-in: lockout state, risk assessment, mandatory MFA for staff, MFA for customers who enabled it, session issuing.
   * Only customers can be CREATED this way; staff accounts must already exist (they are provisioned by an administrator or the seed).
   */
    loginWithGoogle(email: string, meta: RequestMeta): Promise<{
        result: LoginResult;
        audience: Audience;
        created: boolean;
    }>;
    private issue;
    private assessRisk;
    private loginEvent;
    enrolmentStart(token: string): Promise<{
        deviceId: string;
        secret: string;
        otpauthUri: string;
    }>;
    enrolmentFinish(token: string, deviceId: string, code: string, meta: RequestMeta): Promise<{
        backupCodes: string[];
        status: "OK";
        session: {
            token: string;
            csrf: string;
            expiresAt: Date;
        };
        user: {
            id: string;
            type: string;
        };
    } | {
        backupCodes: string[];
        status: "MFA_REQUIRED";
        challengeId: string;
        methods: string[];
    } | {
        backupCodes: string[];
        status: "MFA_ENROLLMENT_REQUIRED";
        enrollmentToken: string;
    }>;
    stepUp(sessionId: string, userId: string, method: 'TOTP' | 'SMS' | 'BACKUP_CODE' | 'PASSKEY', code: string | undefined, passkeyResponse: any): Promise<{
        ok: boolean;
    }>;
    stepUpOptions(sessionId: string, userId: string): Promise<{
        methods: string[];
        passkey: import("@simplewebauthn/types").PublicKeyCredentialRequestOptionsJSON | undefined;
    }>;
    stepUpSms(userId: string): Promise<{
        ok: boolean;
    }>;
    changePassword(userId: string, email: string, current: string, next: string, keepSessionId: string): Promise<void>;
    private setPassword;
    /** Which audience (and therefore which session cookie / landing area) an email address signs in to. Unknown ⇒ CUSTOMER so that responses are identical. */
    audienceFor(email: string): Promise<Audience>;
    requestReset(email: string): Promise<{
        ok: boolean;
    }>;
    resetPassword(token: string, password: string): Promise<{
        ok: boolean;
    }>;
    phoneStart(userId: string, phone: string): Promise<void>;
    phoneFinish(userId: string, code: string): Promise<void>;
    loginHistory(userId: string): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        userAgent: string | null;
        ip: string | null;
        geoCountry: string | null;
        createdAt: Date;
        result: string;
        riskFlags: string[];
    }[]>;
}
export {};
