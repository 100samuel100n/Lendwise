import { AmlService } from './aml.service';
import { ScreeningService } from './screening.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class AmlController {
    private readonly aml;
    private readonly screening;
    constructor(aml: AmlService, screening: ScreeningService);
    alerts(q: any): import(".prisma/client").Prisma.PrismaPromise<{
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
    }[]>;
    resolve(id: string, b: {
        resolution: 'CLEARED' | 'CONFIRMED' | 'ESCALATED';
        note: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    cases(q: any): import(".prisma/client").Prisma.PrismaPromise<{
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
    detail(id: string, a: AuthContext, m: RequestMeta): Promise<{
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
    open(b: any, a: AuthContext, m: RequestMeta): Promise<{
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
    event(id: string, b: {
        kind: string;
        detail: any;
    }, a: AuthContext): Promise<{
        id: string;
        createdAt: Date;
        actorId: string | null;
        kind: string;
        detail: import("@prisma/client/runtime/library").JsonValue | null;
        caseId: string;
    }>;
    escalate(id: string, b: {
        toUserId?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    close(id: string, b: {
        outcome: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    lists(): Promise<{
        ageDays: number;
        stale: boolean;
        name: string;
        id: string;
        active: boolean;
        version: string | null;
        authority: string | null;
        listType: import(".prisma/client").$Enums.ListType;
        entryCount: number;
        loadedAt: Date;
        loadedBy: string | null;
    }[]>;
    import(b: any, a: AuthContext, m: RequestMeta): Promise<{
        sourceId: string;
        entries: number;
    }>;
}
