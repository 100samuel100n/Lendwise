import { VerificationService } from './verification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class VerificationController {
    private readonly svc;
    constructor(svc: VerificationService);
    queue(q: any): import(".prisma/client").Prisma.PrismaPromise<{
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
    detail(id: string, a: AuthContext, m: RequestMeta): Promise<{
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
    decide(id: string, b: {
        decision: 'VERIFIED' | 'REJECTED';
        notes: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    address(id: string, b: {
        decision: 'VERIFIED' | 'REJECTED';
        notes: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
