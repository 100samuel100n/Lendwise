import { AgreementsService } from './agreements.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class AgreementsController {
    private readonly svc;
    constructor(svc: AgreementsService);
    mine(a: AuthContext): Promise<{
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
    one(id: string, a: AuthContext): Promise<{
        id: string;
        type: string;
        status: string;
        reference: string;
        markdown: string;
        acknowledgedAt: Date | null;
    }>;
    ack(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    sign(id: string, b: {
        method?: string;
        consentIds?: string[];
    }, a: AuthContext, m: RequestMeta): Promise<{
        signatureId: string;
        signedAt: Date;
    }>;
    list(q: any): import(".prisma/client").Prisma.PrismaPromise<{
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
    get(id: string): import(".prisma/client").Prisma.Prisma__DocumentTemplateClient<{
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
    draft(b: any, a: AuthContext, m: RequestMeta): Promise<{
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
    approve(id: string, b: {
        legalReviewRef: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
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
    preview(id: string, b: {
        vars: Record<string, unknown>;
    }): Promise<{
        markdown: string;
    }>;
}
