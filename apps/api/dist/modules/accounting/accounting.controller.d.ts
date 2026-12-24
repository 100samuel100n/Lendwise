import { LedgerService } from './ledger.service';
export declare class AccountingController {
    private readonly ledger;
    constructor(ledger: LedgerService);
    tb(e?: string, asOf?: string): Promise<{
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
    entries(q: any): Promise<{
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
    reconcile(id: string): Promise<{
        loanId: string;
        glPrincipal: string;
        subledgerPrincipal: string;
        principalTies: boolean;
        glInterestReceivable: string;
        glFeesReceivable: string;
        glPenaltyReceivable: string;
        glSuspense: string;
    }>;
}
