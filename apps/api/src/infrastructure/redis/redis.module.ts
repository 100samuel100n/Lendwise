import { EventEmitter } from 'node:events';
import { Global, Inject, Injectable, Logger, Module } from '@nestjs/common';
import Redis from 'ioredis';
import { CONFIG, AppConfig } from '../../config/config';

export const REDIS = Symbol('REDIS');

/**
 * Minimal in-memory stand-in for the parts of ioredis this app uses (get/set/del/incr/expire/ttl/ping/publish/subscribe).
 * Used when REDIS_URL is empty so Redis is OPTIONAL. Limits: one API instance only, and state (rate-limit counters, in-flight
 * MFA/OAuth challenges) is lost on restart. Set REDIS_URL to use real Redis.
 */
export class MemoryRedis extends EventEmitter {
  private readonly data = new Map<string, { v: string; exp: number | null }>();
  private readonly bus: EventEmitter;
  private channels = new Set<string>();
  constructor(bus?: EventEmitter) { super(); this.bus = bus ?? new EventEmitter(); this.bus.setMaxListeners(0); }
  private live(k: string) { const e = this.data.get(k); if (!e) return undefined; if (e.exp !== null && e.exp <= Date.now()) { this.data.delete(k); return undefined; } return e; }
  async get(k: string) { return this.live(k)?.v ?? null; }
  async set(k: string, v: string | number, ...args: Array<string | number>) {
    const flags = args.map((a) => String(a).toUpperCase());
    if (flags.includes('NX') && this.live(k)) return null;
    let exp: number | null = null;
    const i = flags.indexOf('EX');
    if (i >= 0) exp = Date.now() + Number(args[i + 1]) * 1000;
    else if (flags.includes('KEEPTTL')) exp = this.live(k)?.exp ?? null;
    this.data.set(k, { v: String(v), exp });
    return 'OK';
  }
  async del(...keys: string[]) { let n = 0; for (const k of keys) if (this.data.delete(k)) n++; return n; }
  async incr(k: string) { const e = this.live(k); const n = Number(e?.v ?? 0) + 1; this.data.set(k, { v: String(n), exp: e?.exp ?? null }); return n; }
  async expire(k: string, s: number) { const e = this.live(k); if (!e) return 0; e.exp = Date.now() + s * 1000; return 1; }
  async ttl(k: string) { const e = this.live(k); if (!e) return -2; return e.exp === null ? -1 : Math.max(0, Math.ceil((e.exp - Date.now()) / 1000)); }
  async ping() { return 'PONG'; }
  async publish(ch: string, msg: string) { return this.bus.emit(`ch:${ch}`, msg) ? 1 : 0; }
  async subscribe(ch: string) { if (!this.channels.has(ch)) { this.channels.add(ch); this.bus.on(`ch:${ch}`, (m: string) => this.emit('message', ch, m)); } return 1; }
  duplicate() { return new MemoryRedis(this.bus); }
  async quit() { return 'OK'; }
  disconnect() { /* nothing to close */ }
}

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
    {
      provide: REDIS, inject: [CONFIG],
      useFactory: (c: AppConfig): Redis => {
        const log = new Logger('Redis');
        if (!c.REDIS_URL) { log.warn('REDIS_URL not set — using in-memory fallback (single instance; state lost on restart)'); return new MemoryRedis() as unknown as Redis; }
        const r = new Redis(c.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: true, lazyConnect: false });
        let last = 0;
        r.on('error', (e) => { if (Date.now() - last > 30_000) { last = Date.now(); log.error(`Redis error: ${e.message}`); } }); // log, never crash, never spam
        return r;
      },
    },
    RateLimiter,
  ],
  exports: [REDIS, RateLimiter],
})
export class RedisModule {}