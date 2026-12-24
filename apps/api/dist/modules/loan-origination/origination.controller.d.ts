import { OriginationService } from './origination.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class OriginationController {
    private readonly svc;
    constructor(svc: OriginationService);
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
    checks(id: string, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
        problems: string[];
    }>;
    authorize(id: string, a: AuthContext, m: RequestMeta): Promise<{
        pendingApproval: boolean;
        approvalRequestId: string;
    } | {
        pendingApproval: boolean;
        approvalRequestId?: undefined;
    }>;
    execute(id: string, a: AuthContext, m: RequestMeta): Promise<{
        status: string;
        railReference: string;
        simulated: boolean;
    }>;
    settle(id: string, b: {
        fxRate?: number;
        fundingRate?: number;
    }, a: AuthContext): Promise<{
        already: boolean;
        loanId?: undefined;
        status?: undefined;
    } | {
        loanId: string;
        status: string;
        already?: undefined;
    }>;
    fail(id: string, b: {
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
}
