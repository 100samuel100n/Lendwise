import { PrismaService } from '../../infrastructure/database/prisma.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { AuditService } from '../audit/audit.service';
import { TwoPersonService } from '../authorization/two-person.service';
import type { AuthContext, RequestMeta, Tx } from '../../common/types';
export declare class TreasuryService {
    private readonly prisma;
    private readonly fe;
    private readonly audit;
    private readonly twoPerson;
    constructor(prisma: PrismaService, fe: FieldEncryption, audit: AuditService, twoPerson: TwoPersonService);
    listSources(): Promise<{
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
    createSource(auth: AuthContext, meta: RequestMeta, d: {
        name: string;
        type: string;
        currency: string;
        limitMinor: number;
        agreementRef?: string;
        eligibility?: any;
        reportingObligations?: any;
        countries?: string[];
        expiresAt?: string;
        legalEntityId?: string;
    }): Promise<{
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
    /** Capacity + eligibility check. Reserves capacity atomically so concurrent disbursements cannot over-draw a facility. */
    reserve(tx: Tx, a: {
        loanId: string;
        amountMinor: number;
        currency: string;
        country: string;
        category: string;
    }): Promise<{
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
    release(tx: Tx, loanId: string): Promise<void>;
    addAccount(auth: AuthContext, meta: RequestMeta, d: {
        name: string;
        bankName: string;
        currency: string;
        accountIdentifier: string;
        legalEntityId: string;
        purpose: string;
    }): Promise<{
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
    listAccounts(): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        name: string;
        id: string;
        currency: string;
        purpose: string;
        legalEntityId: string;
        accountLast4: string;
        bankName: string;
    }[]>;
    importStatement(auth: AuthContext, meta: RequestMeta, treasuryAccountId: string, lines: {
        valueDate: string;
        amountMinor: number;
        reference?: string;
        counterparty?: string;
    }[]): Promise<{
        batch: `${string}-${string}-${string}-${string}-${string}`;
        imported: number;
    }>;
    /** Auto-match by (amount, currency, reference token). Credits match customer payments; debits match disbursements. Anything else is an EXCEPTION. */
    reconcile(auth: AuthContext, meta: RequestMeta, treasuryAccountId: string): Promise<{
        id: string;
        createdAt: Date;
        treasuryAccountId: string;
        runBy: string;
        matched: number;
        unmatched: number;
        exceptions: number;
    }>;
    exceptions(treasuryAccountId?: string): Promise<{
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
    liquidity(): Promise<{
        currency: string;
        limitMinor: number;
        utilisedMinor: number;
        availableMinor: number;
        utilisationPct: number;
    }[]>;
}
