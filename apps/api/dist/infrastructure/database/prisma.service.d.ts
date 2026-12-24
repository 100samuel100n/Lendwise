import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
export declare class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
    constructor();
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
    lockTx(tx: Prisma.TransactionClient, name: string): Promise<void>;
    /** Serialises concurrent work on a named resource inside a transaction (e.g. a loan's ledger, the audit chain). */
    lock(tx: Prisma.TransactionClient, name: string): Promise<void>;
    /** Serializable-capable transaction helper with sane timeouts. */
    tx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, opts?: {
        timeoutMs?: number;
        isolation?: Prisma.TransactionIsolationLevel;
    }): Promise<T>;
}
