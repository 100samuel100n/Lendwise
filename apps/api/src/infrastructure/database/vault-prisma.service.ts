import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
// Generated from prisma/vault/schema.prisma (separate database, role and credentials)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PrismaClient: VaultClient } = require('../../generated/vault-client');

@Injectable()
export class VaultPrismaService extends (VaultClient as new (o?: any) => any) implements OnModuleInit, OnModuleDestroy {
  [k: string]: any;
  constructor() {
    super({ datasources: { db: { url: process.env.VAULT_DATABASE_URL } }, log: ['error'] });
  }
  async onModuleInit() {
    await this.$connect();
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
