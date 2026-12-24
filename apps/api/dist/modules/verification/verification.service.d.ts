import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { NotificationService } from '../notifications/notification.service';
import { IdentitySourcePort } from '../../integrations/adapters';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Identity verification.
 *   DOCUMENT INSPECTION (is the document well-formed, unexpired, consistent, unaltered?)  ≠
 *   AUTHORITATIVE VERIFICATION (does an authoritative source confirm this person/identity?).
 * Auto-VERIFIED requires an authoritative MATCH. Markets that require an authoritative source can never be satisfied by manual review alone.
 */
export declare class VerificationService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly compliance;
    private readonly notify;
    private readonly source;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, compliance: ComplianceService, notify: NotificationService, source: IdentitySourcePort);
    private ev;
    startIdentity(applicationId: string): Promise<{
        caseId: string;
        status: string;
        confidence: number;
    }>;
    private runIdentity;
    queue(q: {
        status?: string;
        type?: string;
        take: number;
        skip: number;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        type: import(".prisma/client").$Enums.VerificationType;
        status: import(".prisma/client").$Enums.VerificationStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date | null;
        country: string;
        updatedAt: Date;
        customerId: string;
        decidedAt: Date | null;
        reference: string;
        reviewerId: string | null;
        applicationId: string | null;
        source: import(".prisma/client").$Enums.VerificationSource;
        identityConfidence: number | null;
        evidence: import("@prisma/client/runtime/library").JsonValue | null;
        evidenceDocumentIds: string[];
        rejectionReason: string | null;
    }[]>;
    detail(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        events: {
            id: string;
            createdAt: Date;
            actorType: string;
            actorId: string | null;
            kind: string;
            detail: import("@prisma/client/runtime/library").JsonValue | null;
            caseId: string;
        }[];
    } & {
        type: import(".prisma/client").$Enums.VerificationType;
        status: import(".prisma/client").$Enums.VerificationStatus;
        id: string;
        createdAt: Date;
        expiresAt: Date | null;
        country: string;
        updatedAt: Date;
        customerId: string;
        decidedAt: Date | null;
        reference: string;
        reviewerId: string | null;
        applicationId: string | null;
        source: import(".prisma/client").$Enums.VerificationSource;
        identityConfidence: number | null;
        evidence: import("@prisma/client/runtime/library").JsonValue | null;
        evidenceDocumentIds: string[];
        rejectionReason: string | null;
    }>;
    decide(auth: AuthContext, meta: RequestMeta, id: string, decision: 'VERIFIED' | 'REJECTED', notes: string): Promise<void>;
    afterDecision(applicationId: string): Promise<void>;
    decideAddress(auth: AuthContext, meta: RequestMeta, customerId: string, decision: 'VERIFIED' | 'REJECTED', notes: string): Promise<void>;
}
