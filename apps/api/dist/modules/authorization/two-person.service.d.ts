import { TWO_PERSON_ACTIONS, Permission } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { AuthContext, Tx } from '../../common/types';
/**
 * Two-person rule: a second, different, authorised person must approve; approval is bound to a payload hash,
 * expires, and is single-use (consumed by the executing service). Required for: identifier reveal, bank detail
 * changes, high-value disbursement, loan balance/terms changes, sensitive exports, privileged role grants.
 */
export declare class TwoPersonService {
    private readonly prisma;
    private readonly audit;
    constructor(prisma: PrismaService, audit: AuditService);
    request(auth: AuthContext, a: {
        action: (typeof TWO_PERSON_ACTIONS)[number];
        resourceType: string;
        resourceId: string;
        payload: Record<string, unknown>;
        ttlMinutes?: number;
    }, tx?: Tx): Promise<{
        status: import(".prisma/client").$Enums.TwoPersonStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date;
        payload: import("@prisma/client/runtime/library").JsonValue;
        resourceId: string;
        action: string;
        resourceType: string;
        requesterId: string;
        payloadHash: string;
        approverId: string | null;
        decidedAt: Date | null;
        comment: string | null;
        consumedAt: Date | null;
    }>;
    /** `approvePermission` is the permission the approver must hold for that action type. */
    decide(auth: AuthContext, id: string, approve: boolean, approvePermission: Permission, comment?: string): Promise<{
        status: import(".prisma/client").$Enums.TwoPersonStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date;
        payload: import("@prisma/client/runtime/library").JsonValue;
        resourceId: string;
        action: string;
        resourceType: string;
        requesterId: string;
        payloadHash: string;
        approverId: string | null;
        decidedAt: Date | null;
        comment: string | null;
        consumedAt: Date | null;
    }>;
    /** Single-use: marks CONSUMED. The payload hash must match what was approved. */
    consume(requesterId: string, action: string, resourceType: string, resourceId: string, payload: Record<string, unknown>, tx?: Tx): Promise<string>;
    pending(approverId: string, action?: string): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.TwoPersonStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date;
        payload: import("@prisma/client/runtime/library").JsonValue;
        resourceId: string;
        action: string;
        resourceType: string;
        requesterId: string;
        payloadHash: string;
        approverId: string | null;
        decidedAt: Date | null;
        comment: string | null;
        consumedAt: Date | null;
    }[]>;
}
