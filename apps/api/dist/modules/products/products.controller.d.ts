import { ProductConfig } from '@lending/shared';
import { RateLimiter } from '../../infrastructure/redis/redis.module';
import { ProductsService } from './products.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ProductsController {
    private readonly svc;
    private readonly limiter;
    constructor(svc: ProductsService, limiter: RateLimiter);
    publicList(country: string, region?: string, category?: string): Promise<any[]>;
    calculator(b: any, m: RequestMeta): Promise<{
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
    types(): import("@lending/shared").ProductTypeDef[];
    list(q: any): import(".prisma/client").Prisma.PrismaPromise<({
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
    create(b: ProductConfig, a: AuthContext, m: RequestMeta): Promise<{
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
    version(id: string, b: ProductConfig, a: AuthContext, m: RequestMeta): Promise<{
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
    submit(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    approve(id: string, b: {
        legalReviewRef: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    activate(id: string, a: AuthContext, m: RequestMeta): Promise<{
        enabled: string[];
        missing: string[];
    }>;
    status(id: string, b: {
        status: 'SUSPENDED' | 'RETIRED';
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    pricing(id: string, b: {
        tiers: unknown[];
    }, a: AuthContext): Promise<{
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
    approvePricing(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
}
