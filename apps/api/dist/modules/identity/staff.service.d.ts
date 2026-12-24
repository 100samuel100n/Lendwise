import { StaffCreateSchema } from '@lending/shared';
import { z } from 'zod';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { AuthService } from '../authentication/auth.service';
import { SessionService } from '../authentication/session.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare const PRIVILEGED_ROLES: string[];
export declare class StaffService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly twoPerson;
    private readonly auth;
    private readonly sessions;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, twoPerson: TwoPersonService, auth: AuthService, sessions: SessionService);
    list(q: {
        status?: string;
        role?: string;
    }): import(".prisma/client").Prisma.PrismaPromise<({
        user: {
            status: import(".prisma/client").$Enums.UserStatus;
            email: string;
            mfaEnrolledAt: Date | null;
            lastLoginAt: Date | null;
        };
        roles: {
            role: string;
            grantedAt: Date;
        }[];
    } & {
        status: import(".prisma/client").$Enums.StaffStatus;
        userId: string;
        createdAt: Date;
        fullName: string;
        department: string | null;
        managerId: string | null;
        countries: string[];
        specialisms: string[];
        employmentEndedAt: Date | null;
        lastAccessReviewAt: Date | null;
    })[]>;
    /** Create staff. Privileged roles require a prior approved two-person request; the new person must enrol MFA at first login. */
    create(actor: AuthContext, dto: z.infer<typeof StaffCreateSchema>, meta: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
        id?: undefined;
    } | {
        id: string;
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    grantRole(actor: AuthContext, userId: string, role: string, meta: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    revokeRole(actor: AuthContext, userId: string, role: string, meta: RequestMeta): Promise<void>;
    updateScope(actor: AuthContext, userId: string, data: {
        countries?: string[];
        specialisms?: string[];
    }, meta: RequestMeta): Promise<void>;
    /** Immediate offboarding: no residual access (sessions, passkeys/TOTP, roles all revoked). */
    offboard(actor: AuthContext, userId: string, reason: string, meta: RequestMeta): Promise<void>;
    startBreakGlass(actor: AuthContext, dto: {
        reason: string;
        incidentRef: string;
        permissions: string[];
    }, meta: RequestMeta): Promise<{
        id: string;
        expiresAt: Date;
    }>;
    endBreakGlass(actor: AuthContext, id: string): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
    breakGlassSessions(): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        expiresAt: Date;
        reason: string;
        scope: import("@prisma/client/runtime/library").JsonValue;
        staffUserId: string;
        incidentRef: string;
        startedAt: Date;
        endedAt: Date | null;
        reviewedBy: string | null;
        reviewedAt: Date | null;
        reviewOutcome: string | null;
    }[]>;
    reviewBreakGlass(actor: AuthContext, id: string, outcome: string, meta: RequestMeta): Promise<void>;
    startAccessReview(actor: AuthContext, name: string, dueInDays: number): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        startedBy: string;
        dueAt: Date;
        closedAt: Date | null;
    }>;
    accessReviews(): import(".prisma/client").Prisma.PrismaPromise<({
        items: {
            decision: string;
            id: string;
            roles: string[];
            decidedAt: Date | null;
            comment: string | null;
            staffUserId: string;
            reviewerId: string | null;
            reviewId: string;
        }[];
    } & {
        name: string;
        id: string;
        createdAt: Date;
        startedBy: string;
        dueAt: Date;
        closedAt: Date | null;
    })[]>;
    decideReviewItem(actor: AuthContext, itemId: string, decision: 'CERTIFIED' | 'REVOKED', comment?: string): Promise<void>;
}
