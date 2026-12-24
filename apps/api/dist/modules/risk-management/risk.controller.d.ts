import { ModelsService } from './models.service';
import { FraudService } from './fraud.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class RiskController {
    private readonly models;
    private readonly fraud;
    constructor(models: ModelsService, fraud: FraudService);
    list(q: any): import(".prisma/client").Prisma.PrismaPromise<({
        validations: {
            id: string;
            outcome: string;
            method: string;
            modelId: string;
            validator: string;
            findings: string;
            metrics: import("@prisma/client/runtime/library").JsonValue | null;
            validatedAt: Date;
        }[];
        performance: {
            id: string;
            createdAt: Date;
            modelId: string;
            periodEnd: Date;
            periodStart: Date;
            sampleSize: number;
            psi: import("@prisma/client/runtime/library").Decimal | null;
            gini: import("@prisma/client/runtime/library").Decimal | null;
            ks: import("@prisma/client/runtime/library").Decimal | null;
            approvalRatePct: import("@prisma/client/runtime/library").Decimal | null;
            overrideRatePct: import("@prisma/client/runtime/library").Decimal | null;
            alerts: string[];
        }[];
    } & {
        status: import(".prisma/client").$Enums.ModelStatus;
        name: string;
        id: string;
        createdAt: Date;
        approvedBy: string | null;
        kind: import(".prisma/client").$Enums.ModelKind;
        version: string;
        createdBy: string;
        approvedAt: Date | null;
        scope: import("@prisma/client/runtime/library").JsonValue | null;
        config: import("@prisma/client/runtime/library").JsonValue;
        owner: string | null;
    })[]>;
    defaults(): {
        fraudRules: import("@lending/engine").FraudRuleDef[];
        identityConfig: import("@lending/engine").IdentityConfidenceConfig;
    };
    create(b: any, a: AuthContext, m: RequestMeta): Promise<{
        status: import(".prisma/client").$Enums.ModelStatus;
        name: string;
        id: string;
        createdAt: Date;
        approvedBy: string | null;
        kind: import(".prisma/client").$Enums.ModelKind;
        version: string;
        createdBy: string;
        approvedAt: Date | null;
        scope: import("@prisma/client/runtime/library").JsonValue | null;
        config: import("@prisma/client/runtime/library").JsonValue;
        owner: string | null;
    }>;
    validate(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    approve(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    suspend(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    alerts(q: any): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        id: string;
        createdAt: Date;
        score: number;
        customerId: string;
        band: string;
        outcome: string | null;
        closedAt: Date | null;
        applicationId: string | null;
        assignedToId: string | null;
        caseId: string | null;
        ruleHits: import("@prisma/client/runtime/library").JsonValue;
    }[]>;
    resolve(id: string, b: {
        outcome: 'CONFIRMED' | 'FALSE_POSITIVE';
        note: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
