import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { LedgerService } from '../accounting/ledger.service';
import { TreasuryService } from '../treasury/treasury.service';
import { ProductsService } from '../products/products.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { CustomersService } from '../customers/customers.service';
import { PaymentRailPort } from '../../integrations/adapters';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class OriginationService {
    private readonly prisma;
    private readonly audit;
    private readonly outbox;
    private readonly policy;
    private readonly twoPerson;
    private readonly ledger;
    private readonly treasury;
    private readonly products;
    private readonly notify;
    private readonly rt;
    private readonly customers;
    private readonly rail;
    constructor(prisma: PrismaService, audit: AuditService, outbox: OutboxService, policy: PolicyService, twoPerson: TwoPersonService, ledger: LedgerService, treasury: TreasuryService, products: ProductsService, notify: NotificationService, rt: RealtimePublisher, customers: CustomersService, rail: PaymentRailPort);
    acceptOffer(auth: AuthContext, meta: RequestMeta, applicationId: string, signatureId: string): Promise<{
        ready: boolean;
        blockers: string[];
        status: string;
    }>;
    declineOffer(auth: AuthContext, meta: RequestMeta, applicationId: string): Promise<void>;
    checkReadiness(applicationId: string): Promise<{
        ready: boolean;
        blockers: string[];
        status: string;
    }>;
    satisfyCondition(auth: AuthContext, meta: RequestMeta, applicationId: string, code: string): Promise<{
        ready: boolean;
        blockers: string[];
        status: string;
    }>;
    createDisbursementPlan(applicationId: string, bankAccountId: string): Promise<{
        status: import(".prisma/client").$Enums.LoanStatus;
        region: string | null;
        id: string;
        createdAt: Date;
        country: string;
        updatedAt: Date;
        currency: string;
        customerId: string;
        termPeriods: number;
        dpd: number;
        version: number;
        closedAt: Date | null;
        applicationId: string;
        businessId: string | null;
        productId: string;
        productVersionId: string;
        frequency: string;
        aprConvention: string;
        legalEntityId: string | null;
        dayCount: string;
        interestMethod: string;
        rateType: string;
        earlyRepayment: import("@prisma/client/runtime/library").JsonValue | null;
        delinquencyPolicy: import("@prisma/client/runtime/library").JsonValue;
        annualRatePct: import("@prisma/client/runtime/library").Decimal;
        firstDueDate: Date | null;
        loanNumber: string;
        facilityId: string | null;
        fundingSourceId: string | null;
        originalPrincipalMinor: bigint;
        outstandingPrincipalMinor: bigint;
        aprPct: import("@prisma/client/runtime/library").Decimal;
        commencementDate: Date | null;
        maturityDate: Date | null;
        agreementDocId: string | null;
        disbursementId: string | null;
        allocationPolicy: import("@prisma/client/runtime/library").JsonValue;
        autopay: boolean;
        nextDueDate: Date | null;
        nextDueAmountMinor: bigint | null;
        interestPaidThrough: Date | null;
        lastAccrualDate: Date | null;
        escalationHold: boolean;
        lastStatusChangeAt: Date;
        closureReason: string | null;
    }>;
    queue(status?: string): Promise<{
        amountMinor: number;
        netAmountMinor: number;
        fxRate: string | null;
        beneficiary: {
            status: string;
            currency: string;
            holderName: string;
            accountLast4: string;
            bankName: string | null;
            cooldownUntil: Date | null;
        };
        status: import(".prisma/client").$Enums.DisbursementStatus;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        currency: string;
        loanId: string;
        reference: string;
        applicationId: string;
        beneficiaryAccountId: string;
        fundingSourceId: string | null;
        treasuryAccountId: string | null;
        railReference: string | null;
        journalEntryId: string | null;
        settlementCurrency: string;
        loanApprovedAt: Date | null;
        agreementAcceptedAt: Date | null;
        conditionsSatisfiedAt: Date | null;
        beneficiaryVerifiedAt: Date | null;
        authorizedAt: Date | null;
        instructionRecordedAt: Date | null;
        reconciledAt: Date | null;
        authorizedBy: string | null;
        secondAuthorizerId: string | null;
        executedBy: string | null;
        twoPersonRequestId: string | null;
        rail: string | null;
        instructionHash: string | null;
        failureReason: string | null;
    }[]>;
    /** Re-evaluates gate steps 1–4 from source data (never trusts earlier timestamps). */
    runChecks(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        ok: boolean;
        problems: string[];
    }>;
    private highValueThreshold;
    authorize(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    /** The executor must be a DIFFERENT person from the authorizer. Payee details are decrypted only here, in memory. */
    execute(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        status: string;
        railReference: string;
        simulated: boolean;
    }>;
    /** Called on rail confirmation (webhook or finance after statement match). Activates the loan: schedule, ledger, funding, notifications. */
    settle(actorId: string | null, id: string, opts?: {
        fxRate?: number;
        fundingRate?: number;
    }): Promise<{
        already: boolean;
        loanId?: undefined;
        status?: undefined;
    } | {
        loanId: string;
        status: string;
        already?: undefined;
    }>;
    fail(auth: AuthContext, meta: RequestMeta, id: string, reason: string): Promise<void>;
}
