import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DocumentService } from '../documents/document.service';
import { ModelsService } from '../risk-management/models.service';
import { CreditBureauPort } from '../../integrations/adapters';
/**
 * Credit assessment: (1) consent-gated bureau pull via the CreditBureauPort, (2) scorecard from an APPROVED model with
 * reason codes. Credit score is one input — it is never the whole decision (affordability is assessed separately).
 */
export declare class CreditService {
    private readonly prisma;
    private readonly audit;
    private readonly docs;
    private readonly models;
    private readonly bureau;
    constructor(prisma: PrismaService, audit: AuditService, docs: DocumentService, models: ModelsService, bureau: CreditBureauPort);
    pull(applicationId: string, actorId?: string): Promise<{
        report: {
            status: string;
            id: string;
            expiresAt: Date | null;
            bureau: string;
            reportRef: string | null;
            customerId: string;
            applicationId: string;
            consentId: string;
            summary: import("@prisma/client/runtime/library").JsonValue;
            rawDocumentId: string | null;
            pulledBy: string | null;
            pulledAt: Date;
        };
        summary: import("../../integrations/adapters").CreditSummary;
    }>;
    assess(applicationId: string, extraFacts?: Record<string, unknown>): Promise<{
        assessment: null;
        reason: "NO_APPROVED_SCORECARD";
        result?: undefined;
    } | {
        assessment: {
            id: string;
            createdAt: Date;
            score: number;
            band: string;
            applicationId: string;
            modelId: string;
            indicativePdPct: import("@prisma/client/runtime/library").Decimal | null;
            contributions: import("@prisma/client/runtime/library").JsonValue;
            adverseReasons: import("@prisma/client/runtime/library").JsonValue;
            facts: import("@prisma/client/runtime/library").JsonValue;
        };
        result: import("@lending/engine").ScorecardResult;
        reason?: undefined;
    }>;
}
