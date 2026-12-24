import { ProductConfig } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ProductsService {
    private readonly prisma;
    private readonly audit;
    private readonly compliance;
    constructor(prisma: PrismaService, audit: AuditService, compliance: ComplianceService);
    create(auth: AuthContext, meta: RequestMeta, cfg: ProductConfig): Promise<{
        versions: {
            status: import(".prisma/client").$Enums.ProductStatus;
            id: string;
            createdAt: Date;
            version: number;
            createdBy: string;
            config: import("@prisma/client/runtime/library").JsonValue;
            productId: string;
            legalReviewRef: string | null;
            complianceApprovedBy: string | null;
            complianceApprovedAt: Date | null;
            activatedBy: string | null;
            activatedAt: Date | null;
        }[];
    } & {
        code: string;
        status: import(".prisma/client").$Enums.ProductStatus;
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        currency: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        createdBy: string;
        currentVersion: number;
        secured: boolean;
        productType: string;
        minAmountMinor: bigint;
        maxAmountMinor: bigint;
        minTermPeriods: number;
        maxTermPeriods: number;
        activeVersionId: string | null;
    }>;
    newVersion(auth: AuthContext, meta: RequestMeta, productId: string, cfg: ProductConfig): Promise<{
        status: import(".prisma/client").$Enums.ProductStatus;
        id: string;
        createdAt: Date;
        version: number;
        createdBy: string;
        config: import("@prisma/client/runtime/library").JsonValue;
        productId: string;
        legalReviewRef: string | null;
        complianceApprovedBy: string | null;
        complianceApprovedAt: Date | null;
        activatedBy: string | null;
        activatedAt: Date | null;
    }>;
    submit(auth: AuthContext, meta: RequestMeta, versionId: string): Promise<void>;
    approve(auth: AuthContext, meta: RequestMeta, versionId: string, legalReviewRef: string): Promise<void>;
    /** Activation requires an approved version AND an active compliance profile for the category in each country it will be sold. */
    activate(auth: AuthContext, meta: RequestMeta, versionId: string): Promise<{
        enabled: string[];
        missing: string[];
    }>;
    setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'SUSPENDED' | 'RETIRED', reason: string): Promise<void>;
    list(q: {
        category?: string;
        status?: string;
    }): import(".prisma/client").Prisma.PrismaPromise<({
        countries: {
            region: string;
            id: string;
            country: string;
            enabled: boolean;
            productId: string;
        }[];
        versions: {
            status: import(".prisma/client").$Enums.ProductStatus;
            id: string;
            version: number;
            legalReviewRef: string | null;
        }[];
    } & {
        code: string;
        status: import(".prisma/client").$Enums.ProductStatus;
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        currency: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        createdBy: string;
        currentVersion: number;
        secured: boolean;
        productType: string;
        minAmountMinor: bigint;
        maxAmountMinor: bigint;
        minTermPeriods: number;
        maxTermPeriods: number;
        activeVersionId: string | null;
    })[]>;
    detail(id: string): Promise<{
        countries: {
            region: string;
            id: string;
            country: string;
            enabled: boolean;
            productId: string;
        }[];
        versions: {
            status: import(".prisma/client").$Enums.ProductStatus;
            id: string;
            createdAt: Date;
            version: number;
            createdBy: string;
            config: import("@prisma/client/runtime/library").JsonValue;
            productId: string;
            legalReviewRef: string | null;
            complianceApprovedBy: string | null;
            complianceApprovedAt: Date | null;
            activatedBy: string | null;
            activatedAt: Date | null;
        }[];
        pricingPolicies: {
            status: import(".prisma/client").$Enums.ProductStatus;
            id: string;
            createdAt: Date;
            approvedBy: string | null;
            version: number;
            createdBy: string;
            approvedAt: Date | null;
            productId: string;
            effectiveFrom: Date | null;
            tiers: import("@prisma/client/runtime/library").JsonValue;
        }[];
    } & {
        code: string;
        status: import(".prisma/client").$Enums.ProductStatus;
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        currency: string;
        category: import(".prisma/client").$Enums.ProductCategory;
        createdBy: string;
        currentVersion: number;
        secured: boolean;
        productType: string;
        minAmountMinor: bigint;
        maxAmountMinor: bigint;
        minTermPeriods: number;
        maxTermPeriods: number;
        activeVersionId: string | null;
    }>;
    /** Products a customer can actually be offered in this market right now. */
    availableFor(country: string, region: string | null, category?: string): Promise<any[]>;
    activeConfig(productId: string): Promise<{
        versionId: string;
        cfg: ProductConfig;
        product: {
            id: string;
            code: string;
            category: string;
            currency: string;
        };
    }>;
    configByVersion(versionId: string): Promise<ProductConfig>;
    /** Rate for a risk band from an APPROVED pricing policy, else the product base rate. Never invents a rate. */
    rateFor(productId: string, cfg: ProductConfig, band?: string, amountMinor?: number, termPeriods?: number): Promise<{
        ratePct: number;
        source: string;
    }>;
    createPricingPolicy(auth: AuthContext, productId: string, tiers: unknown[]): Promise<{
        status: import(".prisma/client").$Enums.ProductStatus;
        id: string;
        createdAt: Date;
        approvedBy: string | null;
        version: number;
        createdBy: string;
        approvedAt: Date | null;
        productId: string;
        effectiveFrom: Date | null;
        tiers: import("@prisma/client/runtime/library").JsonValue;
    }>;
    approvePricingPolicy(auth: AuthContext, id: string): Promise<void>;
    /** Public, non-binding illustration. Uses the exact pricing function used for real offers. */
    illustrate(a: {
        productId: string;
        amountMinor: number;
        termPeriods: number;
        frequency: string;
        region?: string;
        interestOnlyPeriods?: number;
        firstDueDate?: string;
    }, country: string): Promise<{
        illustrative: boolean;
        disclaimer: string;
        currency: string;
        principalMinor: number;
        annualRatePct: number;
        rateSource: string;
        rateType: "FIXED" | "VARIABLE";
        aprName: "APR" | "APRC" | "Comparison rate" | "Effective annual rate";
        aprPct: number;
        regularInstallmentMinor: number;
        totalInterestMinor: number;
        totalCostOfBorrowingMinor: number;
        totalRepayableMinor: number;
        upfrontCharges: {
            code: string;
            name: string;
            amountMinor: number;
            timing: string;
        }[];
        installments: number;
        maturityDate: string;
        schedulePreview: {
            n: number;
            dueDate: string;
            principalMinor: number;
            interestMinor: number;
            feeMinor: number;
            totalMinor: number;
            balanceMinor: number;
        }[];
    }>;
}
