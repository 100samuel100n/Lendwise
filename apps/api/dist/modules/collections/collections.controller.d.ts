import { CollectionsService } from './collections.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class CollectionsController {
    private readonly svc;
    constructor(svc: CollectionsService);
    submit(b: any, a: AuthContext): Promise<{
        status: import(".prisma/client").$Enums.HardshipStatus;
        id: string;
        startDate: Date | null;
        endDate: Date | null;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        loanId: string;
        notes: string | null;
        rationale: string | null;
        reasonCode: string;
        requestedRelief: string;
        monthlyIncomeMinor: bigint | null;
        monthlyExpensesMinor: bigint | null;
        assessedBy: string | null;
        reliefGranted: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    mine(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.HardshipStatus;
        id: string;
        startDate: Date | null;
        endDate: Date | null;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        loanId: string;
        notes: string | null;
        rationale: string | null;
        reasonCode: string;
        requestedRelief: string;
        monthlyIncomeMinor: bigint | null;
        monthlyExpensesMinor: bigint | null;
        assessedBy: string | null;
        reliefGranted: import("@prisma/client/runtime/library").JsonValue | null;
    }[]>;
    respond(id: string, b: {
        accept: boolean;
    }, a: AuthContext): Promise<{
        ok: boolean;
        next: string;
    }>;
    dispute(b: any, a: AuthContext): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        description: string;
        customerId: string;
        category: string;
        loanId: string;
        closedAt: Date | null;
        resolution: string | null;
        paymentId: string | null;
        collectionsHold: boolean;
        handledBy: string | null;
    }>;
    queue(a: AuthContext, q: any): Promise<{
        id: string;
        loanId: string;
        loanNumber: string;
        customer: string;
        vulnerable: boolean;
        country: string;
        currency: string;
        dpd: number;
        stage: string;
        status: import(".prisma/client").$Enums.CollectionStatus;
        arrearsMinor: number;
        holdReason: string | null;
        assignedToId: string | null;
        nextActionAt: Date | null;
    }[]>;
    detail(id: string, a: AuthContext, m: RequestMeta): Promise<{
        arrearsMinor: number;
        loan: {
            id: string;
            loanNumber: string;
            currency: string;
            outstandingPrincipalMinor: number;
            customer: {
                id: string;
                legalFirstName: string | null;
                legalLastName: string | null;
                vulnerable: boolean;
            };
        };
        contactPermitted: import("./collections.service").ContactDecision;
        actions: {
            compliance: import("@prisma/client/runtime/library").JsonValue | null;
            id: string;
            createdAt: Date;
            actorId: string | null;
            outcome: string | null;
            kind: string;
            channel: string | null;
            detail: string | null;
            caseId: string;
            templateKey: string | null;
        }[];
        arrangements: {
            status: string;
            id: string;
            createdAt: Date;
            approvedBy: string | null;
            kind: string;
            caseId: string;
            plan: import("@prisma/client/runtime/library").JsonValue;
        }[];
        status: import(".prisma/client").$Enums.CollectionStatus;
        id: string;
        dpd: number;
        outcome: string | null;
        loanId: string;
        closedAt: Date | null;
        assignedToId: string | null;
        stage: string;
        holdReason: string | null;
        lastContactAt: Date | null;
        nextActionAt: Date | null;
        openedAt: Date;
    }>;
    act(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        compliance: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        createdAt: Date;
        actorId: string | null;
        outcome: string | null;
        kind: string;
        channel: string | null;
        detail: string | null;
        caseId: string;
        templateKey: string | null;
    }>;
    arrange(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        approvedBy: string | null;
        kind: string;
        caseId: string;
        plan: import("@prisma/client/runtime/library").JsonValue;
    }>;
    legal(id: string, b: {
        notes: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    hardship(a: AuthContext): Promise<{
        monthlyIncomeMinor: number | null;
        monthlyExpensesMinor: number | null;
        status: import(".prisma/client").$Enums.HardshipStatus;
        id: string;
        startDate: Date | null;
        endDate: Date | null;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        loanId: string;
        notes: string | null;
        rationale: string | null;
        reasonCode: string;
        requestedRelief: string;
        assessedBy: string | null;
        reliefGranted: import("@prisma/client/runtime/library").JsonValue | null;
    }[]>;
    decide(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    disputes(): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        id: string;
        createdAt: Date;
        description: string;
        customerId: string;
        category: string;
        loanId: string;
        closedAt: Date | null;
        resolution: string | null;
        paymentId: string | null;
        collectionsHold: boolean;
        handledBy: string | null;
    }[]>;
    resolve(id: string, b: {
        outcome: 'RESOLVED_CUSTOMER' | 'RESOLVED_LENDER';
        resolution: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
