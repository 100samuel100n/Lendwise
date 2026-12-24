import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DocumentService } from '../documents/document.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export interface RenderScope {
    country: string;
    region?: string | null;
    language: string;
    category?: string | null;
}
export declare class AgreementsService {
    private readonly prisma;
    private readonly audit;
    private readonly docs;
    private readonly cfg;
    constructor(prisma: PrismaService, audit: AuditService, docs: DocumentService, cfg: AppConfig);
    /** Resolves the APPROVED, currently-effective template. Unapproved legal text is NEVER presented to a customer. */
    resolveTemplate(typeOrKey: string, s: RenderScope): Promise<{
        type: string;
        status: import(".prisma/client").$Enums.TemplateStatus;
        region: string | null;
        id: string;
        key: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        language: string;
        version: number;
        createdBy: string;
        approvedAt: Date | null;
        legalReviewRef: string | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory | null;
        content: string;
        requiredVariables: string[];
        effectiveFrom: Date | null;
        effectiveTo: Date | null;
    }>;
    lenderVars(country: string): Promise<{
        lenderName: string;
        lenderRegistration: string;
        authorizations: {
            authority: string;
            type: string;
            reference: string;
        }[];
        supportEmail: string;
        dpoEmail: string;
    }>;
    render(tpl: {
        content: string;
        requiredVariables: string[];
    }, vars: Record<string, unknown>): string;
    /** Render → PDF → encrypted storage → immutable record with content hash. */
    generate(a: {
        type: string;
        scope: RenderScope;
        vars: Record<string, unknown>;
        customerId: string;
        applicationId?: string;
        loanId?: string;
        uploadedBy: string;
        title: string;
    }): Promise<{
        generated: {
            type: string;
            status: string;
            id: string;
            createdAt: Date;
            customerId: string;
            language: string;
            templateId: string;
            loanId: string | null;
            reference: string;
            applicationId: string | null;
            templateVersion: number;
            storedDocumentId: string | null;
            contentSha256: string;
            variables: import("@prisma/client/runtime/library").JsonValue;
            presentedAt: Date;
            acknowledgedAt: Date | null;
        };
        markdown: string;
    }>;
    private safeVars;
    markPresented(auth: AuthContext, id: string): Promise<{
        type: string;
        status: string;
        id: string;
        createdAt: Date;
        customerId: string;
        language: string;
        templateId: string;
        loanId: string | null;
        reference: string;
        applicationId: string | null;
        templateVersion: number;
        storedDocumentId: string | null;
        contentSha256: string;
        variables: import("@prisma/client/runtime/library").JsonValue;
        presentedAt: Date;
        acknowledgedAt: Date | null;
    }>;
    /**
     * Electronic signature. Requires a RECENT STEP-UP (MFA/passkey/OTP). Evidence captured: session, step-up method/time, IP, UA,
     * the SHA-256 of the exact content signed, template version, and the consents given. The record is append-only.
     */
    sign(auth: AuthContext, meta: RequestMeta, a: {
        generatedDocumentId: string;
        method: string;
        consentIds?: string[];
    }): Promise<{
        documentVersion: number;
        id: string;
        userAgent: string | null;
        ip: string | null;
        method: string;
        signerUserId: string;
        signerRole: string;
        documentSha256: string;
        signedAt: Date;
        authEvidence: import("@prisma/client/runtime/library").JsonValue;
        consentIds: string[];
        generatedDocumentId: string;
    }>;
    listTemplates(q: {
        type?: string;
        country?: string;
        status?: string;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        type: string;
        status: import(".prisma/client").$Enums.TemplateStatus;
        region: string | null;
        id: string;
        key: string;
        country: string | null;
        language: string;
        version: number;
        approvedAt: Date | null;
        legalReviewRef: string | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory | null;
        effectiveFrom: Date | null;
    }[]>;
    getTemplate(id: string): import(".prisma/client").Prisma.Prisma__DocumentTemplateClient<{
        type: string;
        status: import(".prisma/client").$Enums.TemplateStatus;
        region: string | null;
        id: string;
        key: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        language: string;
        version: number;
        createdBy: string;
        approvedAt: Date | null;
        legalReviewRef: string | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory | null;
        content: string;
        requiredVariables: string[];
        effectiveFrom: Date | null;
        effectiveTo: Date | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    saveDraft(auth: AuthContext, meta: RequestMeta, d: {
        key: string;
        type: string;
        country?: string;
        region?: string;
        productCategory?: string;
        language: string;
        content: string;
        requiredVariables?: string[];
        effectiveFrom?: string;
    }): Promise<{
        type: string;
        status: import(".prisma/client").$Enums.TemplateStatus;
        region: string | null;
        id: string;
        key: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        language: string;
        version: number;
        createdBy: string;
        approvedAt: Date | null;
        legalReviewRef: string | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory | null;
        content: string;
        requiredVariables: string[];
        effectiveFrom: Date | null;
        effectiveTo: Date | null;
    }>;
    approve(auth: AuthContext, meta: RequestMeta, id: string, legalReviewRef: string): Promise<{
        type: string;
        status: import(".prisma/client").$Enums.TemplateStatus;
        region: string | null;
        id: string;
        key: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        language: string;
        version: number;
        createdBy: string;
        approvedAt: Date | null;
        legalReviewRef: string | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory | null;
        content: string;
        requiredVariables: string[];
        effectiveFrom: Date | null;
        effectiveTo: Date | null;
    }>;
    preview(id: string, vars: Record<string, unknown>): Promise<{
        markdown: string;
    }>;
    customerDocuments(customerId: string): Promise<{
        type: string;
        status: string;
        id: string;
        loanId: string | null;
        reference: string;
        applicationId: string | null;
        storedDocumentId: string | null;
        presentedAt: Date;
        signatures: {
            method: string;
            signedAt: Date;
        }[];
    }[]>;
    contentFor(auth: AuthContext, id: string): Promise<{
        id: string;
        type: string;
        status: string;
        reference: string;
        markdown: string;
        acknowledgedAt: Date | null;
    }>;
}
