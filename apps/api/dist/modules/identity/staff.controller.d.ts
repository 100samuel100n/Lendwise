import { StaffCreateSchema } from '@lending/shared';
import { z } from 'zod';
import { StaffService } from './staff.service';
import type { AuthContext, RequestMeta } from '../../common/types';
declare const BreakGlass: z.ZodObject<{
    reason: z.ZodString;
    incidentRef: z.ZodString;
    permissions: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    reason: string;
    incidentRef: string;
    permissions: string[];
}, {
    reason: string;
    incidentRef: string;
    permissions: string[];
}>;
export declare class StaffController {
    private readonly staff;
    constructor(staff: StaffService);
    list(q: any): import(".prisma/client").Prisma.PrismaPromise<({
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
    create(b: z.infer<typeof StaffCreateSchema>, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
        id?: undefined;
    } | {
        id: string;
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    grant(id: string, b: {
        role: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    revoke(id: string, role: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    scope(id: string, b: {
        countries?: string[];
        specialisms?: string[];
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    offboard(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    start(b: z.infer<typeof BreakGlass>, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        expiresAt: Date;
    }>;
    end(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    bgList(): import(".prisma/client").Prisma.PrismaPromise<{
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
    bgReview(id: string, b: {
        outcome: 'JUSTIFIED' | 'NOT_JUSTIFIED' | 'ESCALATED';
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    reviews(): import(".prisma/client").Prisma.PrismaPromise<({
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
    startReview(b: {
        name: string;
        dueInDays?: number;
    }, a: AuthContext): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        startedBy: string;
        dueAt: Date;
        closedAt: Date | null;
    }>;
    decide(id: string, b: {
        decision: 'CERTIFIED' | 'REVOKED';
        comment?: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
}
export {};
