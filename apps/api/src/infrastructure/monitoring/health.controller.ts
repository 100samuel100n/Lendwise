import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import Redis from 'ioredis';
import { Public } from '../../common/decorators';
import { PrismaService } from '../database/prisma.service';
import { VaultPrismaService } from '../database/vault-prisma.service';
import { REDIS } from '../redis/redis.module';
import { ObjectStorage } from '../storage/object-storage.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: PrismaService, private readonly vault: VaultPrismaService, @Inject(REDIS) private readonly redis: Redis, private readonly storage: ObjectStorage) {}
  @Public() @Get('live') live() { return { status: 'ok' }; }
  @Public() @Get('ready') async ready() {
    const checks: Record<string, string> = {};
    await Promise.all([
      this.db.$queryRaw`SELECT 1`.then(() => (checks.database = 'ok')).catch(() => (checks.database = 'down')),
      this.vault.$queryRaw`SELECT 1`.then(() => (checks.vault = 'ok')).catch(() => (checks.vault = 'down')),
      this.storage.healthy().then((ok) => (checks.storage = ok ? 'ok' : 'down')),
      this.redis.ping().then(() => (checks.redis = 'ok')).catch(() => (checks.redis = 'down')),
    ]);
    if (Object.values(checks).some((v) => v !== 'ok')) throw new ServiceUnavailableException({ code: 'NOT_READY', checks });
    return { status: 'ready', checks };
  }
}
