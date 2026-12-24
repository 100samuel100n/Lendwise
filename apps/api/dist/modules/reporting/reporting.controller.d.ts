import { ReportingService } from './reporting.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ReportingController {
    private readonly svc;
    constructor(svc: ReportingService);
    overview(a: AuthContext, c?: string): Promise<{
        reportingCurrency: string;
        funnel: {
            status: import(".prisma/client").$Enums.ApplicationStatus;
            count: number;
        }[];
        decisions30d: {
            decision: import(".prisma/client").$Enums.DecisionKind;
            automated: boolean;
            count: number;
        }[];
        portfolio: {
            totalExposure: number;
            exposureByCountry: Record<string, number>;
            nplExposure: number;
            nplRatioPct: number;
            countryHHI: number;
            unconvertedCurrencies: string[];
        };
        loanStatus: {
            country: string;
            currency: string;
            status: import(".prisma/client").$Enums.LoanStatus;
            count: number;
            outstandingMinor: number;
        }[];
        operations: {
            openFraudAlerts: number;
            openScreeningAlerts: number;
            openComplianceCases: number;
            manualVerifications: number;
            dsrOverdue: number;
            complaintsOverdue: number;
            pendingApprovals: number;
            staleWatchlists: number;
        };
    }>;
    portfolio(a: AuthContext, country?: string): Promise<{
        loans: number;
        dpdBuckets: Record<string, {
            count: number;
            exposureMinor: number;
        }>;
        byCategory: Record<string, number>;
    }>;
    stress(b: any, a: AuthContext, m: RequestMeta): Promise<{
        loansAssessed: number;
        exposureMinorByNativeCurrency: string;
        exposureMinor: number;
        atRiskExposureMinor: number;
        atRiskLoans: number;
        atRiskPct: number;
        expectedLossMinor: number | null;
        note: string | undefined;
        id: string;
    }>;
    runs(): import(".prisma/client").Prisma.PrismaPromise<{
        name: string;
        id: string;
        createdAt: Date;
        runBy: string;
        scenario: import("@prisma/client/runtime/library").JsonValue;
        results: import("@prisma/client/runtime/library").JsonValue;
    }[]>;
    defs(): {
        key: string;
        title: string;
        description: string;
    }[];
    regRuns(): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        id: string;
        createdAt: Date;
        country: string | null;
        documentId: string | null;
        legalEntityId: string | null;
        periodEnd: Date;
        periodStart: Date;
        definitionKey: string;
        rowCount: number;
        generatedBy: string;
    }[]>;
    gen(b: any, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        rowCount: number;
        csv: string;
    }>;
}
