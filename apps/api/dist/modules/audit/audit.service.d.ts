import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { Tx, AuthContext, RequestMeta } from '../../common/types';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { AppConfig } from '../../config/config';
export interface AuditInput {
    event: string;
    actorType: 'CUSTOMER' | 'STAFF' | 'SYSTEM' | 'SERVICE';
    actorId?: string | null;
    actorRole?: string | null;
    customerId?: string | null;
    resource: string;
    resourceId?: string | null;
    action: string;
    reason?: string | null;
    result?: 'SUCCESS' | 'DENIED' | 'FAILURE';
    ip?: string | null;
    deviceHash?: string | null;
    sessionId?: string | null;
    details?: Record<string, unknown>;
}
/**
 * Tamper-evident audit trail:
 *  - append-only table (DB triggers + revoked UPDATE/DELETE) with a SHA-256 hash chain (each row commits to the previous)
 *  - never contains secrets: details pass through the redactor (SSNs, passwords, tokens, document numbers, OTPs ... are dropped)
 *  - periodic anchors are shipped to a SEPARATE object-locked (WORM) bucket with independent retention
 * Sensitive operations call `record` BEFORE returning data and fail closed if the audit write fails.
 */
export declare class AuditService {
    private readonly prisma;
    private readonly storage;
    private readonly cfg;
    private readonly log;
    constructor(prisma: PrismaService, storage: ObjectStorage, cfg: AppConfig);
    fromAuth(auth: AuthContext | undefined, meta?: RequestMeta): {
        actorType: "CUSTOMER" | "STAFF" | "SYSTEM";
        actorId: string | null;
        actorRole: string | null;
        sessionId: string | null;
        ip: string | null;
        deviceHash: string | null;
    };
    record(e: AuditInput, tx?: Tx): Promise<void>;
    /** Best-effort variant for non-sensitive events (never throws). */
    recordSafe(e: AuditInput): Promise<void>;
    verifyChain(fromSeq?: bigint, limit?: number): Promise<{
        ok: boolean;
        checked: number;
        brokenAtSeq?: string;
        reason?: string;
    }>;
    /** Anchor the latest range and ship it to the independent WORM bucket (object-lock + separate retention + separate credentials). */
    anchorAndArchive(): Promise<{
        anchored: number;
    } | null>;
    search(q: {
        customerId?: string;
        actorId?: string;
        event?: string;
        resource?: string;
        from?: string;
        to?: string;
        take: number;
        skip: number;
    }): Promise<{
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
}
