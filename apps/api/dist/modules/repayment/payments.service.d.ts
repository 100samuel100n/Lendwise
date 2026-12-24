import { PaymentIntent } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { LedgerService } from '../accounting/ledger.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { TreasuryService } from '../treasury/treasury.service';
import { PaymentRailPort } from '../../integrations/adapters';
import type { AuthContext, RequestMeta } from '../../common/types';
/**
 * Repayment engine. Every receipt is allocated through an explicit, per-product waterfall into named buckets that map 1:1 to
 * ledger postings. Money is never "subtracted from a balance". Processing is idempotent (payment idempotency key + journal keys) and
 * serialised per loan with an advisory lock.
 */
export declare class PaymentsService {
    private readonly prisma;
    private readonly audit;
    private readonly outbox;
    private readonly ledger;
    private readonly notify;
    private readonly rt;
    private readonly treasury;
    private readonly rail;
    private readonly log;
    constructor(prisma: PrismaService, audit: AuditService, outbox: OutboxService, ledger: LedgerService, notify: NotificationService, rt: RealtimePublisher, treasury: TreasuryService, rail: PaymentRailPort);
    /** Customer (or staff on behalf) initiates a payment. Direct debit goes via the rail; manual reference returns bank instructions. */
    initiate(actor: {
        userId: string;
        customerId?: string;
        type: 'CUSTOMER' | 'STAFF';
    }, meta: RequestMeta, d: {
        loanId: string;
        amountMinor: number;
        intent: PaymentIntent;
        idempotencyKey: string;
        method: string;
    }): Promise<{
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
    private view;
    /** Rail confirmation / manual posting by finance. Idempotent. */
    confirm(paymentId: string, actorId: string | null, receivedOn?: string): Promise<any>;
    private allocateAndPost;
    /** Reverse a bounced/charged-back payment: reverse the journal, undo allocations, re-open installments. */
    reverse(auth: AuthContext, meta: RequestMeta, paymentId: string, reason: string): Promise<void>;
    markFailed(paymentId: string, code: string): Promise<void>;
    settlementQuote(loanId: string, asOf?: string): Promise<{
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
    /** Unapplied customer funds are first applied to due items; leftover is applied to principal ONLY if the customer asked for an additional-principal payment. */
    applySuspense(loanId: string): Promise<void>;
    /** After a principal prepayment (applied at a due-date boundary, so no stub period): re-amortise the remainder. */
    private reamortise;
    refund(auth: AuthContext, meta: RequestMeta, loanId: string, amountMinor: number, reason: string): Promise<void>;
    list(q: {
        loanId?: string;
        customerId?: string;
        status?: string;
        take: number;
        skip: number;
    }): Promise<{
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
}
