import { EventEmitter } from 'node:events';
import Redis from 'ioredis';
export declare const REDIS: unique symbol;
/**
 * Minimal in-memory stand-in for the parts of ioredis this app uses (get/set/del/incr/expire/ttl/ping/publish/subscribe).
 * Used when REDIS_URL is empty so Redis is OPTIONAL. Limits: one API instance only, and state (rate-limit counters, in-flight
 * MFA/OAuth challenges) is lost on restart. Set REDIS_URL to use real Redis.
 */
export declare class MemoryRedis extends EventEmitter {
    private readonly data;
    private readonly bus;
    private channels;
    constructor(bus?: EventEmitter);
    private live;
    get(k: string): Promise<string | null>;
    set(k: string, v: string | number, ...args: Array<string | number>): Promise<"OK" | null>;
    del(...keys: string[]): Promise<number>;
    incr(k: string): Promise<number>;
    expire(k: string, s: number): Promise<0 | 1>;
    ttl(k: string): Promise<number>;
    ping(): Promise<string>;
    publish(ch: string, msg: string): Promise<0 | 1>;
    subscribe(ch: string): Promise<number>;
    duplicate(): MemoryRedis;
    quit(): Promise<string>;
    disconnect(): void;
}
export declare class RateLimiter {
    private readonly redis;
    constructor(redis: Redis);
    /** Fixed-window limiter. Fails OPEN for availability only on Redis errors; auth endpoints also have DB lockouts. */
    hit(key: string, limit: number, windowSec: number): Promise<{
        allowed: boolean;
        remaining: number;
        retryAfterSec: number;
    }>;
}
export declare class RedisModule {
}
