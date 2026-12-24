import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super({ log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'] });
  }
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }

  lockTx(tx: Prisma.TransactionClient, name: string) {
    return this.lock(tx, name);
  }

  /** Serialises concurrent work on a named resource inside a transaction (e.g. a loan's ledger, the audit chain). */
  async lock(tx: Prisma.TransactionClient, name: string): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${name}))`;
  }

  /** Serializable-capable transaction helper with sane timeouts. */
  tx<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>, opts: { timeoutMs?: number; isolation?: Prisma.TransactionIsolationLevel } = {}): Promise<T> {
    return this.$transaction(fn, { timeout: opts.timeoutMs ?? 20_000, maxWait: 5_000, isolationLevel: opts.isolation ?? Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}
