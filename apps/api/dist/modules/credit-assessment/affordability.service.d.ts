import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ProductsService } from '../products/products.service';
/** Independent affordability service. Income alone never decides: it weighs expenses, existing obligations, dependants, stress scenarios. */
export declare class AffordabilityService {
    private readonly prisma;
    private readonly products;
    constructor(prisma: PrismaService, products: ProductsService);
    assess(applicationId: string, override?: {
        principalMinor?: number;
        annualRatePct?: number;
        termPeriods?: number;
    }): Promise<{
        row: {
            id: string;
            createdAt: Date;
            result: import("@prisma/client/runtime/library").JsonValue;
            outcome: string;
            applicationId: string;
            policyVersion: string | null;
            input: import("@prisma/client/runtime/library").JsonValue;
        };
        result: import("@lending/engine").AffordabilityResult;
    }>;
    latest(applicationId: string): import(".prisma/client").Prisma.Prisma__AffordabilityAssessmentClient<{
        id: string;
        createdAt: Date;
        result: import("@prisma/client/runtime/library").JsonValue;
        outcome: string;
        applicationId: string;
        policyVersion: string | null;
        input: import("@prisma/client/runtime/library").JsonValue;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
}
