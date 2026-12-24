import { TreasuryService } from './treasury.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class TreasuryController {
    private readonly svc;
    constructor(svc: TreasuryService);
    sources(): Promise<{
        limitMinor: string;
        utilisedMinor: string;
        availableMinor: string;
        type: import(".prisma/client").$Enums.FundingType;
        status: string;
        name: string;
        id: string;
        createdAt: Date;
        expiresAt: Date | null;
        countries: string[];
        currency: string;
        legalEntityId: string | null;
        eligibility: import("@prisma/client/runtime/library").JsonValue | null;
        agreementRef: string | null;
        reportingObligations: import("@prisma/client/runtime/library").JsonValue | null;
    }[]>;
    create(b: any, a: AuthContext, m: RequestMeta): Promise<{
        type: import(".prisma/client").$Enums.FundingType;
        status: string;
        name: string;
        id: string;
        createdAt: Date;
        expiresAt: Date | null;
        countries: string[];
        currency: string;
        legalEntityId: string | null;
        eligibility: import("@prisma/client/runtime/library").JsonValue | null;
        limitMinor: bigint;
        utilisedMinor: bigint;
        agreementRef: string | null;
        reportingObligations: import("@prisma/client/runtime/library").JsonValue | null;
    }>;
    liquidity(): Promise<{
        currency: string;
        limitMinor: number;
        utilisedMinor: number;
        availableMinor: number;
        utilisationPct: number;
    }[]>;
    accounts(): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        name: string;
        id: string;
        currency: string;
        purpose: string;
        legalEntityId: string;
        accountLast4: string;
        bankName: string;
    }[]>;
    add(b: any, a: AuthContext, m: RequestMeta): Promise<{
        accountEnc: undefined;
        status: string;
        name: string;
        id: string;
        createdAt: Date;
        currency: string;
        purpose: string;
        legalEntityId: string;
        accountLast4: string;
        bankName: string;
    }>;
    import(id: string, b: {
        lines: any[];
    }, a: AuthContext, m: RequestMeta): Promise<{
        batch: `${string}-${string}-${string}-${string}-${string}`;
        imported: number;
    }>;
    run(id: string, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        createdAt: Date;
        treasuryAccountId: string;
        runBy: string;
        matched: number;
        unmatched: number;
        exceptions: number;
    }>;
    exceptions(acct?: string): Promise<{
        amountMinor: string;
        status: import(".prisma/client").$Enums.ReconStatus;
        id: string;
        createdAt: Date;
        currency: string;
        reference: string | null;
        treasuryAccountId: string;
        valueDate: Date;
        importBatch: string;
        counterparty: string | null;
        matchedPaymentId: string | null;
        matchedDisbursementId: string | null;
    }[]>;
}
