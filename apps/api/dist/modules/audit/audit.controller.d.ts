import { AuditService } from './audit.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class AuditController {
    private readonly audit;
    constructor(audit: AuditService);
    events(q: any, auth: AuthContext, meta: RequestMeta): Promise<{
        rows: {
            seq: string;
            id: string;
            deviceHash: string | null;
            ip: string | null;
            result: string;
            event: string;
            ts: Date;
            actorType: string;
            actorId: string | null;
            actorRole: string | null;
            customerId: string | null;
            resource: string;
            resourceId: string | null;
            action: string;
            reason: string | null;
            sessionId: string | null;
            details: import("@prisma/client/runtime/library").JsonValue | null;
            prevHash: string;
            hash: string;
        }[];
        total: number;
    }>;
    verify(from?: string, limit?: string): Promise<{
        ok: boolean;
        checked: number;
        brokenAtSeq?: string;
        reason?: string;
    }>;
}
