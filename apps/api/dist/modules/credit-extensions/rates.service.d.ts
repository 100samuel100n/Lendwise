import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { LoansService } from '../loan-servicing/loans.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Variable-rate management.
 *  1. Staff (or a feed adapter) record published reference-rate observations (SONIA, SOFR, EURIBOR, …).
 *  2. The daily job finds variable-rate loans whose product references that rate, computes  reference + spread  (within floor/cap),
 *     and — if it differs from the loan's current rate — creates a RateReset effective after the contractual notice period and
 *     notifies the customer.
 *  3. On/after the effective date a person with `loan:modify_terms` applies it. Applying goes through LoansService.restructure
 *     (two-person approval, new schedule version, immutable modification record) — rates never change silently.
 */
export declare class RatesService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    private readonly loans;
    private readonly log;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService, loans: LoansService);
    record(auth: AuthContext, meta: RequestMeta, d: {
        name: string;
        effectiveDate: string;
        ratePct: number;
        source?: string;
    }): Promise<{
        id: string;
    }>;
    list(auth: AuthContext, name?: string): Promise<{
        id: string;
        name: string;
        effectiveDate: string;
        ratePct: number;
        source: string | null;
    }[]>;
    /** Daily job. Idempotent: at most one open reset per loan. */
    planResets(asOf?: string): Promise<{
        checked: number;
        created: number;
    }>;
    pending(auth: AuthContext): Promise<{
        id: string;
        loanId: string;
        loanNumber: string;
        currentRatePct: number;
        newRatePct: number;
        referenceRatePct: number | null;
        effectiveDate: string;
        due: boolean;
    }[]>;
    apply(auth: AuthContext, meta: RequestMeta, id: string): Promise<any>;
}
