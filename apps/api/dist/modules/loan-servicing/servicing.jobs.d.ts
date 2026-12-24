import { PrismaService } from '../../infrastructure/database/prisma.service';
import { LedgerService } from '../accounting/ledger.service';
import { NotificationService } from '../notifications/notification.service';
import { PaymentsService } from '../repayment/payments.service';
import { OutboxService } from '../audit/outbox.service';
import { CollectionsService } from '../collections/collections.service';
/** Daily servicing batch. Every step is idempotent and safe to re-run (journal idempotency keys, status guards). */
export declare class ServicingJobs {
    private readonly prisma;
    private readonly ledger;
    private readonly notify;
    private readonly payments;
    private readonly outbox;
    private readonly collections;
    private readonly log;
    constructor(prisma: PrismaService, ledger: LedgerService, notify: NotificationService, payments: PaymentsService, outbox: OutboxService, collections: CollectionsService);
    runDaily(asOf?: string): Promise<{
        loans: number;
        accrued: number;
        errors: number;
    }>;
    /** Accrue interest daily; the per-day amounts of an instalment sum EXACTLY to its scheduled interest, so receivable ties to the schedule. */
    accrue(loanId: string, asOf: string): Promise<number>;
    /** Installment reaches its due date: becomes DUE and its recurring fee becomes receivable. */
    processDue(loanId: string, asOf: string): Promise<void>;
    penalties(loanId: string, asOf: string): Promise<void>;
    updateStatus(loanId: string, asOf: string): Promise<void>;
    reminders(asOf: string): Promise<void>;
    /** Secured lending: monitor LTV against latest valuation; flag breaches and stale valuations/insurance. */
    ltvMonitor(asOf: string): Promise<void>;
}
