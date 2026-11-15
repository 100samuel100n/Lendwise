import { Global, Inject, Injectable, Module } from '@nestjs/common';
import Redis from 'ioredis';
import { CONFIG, AppConfig } from '../../config/config';

export const REDIS = Symbol('REDIS');

@Injectable()
export class RateLimiter {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}
  /** Fixed-window limiter. Fails OPEN for availability only on Redis errors; auth endpoints also have DB lockouts. */
  async hit(key: string, limit: number, windowSec: number): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
    try {
      const k = `rl:${key}`;
      const n = await this.redis.incr(k);
      if (n === 1) await this.redis.expire(k, windowSec);
      const ttl = n > limit ? await this.redis.ttl(k) : 0;
      return { allowed: n <= limit, remaining: Math.max(limit - n, 0), retryAfterSec: Math.max(ttl, 0) };
    } catch {
      return { allowed: true, remaining: limit, retryAfterSec: 0 };
    }
  }
}

@Global()
@Module({
  providers: [
    { provide: REDIS, inject: [CONFIG], useFactory: (c: AppConfig) => new Redis(c.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: true, lazyConnect: false }) },
    RateLimiter,
  ],
  exports: [REDIS, RateLimiter],
})
export class RedisModule {}
