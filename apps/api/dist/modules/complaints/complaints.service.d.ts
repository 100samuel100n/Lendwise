import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ComplaintsService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService);
    submit(customerId: string, userId: string, d: {
        category: string;
        description: string;
        loanId?: string;
        applicationId?: string;
        vulnerable?: boolean;
    }): Promise<{
        id: string;
        reference: string;
        acknowledgeBy: Date;
        resolveBy: Date;
    }>;
    mine(customerId: string): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.ComplaintStatus;
        id: string;
        createdAt: Date;
        category: string;
        reference: string;
        resolution: string | null;
        resolveDueAt: Date;
    }[]>;
    queue(auth: AuthContext, q: any): Promise<{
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
    detail(auth: AuthContext, id: string): Promise<{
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
    act(auth: AuthContext, meta: RequestMeta, id: string, d: {
        action: 'ACKNOWLEDGE' | 'ASSIGN' | 'NOTE' | 'RESOLVE' | 'ESCALATE' | 'REFER_REGULATOR';
        note?: string;
        resolution?: string;
        redressMinor?: number;
        rootCause?: string;
    }): Promise<void>;
    /** Root-cause analytics for management information. */
    insights(): Promise<{
        byCategory: (import(".prisma/client").Prisma.PickEnumerable<import(".prisma/client").Prisma.ComplaintGroupByOutputType, ("country" | "category")[]> & {
            _count: number;
        })[];
        rootCauses: (import(".prisma/client").Prisma.PickEnumerable<import(".prisma/client").Prisma.ComplaintGroupByOutputType, "rootCause"[]> & {
            _count: number;
        })[];
        overdue: number;
    }>;
}
