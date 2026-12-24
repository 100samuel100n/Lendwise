import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Facilities (revolving / committed credit lines). AVAILABILITY IS ALWAYS COMPUTED, never stored:
 *   available = limit − Σ outstanding principal of live loans drawn on the facility − Σ approved-but-unfunded drawdowns
 * so a repayment on a revolving facility restores headroom automatically and concurrent drawdowns cannot over-commit it.
 */
export declare class FacilitiesService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService);
    availability(facilityId: string): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
    }>;
    private view;
    mine(customerId: string): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }[]>;
    myDrawdowns(customerId: string, facilityId: string): Promise<{
        id: string;
        amountMinor: number;
        termPeriods: number;
        status: string;
        purpose: string | null;
        decisionNote: string | null;
        createdAt: Date;
    }[]>;
    requestDrawdown(customerId: string, facilityId: string, d: {
        amountMinor: number;
        termPeriods: number;
        purpose?: string;
    }): Promise<{
        id: string;
        status: string;
    }>;
    cancelDrawdown(customerId: string, id: string): Promise<{
        ok: boolean;
    }>;
    list(auth: AuthContext, q: {
        status?: string;
        customerId?: string;
    }): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }[]>;
    detail(auth: AuthContext, id: string): Promise<{
        loans: {
            outstandingPrincipalMinor: number;
            status: import(".prisma/client").$Enums.LoanStatus;
            id: string;
            loanNumber: string;
        }[];
        drawdowns: {
            id: string;
            amountMinor: number;
            termPeriods: number;
            status: string;
            purpose: string | null;
            createdAt: Date;
        }[];
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }>;
    create(auth: AuthContext, meta: RequestMeta, d: {
        customerId: string;
        businessId?: string;
        productId: string;
        currency: string;
        limitMinor: number;
        expiryDate?: string;
        revolving?: boolean;
    }): Promise<{
        limitMinor: number;
        drawnMinor: number;
        reservedMinor: number;
        pendingRequestsMinor: number;
        availableMinor: number;
        expired: boolean;
        id: any;
        reference: any;
        customerId: any;
        businessId: any;
        productId: any;
        currency: any;
        status: any;
        revolving: any;
        expiryDate: any;
    }>;
    setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'ACTIVE' | 'FROZEN' | 'CLOSED', reason: string): Promise<{
        ok: boolean;
    }>;
    decideDrawdown(auth: AuthContext, meta: RequestMeta, id: string, d: {
        approve: boolean;
        note?: string;
    }): Promise<{
        ok: boolean;
    }>;
    /** Link the loan originated for an approved drawdown; from then on its balance (not the reservation) counts against the limit. */
    fundDrawdown(auth: AuthContext, meta: RequestMeta, id: string, loanId: string): Promise<{
        ok: boolean;
    }>;
}
