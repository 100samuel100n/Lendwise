import { FraudRuleDef, Scorecard } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Model governance: every scoring model/scorecard/rule-set is versioned, owned, validated by someone other than the author,
 * approved by someone other than the validator, monitored (PSI / Gini / KS / override rate) and retired when it drifts.
 * Only APPROVED versions can score live applications. Models produce explainable reason codes; ML models (if added) must
 * implement the same contract and are decision-SUPPORT only.
 */
export declare class ModelsService {
    private readonly prisma;
    private readonly audit;
    constructor(prisma: PrismaService, audit: AuditService);
    approved(kind: 'CREDIT' | 'FRAUD' | 'IDENTITY', country: string, category: string): Promise<{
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
    } | null>;
    fraudRules(country: string, category: string): Promise<{
        id: string | null;
        rules: FraudRuleDef[];
    }>;
    scorecard(country: string, category: string): Promise<{
        id: string;
        card: Scorecard;
    } | null>;
    list(q: {
        kind?: string;
        status?: string;
    }): import(".prisma/client").Prisma.PrismaPromise<({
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
    create(auth: AuthContext, meta: RequestMeta, d: {
        kind: string;
        name: string;
        version: string;
        config: any;
        scope?: any;
        owner?: string;
    }): Promise<{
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
    validate(auth: AuthContext, meta: RequestMeta, id: string, v: {
        method: string;
        findings: string;
        metrics?: any;
        outcome: 'PASSED' | 'PASSED_WITH_CONDITIONS' | 'FAILED';
    }): Promise<void>;
    approve(auth: AuthContext, meta: RequestMeta, id: string): Promise<void>;
    suspend(auth: AuthContext, meta: RequestMeta, id: string, reason: string): Promise<void>;
    /**
     * Monitoring: compares score distribution of the last period vs the development baseline (PSI) and, where outcomes exist,
     * Gini/KS. Breaches raise alerts for the model owner. Run monthly by the worker.
     */
    snapshot(modelId: string, scores: number[], baselineProportions: number[], bins: number[], outcomes?: (0 | 1)[]): Promise<{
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
    }>;
    defaults(): {
        fraudRules: FraudRuleDef[];
        identityConfig: import("@lending/engine").IdentityConfidenceConfig;
    };
}
