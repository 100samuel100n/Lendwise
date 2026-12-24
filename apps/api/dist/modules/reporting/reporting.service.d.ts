import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { AuditService } from '../audit/audit.service';
import { DocumentService } from '../documents/document.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class ReportingService {
    private readonly prisma;
    private readonly storage;
    private readonly audit;
    private readonly docs;
    private readonly policy;
    private readonly twoPerson;
    private readonly log;
    constructor(prisma: PrismaService, storage: ObjectStorage, audit: AuditService, docs: DocumentService, policy: PolicyService, twoPerson: TwoPersonService);
    private fx;
    overview(auth: AuthContext, reportingCurrency?: string): Promise<{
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
    portfolio(auth: AuthContext, q: {
        country?: string;
    }): Promise<{
        loans: number;
        dpdBuckets: Record<string, {
            count: number;
            exposureMinor: number;
        }>;
        byCategory: Record<string, number>;
    }>;
    /**
     * Stress test. Re-runs affordability for each performing loan's origination assessment with shocks (rate, income, expenses) and
     * reports how much exposure becomes unaffordable. Expected-loss needs PD/LGD inputs from risk — none are invented here.
     */
    stressTest(auth: AuthContext, meta: RequestMeta, d: {
        name: string;
        rateShockPctPoints?: number;
        incomeShockPct?: number;
        expenseShockPct?: number;
        pdMultiplier?: number;
        basePdPct?: number;
        lgdPct?: number;
    }): Promise<{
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
    stressRuns(): import(".prisma/client").Prisma.PrismaPromise<{
        name: string;
        id: string;
        createdAt: Date;
        runBy: string;
        scenario: import("@prisma/client/runtime/library").JsonValue;
        results: import("@prisma/client/runtime/library").JsonValue;
    }[]>;
    definitions(): {
        key: string;
        title: string;
        description: string;
    }[];
    generate(auth: AuthContext, meta: RequestMeta, d: {
        key: string;
        country?: string;
        periodStart: string;
        periodEnd: string;
    }): Promise<{
        id: string;
        rowCount: number;
        csv: string;
    }>;
    runs(): import(".prisma/client").Prisma.PrismaPromise<{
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
    relayOutbox(batch?: number): Promise<{
        published: number;
    }>;
}
