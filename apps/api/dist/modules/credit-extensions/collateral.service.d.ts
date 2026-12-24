import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Collateral registry: assets, point-in-time valuations (append-only history) and liens with a computed loan-to-value at the time
 * the lien is attached. The daily LTV monitor (ServicingJobs.ltvMonitor) reads the same tables, so what staff register here is
 * what drives monitoring and the origination readiness gate.
 */
export declare class CollateralService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService);
    private view;
    private include;
    mine(customerId: string): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }[]>;
    /** A customer can DECLARE an asset they intend to pledge. It stays PENDING until staff verify evidence and value it. */
    declare(customerId: string, country: string, d: {
        type: string;
        description: string;
        details?: Record<string, unknown>;
        insuranceExpiry?: string;
    }): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }>;
    list(auth: AuthContext, q: {
        customerId?: string;
        applicationId?: string;
        loanId?: string;
        status?: string;
    }): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }[]>;
    register(auth: AuthContext, meta: RequestMeta, d: {
        type: string;
        description: string;
        country: string;
        ownerCustomerId?: string;
        ownerBusinessId?: string;
        details?: Record<string, unknown>;
        registryRef?: string;
        insuranceExpiry?: string;
    }): Promise<{
        id: any;
        type: any;
        description: any;
        country: any;
        status: any;
        registryRef: any;
        insuranceExpiry: any;
        createdAt: any;
        latestValuation: {
            valueMinor: number;
            currency: any;
            method: any;
            valuer: any;
            valuationDate: any;
            nextDue: any;
        } | null;
        liens: any;
    }>;
    addValuation(auth: AuthContext, meta: RequestMeta, id: string, d: {
        valueMinor: number;
        currency: string;
        method: string;
        valuer: string;
        valuationDate: string;
        nextDue?: string;
        documentId?: string;
    }): Promise<{
        id: string;
    }>;
    /** PENDING → ACTIVE requires a valuation and (for insurable asset types) unexpired insurance. */
    setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'ACTIVE' | 'RELEASED' | 'SEIZED', reason: string): Promise<{
        ok: boolean;
    }>;
    /** Attach a lien to an application or loan; LTV is computed from the latest valuation and the amount secured. */
    attachLien(auth: AuthContext, meta: RequestMeta, id: string, d: {
        loanId?: string;
        applicationId?: string;
        rank?: number;
        maxAdvanceMinor?: number;
        registryRef?: string;
        registeredAt?: string;
    }): Promise<{
        id: string;
        ltvPct: number;
    }>;
    releaseLien(auth: AuthContext, meta: RequestMeta, lienId: string, reason: string): Promise<{
        ok: boolean;
    }>;
}
