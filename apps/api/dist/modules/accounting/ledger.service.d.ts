import { AccountCode, JournalDraft } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { Tx } from '../../common/types';
export interface PostContext {
    legalEntityId: string;
    valueDate: string;
    idempotencyKey: string;
    loanId?: string;
    paymentId?: string;
    disbursementId?: string;
    createdBy?: string;
    treasuryAccountId?: string;
}
/**
 * General ledger. Rules enforced here AND in the database (hardening.sql):
 *  - double-entry; entries balance in one currency; amounts are integers
 *  - entries are immutable; corrections are new reversing entries
 *  - posting is idempotent by key (retries/webhook replays cannot double-post)
 *  - subledger (loan balances) is reconcilable to the ledger — see reconcileLoan()
 */
export declare class LedgerService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    account(tx: Tx, legalEntityId: string, code: AccountCode, currency: string, treasuryAccountId?: string): Promise<{
        type: import(".prisma/client").$Enums.AccountType;
        name: string;
        id: string;
        active: boolean;
        createdAt: Date;
        currency: string;
        legalEntityId: string;
        logicalCode: string;
        treasuryAccountId: string | null;
    }>;
    post(tx: Tx, draft: JournalDraft, ctx: PostContext): Promise<{
        id: string;
        currency: string;
        seq: bigint;
        kind: string;
        createdBy: string | null;
        loanId: string | null;
        legalEntityId: string;
        disbursementId: string | null;
        paymentId: string | null;
        idempotencyKey: string;
        memo: string;
        postedAt: Date;
        valueDate: Date;
        reversesId: string | null;
    }>;
    /** Correcting entry. Original entry is untouched; a mirror entry links back via reversesId. */
    reverse(tx: Tx, entryId: string, reason: string, key: string, createdBy?: string): Promise<{
        id: string;
        currency: string;
        seq: bigint;
        kind: string;
        createdBy: string | null;
        loanId: string | null;
        legalEntityId: string;
        disbursementId: string | null;
        paymentId: string | null;
        idempotencyKey: string;
        memo: string;
        postedAt: Date;
        valueDate: Date;
        reversesId: string | null;
    }>;
    defaultEntity(country: string): Promise<{
        address: import("@prisma/client/runtime/library").JsonValue | null;
        name: string;
        id: string;
        active: boolean;
        createdAt: Date;
        country: string;
        registrationNumber: string | null;
        reportingCurrency: string;
    }>;
    trialBalance(legalEntityId?: string, asOf?: string): Promise<{
        rows: {
            debit: string;
            credit: string;
            balance: string;
            code: string;
            name: string;
            type: string;
            currency: string;
        }[];
        totals: {
            [k: string]: {
                debit: string;
                credit: string;
                balanced: boolean;
            };
        };
    }>;
    /** Subledger ↔ ledger tie-out for one loan: receivable balances in the GL must equal what the servicing tables say. */
    reconcileLoan(loanId: string): Promise<{
        loanId: string;
        glPrincipal: string;
        subledgerPrincipal: string;
        principalTies: boolean;
        glInterestReceivable: string;
        glFeesReceivable: string;
        glPenaltyReceivable: string;
        glSuspense: string;
    }>;
    entries(q: {
        loanId?: string;
        take: number;
        skip: number;
    }): Promise<{
        seq: string;
        lines: {
            debitMinor: string;
            creditMinor: string;
            account: {
                name: string;
                logicalCode: string;
            };
            id: string;
            loanId: string | null;
            memo: string | null;
            entryId: string;
            accountId: string;
        }[];
        id: string;
        currency: string;
        kind: string;
        createdBy: string | null;
        loanId: string | null;
        legalEntityId: string;
        disbursementId: string | null;
        paymentId: string | null;
        idempotencyKey: string;
        memo: string;
        postedAt: Date;
        valueDate: Date;
        reversesId: string | null;
    }[]>;
}
