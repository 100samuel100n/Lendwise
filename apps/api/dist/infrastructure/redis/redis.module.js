"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RedisModule = exports.RateLimiter = exports.MemoryRedis = exports.REDIS = void 0;
const node_events_1 = require("node:events");
const common_1 = require("@nestjs/common");
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("../../config/config");
exports.REDIS = Symbol('REDIS');
/**
 * Minimal in-memory stand-in for the parts of ioredis this app uses (get/set/del/incr/expire/ttl/ping/publish/subscribe).
 * Used when REDIS_URL is empty so Redis is OPTIONAL. Limits: one API instance only, and state (rate-limit counters, in-flight
 * MFA/OAuth challenges) is lost on restart. Set REDIS_URL to use real Redis.
 */
class MemoryRedis extends node_events_1.EventEmitter {
    data = new Map();
    bus;
    channels = new Set();
    constructor(bus) { super(); this.bus = bus ?? new node_events_1.EventEmitter(); this.bus.setMaxListeners(0); }
    live(k) { const e = this.data.get(k); if (!e)
        return undefined; if (e.exp !== null && e.exp <= Date.now()) {
        this.data.delete(k);
        return undefined;
    } return e; }
    async get(k) { return this.live(k)?.v ?? null; }
    async set(k, v, ...args) {
        const flags = args.map((a) => String(a).toUpperCase());
        if (flags.includes('NX') && this.live(k))
            return null;
        let exp = null;
        const i = flags.indexOf('EX');
        if (i >= 0)
            exp = Date.now() + Number(args[i + 1]) * 1000;
        else if (flags.includes('KEEPTTL'))
            exp = this.live(k)?.exp ?? null;
        this.data.set(k, { v: String(v), exp });
        return 'OK';
    }
    async del(...keys) { let n = 0; for (const k of keys)
        if (this.data.delete(k))
            n++; return n; }
    async incr(k) { const e = this.live(k); const n = Number(e?.v ?? 0) + 1; this.data.set(k, { v: String(n), exp: e?.exp ?? null }); return n; }
    async expire(k, s) { const e = this.live(k); if (!e)
        return 0; e.exp = Date.now() + s * 1000; return 1; }
    async ttl(k) { const e = this.live(k); if (!e)
        return -2; return e.exp === null ? -1 : Math.max(0, Math.ceil((e.exp - Date.now()) / 1000)); }
    async ping() { return 'PONG'; }
    async publish(ch, msg) { return this.bus.emit(`ch:${ch}`, msg) ? 1 : 0; }
    async subscribe(ch) { if (!this.channels.has(ch)) {
        this.channels.add(ch);
        this.bus.on(`ch:${ch}`, (m) => this.emit('message', ch, m));
    } return 1; }
    duplicate() { return new MemoryRedis(this.bus); }
    async quit() { return 'OK'; }
    disconnect() { }
}
exports.MemoryRedis = MemoryRedis;
let RateLimiter = class RateLimiter {
    redis;
    constructor(redis) {
        this.redis = redis;
    }
    /** Fixed-window limiter. Fails OPEN for availability only on Redis errors; auth endpoints also have DB lockouts. */
    async hit(key, limit, windowSec) {
        try {
            const k = `rl:${key}`;
            const n = await this.redis.incr(k);
            if (n === 1)
                await this.redis.expire(k, windowSec);
            const ttl = n > limit ? await this.redis.ttl(k) : 0;
            return { allowed: n <= limit, remaining: Math.max(limit - n, 0), retryAfterSec: Math.max(ttl, 0) };
        }
        catch {
            return { allowed: true, remaining: limit, retryAfterSec: 0 };
        }
    }
};
exports.RateLimiter = RateLimiter;
exports.RateLimiter = RateLimiter = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(exports.REDIS)),
    __metadata("design:paramtypes", [ioredis_1.default])
], RateLimiter);
let RedisModule = class RedisModule {
};
exports.RedisModule = RedisModule;
exports.RedisModule = RedisModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        providers: [
            {
                provide: exports.REDIS, inject: [config_1.CONFIG],
                useFactory: (c) => {
                    const log = new common_1.Logger('Redis');
                    if (!c.REDIS_URL) {
                        log.warn('REDIS_URL not set — using in-memory fallback (single instance; state lost on restart)');
                        return new MemoryRedis();
                    }
                    const r = new ioredis_1.default(c.REDIS_URL, { maxRetriesPerRequest: null, enableReadyCheck: true, lazyConnect: false });
                    let last = 0;
                    r.on('error', (e) => { if (Date.now() - last > 30_000) {
                        last = Date.now();
                        log.error(`Redis error: ${e.message}`);
                    } }); // log, never crash, never spam
                    return r;
                },
            },
            RateLimiter,
        ],
        exports: [exports.REDIS, RateLimiter],
    })
], RedisModule);
//# sourceMappingURL=redis.module.js.map