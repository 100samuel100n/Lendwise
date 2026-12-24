import { ComplianceService } from './compliance.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AgreementsService } from '../agreements/agreements.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class RegulatoryController {
    private readonly svc;
    private readonly prisma;
    private readonly audit;
    private readonly agreements;
    constructor(svc: ComplianceService, prisma: PrismaService, audit: AuditService, agreements: AgreementsService);
    /** Where the visitor appears to be (for defaulting the country picker). Approximate; never used for compliance decisions. */
    geo(m: RequestMeta): {
        country: string | null;
        region: string | null;
        city: string | null;
        timezone: string | null;
    };
    availability(): Promise<{
        code: string;
        name: string;
        group: "North America" | "United Kingdom" | "Western Europe" | "Northern Europe" | "Southern Europe" | "Other developed markets";
        currency: string;
        languages: string[];
        aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
        regionLabel: string;
        regions: import("@lending/shared").RegionDef[];
        available: boolean;
        categories: import(".prisma/client").$Enums.ProductCategory[];
        regionsAvailable: string[];
        authorizations: {
            type: string;
            country: string;
            reference: string;
            authority: string;
        }[];
    }[]>;
    country(code: string): Promise<{
        idDocuments: import("@lending/shared").IdDocumentType[];
        identifiers: {
            type: string;
            label: string;
            note: string | undefined;
        }[];
        code: string;
        name: string;
        group: "North America" | "United Kingdom" | "Western Europe" | "Northern Europe" | "Southern Europe" | "Other developed markets";
        currency: string;
        languages: string[];
        aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
        regionLabel: string;
        regions: import("@lending/shared").RegionDef[];
        available: boolean;
        categories: import(".prisma/client").$Enums.ProductCategory[];
        regionsAvailable: string[];
        authorizations: {
            type: string;
            country: string;
            reference: string;
            authority: string;
        }[];
    }>;
    /** Legal entity + VERIFIED authorizations only. Nothing is displayed that has not been verified by compliance. */
    company(country?: string): Promise<{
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
    meta(): {
        code: string;
        name: string;
        group: "North America" | "United Kingdom" | "Western Europe" | "Northern Europe" | "Southern Europe" | "Other developed markets";
        currency: string;
        callingCode: string;
        regionLabel: string;
        regions: import("@lending/shared").RegionDef[];
        languages: string[];
    }[];
    adminCountries(): Promise<{
        code: string;
        name: string;
        group: "North America" | "United Kingdom" | "Western Europe" | "Northern Europe" | "Southern Europe" | "Other developed markets";
        recommendedAddition: boolean;
        euMember: boolean;
        subnational: boolean;
        profiles: {
            status: import(".prisma/client").$Enums.MarketStatus;
            count: number;
        }[];
    }[]>;
    matrix(country?: string): Promise<{
        missingForActivation: string[];
        status: import(".prisma/client").$Enums.MarketStatus;
        region: string;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        approvedBy: string | null;
        version: number;
        approvedAt: Date | null;
        reviewedBy: string | null;
        lendingPermission: import("@prisma/client/runtime/library").JsonValue | null;
        minCustomerAge: number | null;
        identificationRules: import("@prisma/client/runtime/library").JsonValue | null;
        creditReportAuthorization: import("@prisma/client/runtime/library").JsonValue | null;
        dataRetention: import("@prisma/client/runtime/library").JsonValue | null;
        rateFeeLimits: import("@prisma/client/runtime/library").JsonValue | null;
        agreementTemplateKey: string | null;
        disclosureTemplateKey: string | null;
        complaintProcess: import("@prisma/client/runtime/library").JsonValue | null;
        collectionsRules: import("@prisma/client/runtime/library").JsonValue | null;
        automatedDecisioning: import("@prisma/client/runtime/library").JsonValue | null;
        aprConvention: string | null;
        dsrResponseDays: number | null;
        legalReviewRef: string | null;
        legalEntityId: string | null;
        cancellationRights: import("@prisma/client/runtime/library").JsonValue | null;
        dayCount: string | null;
        aprDisplayDecimals: number | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory;
        allowedDisbursementRails: string[];
        nextReviewDue: Date | null;
    }[]>;
    upsert(c: string, r: string, cat: string, b: Record<string, any>, a: AuthContext, m: RequestMeta): Promise<{
        status: import(".prisma/client").$Enums.MarketStatus;
        region: string;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        approvedBy: string | null;
        version: number;
        approvedAt: Date | null;
        reviewedBy: string | null;
        lendingPermission: import("@prisma/client/runtime/library").JsonValue | null;
        minCustomerAge: number | null;
        identificationRules: import("@prisma/client/runtime/library").JsonValue | null;
        creditReportAuthorization: import("@prisma/client/runtime/library").JsonValue | null;
        dataRetention: import("@prisma/client/runtime/library").JsonValue | null;
        rateFeeLimits: import("@prisma/client/runtime/library").JsonValue | null;
        agreementTemplateKey: string | null;
        disclosureTemplateKey: string | null;
        complaintProcess: import("@prisma/client/runtime/library").JsonValue | null;
        collectionsRules: import("@prisma/client/runtime/library").JsonValue | null;
        automatedDecisioning: import("@prisma/client/runtime/library").JsonValue | null;
        aprConvention: string | null;
        dsrResponseDays: number | null;
        legalReviewRef: string | null;
        legalEntityId: string | null;
        cancellationRights: import("@prisma/client/runtime/library").JsonValue | null;
        dayCount: string | null;
        aprDisplayDecimals: number | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory;
        allowedDisbursementRails: string[];
        nextReviewDue: Date | null;
    }>;
    /** One call: save a profile for one category or ALL categories of a country/region, optionally submitting the complete ones for approval. */
    upsertMany(c: string, r: string, b: {
        categories: string[] | 'ALL';
        data: Record<string, any>;
        submit?: boolean;
    }, a: AuthContext, m: RequestMeta): Promise<{
        results: {
            category: string;
            ok: boolean;
            status?: string;
            missing?: string[];
            error?: string;
        }[];
    }>;
    submit(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    activate(id: string, b: {
        restricted?: boolean;
    }, a: AuthContext, m: RequestMeta): Promise<{
        status: import(".prisma/client").$Enums.MarketStatus;
        region: string;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        approvedBy: string | null;
        version: number;
        approvedAt: Date | null;
        reviewedBy: string | null;
        lendingPermission: import("@prisma/client/runtime/library").JsonValue | null;
        minCustomerAge: number | null;
        identificationRules: import("@prisma/client/runtime/library").JsonValue | null;
        creditReportAuthorization: import("@prisma/client/runtime/library").JsonValue | null;
        dataRetention: import("@prisma/client/runtime/library").JsonValue | null;
        rateFeeLimits: import("@prisma/client/runtime/library").JsonValue | null;
        agreementTemplateKey: string | null;
        disclosureTemplateKey: string | null;
        complaintProcess: import("@prisma/client/runtime/library").JsonValue | null;
        collectionsRules: import("@prisma/client/runtime/library").JsonValue | null;
        automatedDecisioning: import("@prisma/client/runtime/library").JsonValue | null;
        aprConvention: string | null;
        dsrResponseDays: number | null;
        legalReviewRef: string | null;
        legalEntityId: string | null;
        cancellationRights: import("@prisma/client/runtime/library").JsonValue | null;
        dayCount: string | null;
        aprDisplayDecimals: number | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory;
        allowedDisbursementRails: string[];
        nextReviewDue: Date | null;
    }>;
    disable(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        status: import(".prisma/client").$Enums.MarketStatus;
        region: string;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        approvedBy: string | null;
        version: number;
        approvedAt: Date | null;
        reviewedBy: string | null;
        lendingPermission: import("@prisma/client/runtime/library").JsonValue | null;
        minCustomerAge: number | null;
        identificationRules: import("@prisma/client/runtime/library").JsonValue | null;
        creditReportAuthorization: import("@prisma/client/runtime/library").JsonValue | null;
        dataRetention: import("@prisma/client/runtime/library").JsonValue | null;
        rateFeeLimits: import("@prisma/client/runtime/library").JsonValue | null;
        agreementTemplateKey: string | null;
        disclosureTemplateKey: string | null;
        complaintProcess: import("@prisma/client/runtime/library").JsonValue | null;
        collectionsRules: import("@prisma/client/runtime/library").JsonValue | null;
        automatedDecisioning: import("@prisma/client/runtime/library").JsonValue | null;
        aprConvention: string | null;
        dsrResponseDays: number | null;
        legalReviewRef: string | null;
        legalEntityId: string | null;
        cancellationRights: import("@prisma/client/runtime/library").JsonValue | null;
        dayCount: string | null;
        aprDisplayDecimals: number | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory;
        allowedDisbursementRails: string[];
        nextReviewDue: Date | null;
    }>;
    due(): Promise<{
        status: import(".prisma/client").$Enums.MarketStatus;
        region: string;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        approvedBy: string | null;
        version: number;
        approvedAt: Date | null;
        reviewedBy: string | null;
        lendingPermission: import("@prisma/client/runtime/library").JsonValue | null;
        minCustomerAge: number | null;
        identificationRules: import("@prisma/client/runtime/library").JsonValue | null;
        creditReportAuthorization: import("@prisma/client/runtime/library").JsonValue | null;
        dataRetention: import("@prisma/client/runtime/library").JsonValue | null;
        rateFeeLimits: import("@prisma/client/runtime/library").JsonValue | null;
        agreementTemplateKey: string | null;
        disclosureTemplateKey: string | null;
        complaintProcess: import("@prisma/client/runtime/library").JsonValue | null;
        collectionsRules: import("@prisma/client/runtime/library").JsonValue | null;
        automatedDecisioning: import("@prisma/client/runtime/library").JsonValue | null;
        aprConvention: string | null;
        dsrResponseDays: number | null;
        legalReviewRef: string | null;
        legalEntityId: string | null;
        cancellationRights: import("@prisma/client/runtime/library").JsonValue | null;
        dayCount: string | null;
        aprDisplayDecimals: number | null;
        productCategory: import(".prisma/client").$Enums.ProductCategory;
        allowedDisbursementRails: string[];
        nextReviewDue: Date | null;
    }[]>;
    entities(): import(".prisma/client").Prisma.PrismaPromise<({
        authorizations: {
            type: string;
            region: string | null;
            id: string;
            country: string;
            reference: string;
            verifiedAt: Date | null;
            legalEntityId: string;
            validTo: Date | null;
            authority: string;
            validFrom: Date | null;
            verifiedBy: string | null;
            displayPublicly: boolean;
        }[];
    } & {
        address: import("@prisma/client/runtime/library").JsonValue | null;
        name: string;
        id: string;
        active: boolean;
        createdAt: Date;
        country: string;
        registrationNumber: string | null;
        reportingCurrency: string;
    })[]>;
    createEntity(b: {
        name: string;
        country: string;
        registrationNumber?: string;
        reportingCurrency: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        address: import("@prisma/client/runtime/library").JsonValue | null;
        name: string;
        id: string;
        active: boolean;
        createdAt: Date;
        country: string;
        registrationNumber: string | null;
        reportingCurrency: string;
    }>;
    addAuth(id: string, b: {
        country: string;
        region?: string;
        authority: string;
        type: string;
        reference: string;
        validFrom?: string;
        validTo?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        type: string;
        region: string | null;
        id: string;
        country: string;
        reference: string;
        verifiedAt: Date | null;
        legalEntityId: string;
        validTo: Date | null;
        authority: string;
        validFrom: Date | null;
        verifiedBy: string | null;
        displayPublicly: boolean;
    }>;
    /** Verification by compliance (a different person from the recorder) is what allows public display ("never display seals not held"). */
    verifyAuth(id: string, b: {
        displayPublicly: boolean;
    }, a: AuthContext, m: RequestMeta): Promise<{
        type: string;
        region: string | null;
        id: string;
        country: string;
        reference: string;
        verifiedAt: Date | null;
        legalEntityId: string;
        validTo: Date | null;
        authority: string;
        validFrom: Date | null;
        verifiedBy: string | null;
        displayPublicly: boolean;
    }>;
}
