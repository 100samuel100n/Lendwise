import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { ScreeningService } from './screening.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class AmlService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly screening;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, screening: ScreeningService);
    cases(q: {
        status?: string;
        type?: string;
        take: number;
        skip: number;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        type: import(".prisma/client").$Enums.CaseType;
        status: import(".prisma/client").$Enums.CaseStatus;
        priority: number;
        id: string;
        customerId: string | null;
        outcome: string | null;
        loanId: string | null;
        reference: string;
        dueAt: Date | null;
        closedAt: Date | null;
        applicationId: string | null;
        assignedToId: string | null;
        openedAt: Date;
        summary: string;
        escalatedToId: string | null;
        openedBy: string | null;
    }[]>;
    caseDetail(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        screening: {
            status: import(".prisma/client").$Enums.ScreeningStatus;
            id: string;
            createdAt: Date;
            reviewedBy: string | null;
            reviewedAt: Date | null;
            applicationId: string | null;
            listType: import(".prisma/client").$Enums.ListType;
            subjectType: string;
            subjectId: string;
            queryName: string;
            matches: import("@prisma/client/runtime/library").JsonValue;
            highestScore: import("@prisma/client/runtime/library").Decimal;
            resolution: string | null;
        }[];
        events: {
            id: string;
            createdAt: Date;
            actorId: string | null;
            kind: string;
            detail: import("@prisma/client/runtime/library").JsonValue | null;
            caseId: string;
        }[];
        type: import(".prisma/client").$Enums.CaseType;
        status: import(".prisma/client").$Enums.CaseStatus;
        priority: number;
        id: string;
        customerId: string | null;
        outcome: string | null;
        loanId: string | null;
        reference: string;
        dueAt: Date | null;
        closedAt: Date | null;
        applicationId: string | null;
        assignedToId: string | null;
        openedAt: Date;
        summary: string;
        escalatedToId: string | null;
        openedBy: string | null;
    }>;
    open(auth: AuthContext, meta: RequestMeta, d: {
        type: string;
        summary: string;
        customerId?: string;
        applicationId?: string;
        loanId?: string;
        priority?: number;
    }): Promise<{
        type: import(".prisma/client").$Enums.CaseType;
        status: import(".prisma/client").$Enums.CaseStatus;
        priority: number;
        id: string;
        customerId: string | null;
        outcome: string | null;
        loanId: string | null;
        reference: string;
        dueAt: Date | null;
        closedAt: Date | null;
        applicationId: string | null;
        assignedToId: string | null;
        openedAt: Date;
        summary: string;
        escalatedToId: string | null;
        openedBy: string | null;
    }>;
    addEvent(auth: AuthContext, id: string, kind: string, detail: unknown): Promise<{
        id: string;
        createdAt: Date;
        actorId: string | null;
        kind: string;
        detail: import("@prisma/client/runtime/library").JsonValue | null;
        caseId: string;
    }>;
    escalate(auth: AuthContext, meta: RequestMeta, id: string, toUserId?: string): Promise<void>;
    close(auth: AuthContext, meta: RequestMeta, id: string, outcome: string): Promise<void>;
    /** Ongoing monitoring (daily): typologies relevant to lending. Thresholds are configuration (SystemSetting aml.thresholds), not code. */
    monitor(): Promise<{
        raised: number;
    }>;
    /** Periodic re-screening of active customers against refreshed lists. */
    rescreenActive(batch?: number): Promise<{
        screened: number;
        alerts: number;
    }>;
}
