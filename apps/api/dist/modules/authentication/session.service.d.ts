import type { Response } from 'express';
import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { RequestMeta } from '../../common/types';
export type Audience = 'CUSTOMER' | 'STAFF';
export declare const sha: (s: string) => string;
/**
 * Server-side opaque sessions (not self-contained JWTs): instantly revocable, bound to device/IP context,
 * idle + absolute timeouts, httpOnly + Secure + SameSite=Strict cookie, double-submit CSRF token.
 */
export declare class SessionService {
    private readonly prisma;
    private readonly cfg;
    constructor(prisma: PrismaService, cfg: AppConfig);
    cookieNames(a: Audience): {
        sid: string;
        csrf: string;
    };
    private limits;
    create(userId: string, audience: Audience, meta: RequestMeta, opts: {
        mfaVerified: boolean;
        stepUp?: {
            method: string;
        };
        breakGlass?: boolean;
    }): Promise<{
        token: string;
        csrf: string;
        session: {
            id: string;
            tokenHash: string;
            userId: string;
            audience: import(".prisma/client").$Enums.UserType;
            csrfHash: string;
            deviceHash: string | null;
            userAgent: string | null;
            ip: string | null;
            geo: import("@prisma/client/runtime/library").JsonValue | null;
            geoCountry: string | null;
            mfaVerifiedAt: Date | null;
            stepUpAt: Date | null;
            stepUpMethod: string | null;
            breakGlass: boolean;
            createdAt: Date;
            lastSeenAt: Date;
            idleExpiresAt: Date;
            expiresAt: Date;
            revokedAt: Date | null;
            revokeReason: string | null;
        };
    }>;
    setCookies(res: Response, a: Audience, token: string, csrf: string, expiresAt: Date): void;
    clearCookies(res: Response, a: Audience): void;
    resolve(token: string, audience: Audience): Promise<{
        id: string;
        tokenHash: string;
        userId: string;
        audience: import(".prisma/client").$Enums.UserType;
        csrfHash: string;
        deviceHash: string | null;
        userAgent: string | null;
        ip: string | null;
        geo: import("@prisma/client/runtime/library").JsonValue | null;
        geoCountry: string | null;
        mfaVerifiedAt: Date | null;
        stepUpAt: Date | null;
        stepUpMethod: string | null;
        breakGlass: boolean;
        createdAt: Date;
        lastSeenAt: Date;
        idleExpiresAt: Date;
        expiresAt: Date;
        revokedAt: Date | null;
        revokeReason: string | null;
    } | null>;
    /** Read-only check used by the public site to show "Go to your dashboard". Never extends or revokes a session. */
    peek(token: string, audience: Audience): Promise<{
        userId: string;
        audience: import(".prisma/client").$Enums.UserType;
        idleExpiresAt: Date;
        expiresAt: Date;
        revokedAt: Date | null;
    } | null>;
    markStepUp(id: string, method: string): import(".prisma/client").Prisma.Prisma__SessionClient<{
        id: string;
        tokenHash: string;
        userId: string;
        audience: import(".prisma/client").$Enums.UserType;
        csrfHash: string;
        deviceHash: string | null;
        userAgent: string | null;
        ip: string | null;
        geo: import("@prisma/client/runtime/library").JsonValue | null;
        geoCountry: string | null;
        mfaVerifiedAt: Date | null;
        stepUpAt: Date | null;
        stepUpMethod: string | null;
        breakGlass: boolean;
        createdAt: Date;
        lastSeenAt: Date;
        idleExpiresAt: Date;
        expiresAt: Date;
        revokedAt: Date | null;
        revokeReason: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    revoke(id: string, reason: string): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
    revokeAll(userId: string, reason: string, exceptId?: string): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
    list(userId: string): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        userAgent: string | null;
        ip: string | null;
        geoCountry: string | null;
        createdAt: Date;
        lastSeenAt: Date;
    }[]>;
}
