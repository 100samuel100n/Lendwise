import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoansService } from '../loan-servicing/loans.service';
import { AppConfig } from '../../config/config';
/** Customer documents generated on demand from the ledger / payment records: statements, receipts, closure certificates. Never stored. */
export declare class StatementsService {
    private readonly prisma;
    private readonly audit;
    private readonly loans;
    private readonly cfg;
    constructor(prisma: PrismaService, audit: AuditService, loans: LoansService, cfg: AppConfig);
    private footer;
    statementPdf(customerId: string, loanId: string, from?: string, to?: string): Promise<{
        filename: string;
        buffer: Buffer<ArrayBufferLike>;
    }>;
    receiptPdf(customerId: string, paymentId: string): Promise<{
        filename: string;
        buffer: Buffer<ArrayBufferLike>;
    }>;
    /** Only for a loan that is CLOSED with nothing outstanding; states which security (if any) has been released. */
    closureCertificatePdf(customerId: string, loanId: string): Promise<{
        filename: string;
        buffer: Buffer<ArrayBufferLike>;
    }>;
}
