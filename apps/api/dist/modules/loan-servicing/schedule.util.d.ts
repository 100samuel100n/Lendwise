import { ScheduleResult } from '@lending/engine';
import type { Tx } from '../../common/types';
/** Persist an engine schedule as a new active version (previous versions are superseded, never deleted). */
export declare function persistSchedule(tx: Tx, loanId: string, schedule: ScheduleResult, reason: string, createdBy?: string, taxRatePct?: number): Promise<{
    id: string;
    active: boolean;
    createdAt: Date;
    reason: string;
    version: number;
    createdBy: string | null;
    loanId: string;
    totals: import("@prisma/client/runtime/library").JsonValue;
}>;
export declare const outstandingOf: (i: {
    principalMinor: bigint;
    interestMinor: bigint;
    feeMinor: bigint;
    taxMinor: bigint;
    penaltyMinor: bigint;
    paidPrincipalMinor: bigint;
    paidInterestMinor: bigint;
    paidFeeMinor: bigint;
    paidTaxMinor: bigint;
    paidPenaltyMinor: bigint;
}) => {
    PENALTY: number;
    FEE: number;
    TAX: number;
    INTEREST: number;
    PRINCIPAL: number;
};
