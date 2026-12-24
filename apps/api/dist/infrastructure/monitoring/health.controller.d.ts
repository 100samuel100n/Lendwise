import Redis from 'ioredis';
import { PrismaService } from '../database/prisma.service';
import { VaultPrismaService } from '../database/vault-prisma.service';
import { ObjectStorage } from '../storage/object-storage.service';
export declare class HealthController {
    private readonly db;
    private readonly vault;
    private readonly redis;
    private readonly storage;
    constructor(db: PrismaService, vault: VaultPrismaService, redis: Redis, storage: ObjectStorage);
    live(): {
        status: string;
    };
    ready(): Promise<{
        status: string;
        checks: Record<string, string>;
    }>;
}
