import { ComplaintsService } from './complaints.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ComplaintsController {
    private readonly svc;
    constructor(svc: ComplaintsService);
    submit(b: any, a: AuthContext): Promise<{
        id: string;
        reference: string;
        acknowledgeBy: Date;
        resolveBy: Date;
    }>;
    mine(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.ComplaintStatus;
        id: string;
        createdAt: Date;
        category: string;
        reference: string;
        resolution: string | null;
        resolveDueAt: Date;
    }[]>;
    queue(a: AuthContext, q: any): Promise<{
        redressMinor: number | null;
        ackOverdue: boolean;
        resolveOverdue: boolean;
        status: import(".prisma/client").$Enums.ComplaintStatus;
        id: string;
        createdAt: Date;
        country: string;
        description: string;
        customerId: string;
        category: string;
        loanId: string | null;
        reference: string;
        vulnerable: boolean;
        closedAt: Date | null;
        applicationId: string | null;
        acknowledgedAt: Date | null;
        resolution: string | null;
        ackDueAt: Date;
        resolveDueAt: Date;
        investigatorId: string | null;
        rootCause: string | null;
        regulatorReferred: boolean;
    }[]>;
    insights(): Promise<{
        byCategory: (import(".prisma/client").Prisma.PickEnumerable<import(".prisma/client").Prisma.ComplaintGroupByOutputType, ("country" | "category")[]> & {
            _count: number;
        })[];
        rootCauses: (import(".prisma/client").Prisma.PickEnumerable<import(".prisma/client").Prisma.ComplaintGroupByOutputType, "rootCause"[]> & {
            _count: number;
        })[];
        overdue: number;
    }>;
    detail(id: string, a: AuthContext): Promise<{
        redressMinor: number | null;
        events: {
            id: string;
            createdAt: Date;
            actorType: string;
            actorId: string | null;
            kind: string;
            detail: string | null;
            complaintId: string;
        }[];
        status: import(".prisma/client").$Enums.ComplaintStatus;
        id: string;
        createdAt: Date;
        country: string;
        description: string;
        customerId: string;
        category: string;
        loanId: string | null;
        reference: string;
        vulnerable: boolean;
        closedAt: Date | null;
        applicationId: string | null;
        acknowledgedAt: Date | null;
        resolution: string | null;
        ackDueAt: Date;
        resolveDueAt: Date;
        investigatorId: string | null;
        rootCause: string | null;
        regulatorReferred: boolean;
    }>;
    act(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
