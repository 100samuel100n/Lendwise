import type { Request } from 'express';
import { PaymentsService } from './payments.service';
import { OriginationService } from '../loan-origination/origination.service';
import { LoansService } from '../loan-servicing/loans.service';
import { AppConfig } from '../../config/config';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class PaymentsController {
    private readonly svc;
    private readonly orig;
    private readonly loans;
    private readonly cfg;
    constructor(svc: PaymentsService, orig: OriginationService, loans: LoansService, cfg: AppConfig);
    pay(b: any, a: AuthContext, m: RequestMeta): Promise<{
        id: any;
        reference: any;
        status: any;
        amountMinor: number;
        currency: any;
        intent: any;
        method: any;
        createdAt: any;
        receivedAt: any;
    }>;
    quote(id: string, a: AuthContext): Promise<{
        principalMinor: number;
        totalMinor: number;
        asOf: string;
        accruedInterestMinor: number;
        dueInterestMinor: number;
        feesMinor: number;
        penaltiesMinor: number;
        taxMinor: number;
        earlyRepaymentFeeMinor: number;
        perDiemMinor: number;
        validForDays: number;
    }>;
    myLoans(a: AuthContext): Promise<{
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
    myLoan(id: string, a: AuthContext): Promise<{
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
    statement(id: string, from: string, to: string, a: AuthContext): Promise<{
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
    autopay(id: string, b: {
        enabled: boolean;
        bankAccountId?: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    list(a: AuthContext, q: any): Promise<{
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
    detail(id: string, a: AuthContext, m: RequestMeta): Promise<{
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
    restructure(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    waive(id: string, b: any, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    chargeOff(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    recovery(id: string, b: {
        amountMinor: number;
        source: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    payments(q: any): Promise<{
        id: any;
        reference: any;
        status: any;
        amountMinor: number;
        currency: any;
        intent: any;
        method: any;
        createdAt: any;
        receivedAt: any;
    }[]>;
    manual(b: {
        loanId: string;
        amountMinor: number;
        reference: string;
        receivedOn?: string;
    }, a: AuthContext, m: RequestMeta): Promise<any>;
    reverse(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    refund(id: string, b: {
        amountMinor: number;
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    webhook(req: Request & {
        rawBody?: Buffer;
    }, sig: string, b: {
        event: string;
        paymentId?: string;
        disbursementId?: string;
        code?: string;
    }): Promise<{
        received: boolean;
    }>;
}
