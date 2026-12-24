import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { LedgerService } from '../accounting/ledger.service';
import { PaymentsService } from '../repayment/payments.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class LoansService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly twoPerson;
    private readonly ledger;
    private readonly payments;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, twoPerson: TwoPersonService, ledger: LedgerService, payments: PaymentsService);
    private brief;
    myLoans(customerId: string): Promise<{
        id: any;
        loanNumber: any;
        status: any;
        currency: any;
        country: any;
        originalPrincipalMinor: number;
        outstandingPrincipalMinor: number;
        annualRatePct: number;
        aprPct: number;
        frequency: any;
        termPeriods: any;
        nextDueDate: any;
        nextDueAmountMinor: number;
        maturityDate: any;
        dpd: any;
        autopay: any;
        product: any;
    }[]>;
    myLoan(customerId: string, id: string): Promise<{
        category: import(".prisma/client").$Enums.ProductCategory;
        rateType: string;
        aprConvention: string;
        commencementDate: Date | null;
        arrearsMinor: number;
        unappliedFundsMinor: number;
        schedule: {
            number: number;
            dueDate: string;
            principalMinor: number;
            interestMinor: number;
            feeMinor: number;
            penaltyMinor: number;
            totalMinor: number;
            paidMinor: number;
            status: import(".prisma/client").$Enums.InstallmentStatus;
        }[];
        payments: {
            id: string;
            reference: string;
            amountMinor: number;
            status: import(".prisma/client").$Enums.PaymentStatus;
            method: string;
            intent: string;
            createdAt: Date;
        }[];
        hardshipRequests: {
            id: string;
            status: import(".prisma/client").$Enums.HardshipStatus;
            requestedRelief: string;
            createdAt: Date;
        }[];
        earlyRepayment: {
            allowed: any;
            feeType: any;
        } | null;
        id: any;
        loanNumber: any;
        status: any;
        currency: any;
        country: any;
        originalPrincipalMinor: number;
        outstandingPrincipalMinor: number;
        annualRatePct: number;
        aprPct: number;
        frequency: any;
        termPeriods: any;
        nextDueDate: any;
        nextDueAmountMinor: number;
        maturityDate: any;
        dpd: any;
        autopay: any;
        product: any;
    }>;
    statement(customerId: string, id: string, from?: string, to?: string): Promise<{
        loanNumber: string;
        currency: string;
        lines: {
            date: string;
            kind: string;
            memo: string;
            account: string;
            debitMinor: number;
            creditMinor: number;
        }[];
    }>;
    setAutopay(customerId: string, loanId: string, enabled: boolean, bankAccountId?: string): Promise<void>;
    staffList(auth: AuthContext, q: {
        status?: string;
        country?: string;
        q?: string;
        take: number;
        skip: number;
    }): Promise<{
        customerId: string;
        customer: string;
        id: any;
        loanNumber: any;
        status: any;
        currency: any;
        country: any;
        originalPrincipalMinor: number;
        outstandingPrincipalMinor: number;
        annualRatePct: number;
        aprPct: number;
        frequency: any;
        termPeriods: any;
        nextDueDate: any;
        nextDueAmountMinor: number;
        maturityDate: any;
        dpd: any;
        autopay: any;
        product: any;
    }[]>;
    staffDetail(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        customer: {
            id: string;
            legalFirstName: string | null;
            legalLastName: string | null;
            vulnerable: boolean;
        };
        modifications: {
            id: string;
            createdAt: Date;
            approvedBy: string | null;
            reason: string;
            kind: string;
            loanId: string;
            requestedBy: string;
            twoPersonRequestId: string | null;
            before: import("@prisma/client/runtime/library").JsonValue;
            after: import("@prisma/client/runtime/library").JsonValue;
            effectiveDate: Date;
        }[];
        terms: {
            id: string;
            createdAt: Date;
            approvedBy: string | null;
            reason: string;
            version: number;
            loanId: string;
            supersededAt: Date | null;
            frequency: string;
            effectiveFrom: Date;
            interestMethod: string;
            annualRatePct: import("@prisma/client/runtime/library").Decimal;
            twoPersonRequestId: string | null;
            remainingPeriods: number;
        }[];
        statusHistory: {
            id: string;
            createdAt: Date;
            actorId: string | null;
            reason: string | null;
            fromStatus: string | null;
            toStatus: string;
            loanId: string;
        }[];
        ledgerReconciliation: {
            loanId: string;
            glPrincipal: string;
            subledgerPrincipal: string;
            principalTies: boolean;
            glInterestReceivable: string;
            glFeesReceivable: string;
            glPenaltyReceivable: string;
            glSuspense: string;
        };
        collateral: {
            id: string;
            type: string;
            description: string;
            valueMinor: number;
            registeredAt: Date | null;
        }[];
        category: import(".prisma/client").$Enums.ProductCategory;
        rateType: string;
        aprConvention: string;
        commencementDate: Date | null;
        arrearsMinor: number;
        unappliedFundsMinor: number;
        schedule: {
            number: number;
            dueDate: string;
            principalMinor: number;
            interestMinor: number;
            feeMinor: number;
            penaltyMinor: number;
            totalMinor: number;
            paidMinor: number;
            status: import(".prisma/client").$Enums.InstallmentStatus;
        }[];
        payments: {
            id: string;
            reference: string;
            amountMinor: number;
            status: import(".prisma/client").$Enums.PaymentStatus;
            method: string;
            intent: string;
            createdAt: Date;
        }[];
        hardshipRequests: {
            id: string;
            status: import(".prisma/client").$Enums.HardshipStatus;
            requestedRelief: string;
            createdAt: Date;
        }[];
        earlyRepayment: {
            allowed: any;
            feeType: any;
        } | null;
        id: any;
        loanNumber: any;
        status: any;
        currency: any;
        country: any;
        originalPrincipalMinor: number;
        outstandingPrincipalMinor: number;
        annualRatePct: number;
        aprPct: number;
        frequency: any;
        termPeriods: any;
        nextDueDate: any;
        nextDueAmountMinor: number;
        maturityDate: any;
        dpd: any;
        autopay: any;
        product: any;
    }>;
    /** Restructure / rate reset / term extension / hardship relief. Two-person approval + a new schedule version + immutable modification record. */
    restructure(auth: AuthContext, meta: RequestMeta, loanId: string, d: {
        kind: 'RATE_RESET' | 'RESTRUCTURE' | 'TERM_EXTENSION' | 'PAYMENT_HOLIDAY';
        newAnnualRatePct?: number;
        newRemainingPeriods?: number;
        holidayPeriods?: number;
        capitalizeArrears?: boolean;
        reason: string;
    }): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    /** Waivers/write-downs of interest, fees or penalties. Two-person. Posts a correcting entry — never edits history. */
    waive(auth: AuthContext, meta: RequestMeta, loanId: string, d: {
        bucket: 'PENALTY' | 'FEE' | 'INTEREST';
        amountMinor: number;
        reason: string;
    }): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    chargeOff(auth: AuthContext, meta: RequestMeta, loanId: string, reason: string): Promise<void>;
    recordRecovery(auth: AuthContext, meta: RequestMeta, loanId: string, amountMinor: number, source: string): Promise<void>;
}
