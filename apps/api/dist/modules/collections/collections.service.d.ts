import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export interface ContactDecision {
    allowed: boolean;
    reasons: string[];
}
/**
 * Collections conduct controls. Contact is permitted only when ALL hold:
 *  - an approved country collections-rules profile exists (no rules ⇒ no contact: fail closed)
 *  - inside the permitted local-time window and below the weekly contact cap
 *  - no vulnerability, dispute, hardship, insolvency or deceased hold
 * Third-party contact is blocked unless the market profile explicitly permits it.
 */
export declare class CollectionsService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService);
    canContact(loanId: string, channel: string, now?: Date, thirdParty?: boolean): Promise<ContactDecision>;
    ensureCase(loanId: string, dpd: number, status: string, arrearsMinor: number): Promise<void>;
    queue(auth: AuthContext, q: {
        stage?: string;
        status?: string;
        take: number;
        skip: number;
    }): Promise<{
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
    detail(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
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
        contactPermitted: ContactDecision;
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
    /** Log or SEND a collections action. Contacting actions are checked against conduct rules; refusals are themselves recorded. */
    act(auth: AuthContext, meta: RequestMeta, caseId: string, a: {
        kind: 'CALL' | 'LETTER' | 'SMS' | 'EMAIL' | 'NOTE' | 'REMINDER';
        channel?: string;
        outcome?: string;
        detail?: string;
    }): Promise<{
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
    arrange(auth: AuthContext, meta: RequestMeta, caseId: string, a: {
        kind: 'PROMISE_TO_PAY' | 'INSTALMENT_PLAN' | 'REDUCED_PAYMENT';
        plan: any;
    }): Promise<{
        status: string;
        id: string;
        createdAt: Date;
        approvedBy: string | null;
        kind: string;
        caseId: string;
        plan: import("@prisma/client/runtime/library").JsonValue;
    }>;
    submitHardship(customerId: string, d: any): Promise<{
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
    hardshipQueue(auth: AuthContext): Promise<{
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
    decideHardship(auth: AuthContext, meta: RequestMeta, id: string, d: {
        outcome: 'OFFERED' | 'DECLINED';
        rationale: string;
        relief?: any;
        startDate?: string;
        endDate?: string;
    }): Promise<void>;
    respondToHardshipOffer(customerId: string, id: string, accept: boolean): Promise<{
        ok: boolean;
        next: string;
    }>;
    myHardship(customerId: string): import(".prisma/client").Prisma.PrismaPromise<{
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
    openDispute(customerId: string, d: {
        loanId: string;
        category: string;
        description: string;
        paymentId?: string;
    }): Promise<{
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
    resolveDispute(auth: AuthContext, meta: RequestMeta, id: string, resolution: string, outcome: 'RESOLVED_CUSTOMER' | 'RESOLVED_LENDER'): Promise<void>;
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
    referToLegal(auth: AuthContext, meta: RequestMeta, caseId: string, notes: string): Promise<void>;
}
