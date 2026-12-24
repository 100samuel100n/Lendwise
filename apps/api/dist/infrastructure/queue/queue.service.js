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
exports.QueueService = exports.QUEUES = void 0;
const common_1 = require("@nestjs/common");
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const config_1 = require("../../config/config");
const redis_module_1 = require("../redis/redis.module");
exports.QUEUES = {
    SCAN: 'scan',
    NOTIFY: 'notify',
    SERVICING: 'servicing',
    COMPLIANCE: 'compliance',
    PRIVACY: 'privacy',
    OUTBOX: 'outbox',
    REPORTING: 'reporting',
    TREASURY: 'treasury',
    MODELS: 'models',
};
/** Does a 5-field cron expression (minute hour day-of-month month day-of-week; *, numbers, lists, step) match this minute? */
function cronMatches(pattern, d) {
    const f = pattern.trim().split(/\s+/);
    if (f.length !== 5)
        return false;
    const vals = [d.getUTCMinutes(), d.getUTCHours(), d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCDay()];
    return f.every((spec, i) => spec.split(',').some((p) => {
        if (p === '*')
            return true;
        const step = /^\*\/(\d+)$/.exec(p);
        if (step)
            return vals[i] % Number(step[1]) === 0;
        return Number(p) === vals[i];
    }));
}
/**
 * With REDIS_URL set: BullMQ queues, consumed by the workers (in-process or a separate worker service).
 * WITHOUT Redis: jobs run in THIS process (retried with backoff) and cron jobs are scheduled by a one-minute timer (UTC).
 * That keeps everything working on a single instance; use Redis once you scale out.
 */
let QueueService = class QueueService {
    redis;
    cfg;
    log = new common_1.Logger('Queue');
    queues = new Map();
    handlers = new Map();
    crons = [];
    timer;
    constructor(redis, cfg) {
        this.redis = redis;
        this.cfg = cfg;
    }
    get inMemory() { return !this.cfg.REDIS_URL; }
    /** In-memory mode only: the worker registers its handlers here instead of creating BullMQ workers. */
    registerHandler(name, fn) { this.handlers.set(name, fn); }
    queue(name) {
        let q = this.queues.get(name);
        if (!q) {
            q = new bullmq_1.Queue(name, { connection: this.redis.duplicate({ maxRetriesPerRequest: null }), defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 } });
            this.queues.set(name, q);
        }
        return q;
    }
    async runInline(name, job, data, attempt) {
        const h = this.handlers.get(name);
        if (!h) {
            if (attempt < 20)
                setTimeout(() => void this.runInline(name, job, data, attempt + 1), 1000);
            return;
        } // handlers register just after boot
        try {
            await h({ name: job, data });
            this.log.log(`${name}/${job} ok`);
        }
        catch (e) {
            this.log.error(`${name}/${job} failed: ${e.message}`);
            if (attempt < 4)
                setTimeout(() => void this.runInline(name, job, data, attempt + 1), 5_000 * 2 ** attempt);
        }
    }
    add(name, job, data = {}, opts = {}) {
        if (this.inMemory) {
            setTimeout(() => void this.runInline(name, job, data, 0), Number(opts.delay ?? 0));
            return Promise.resolve(undefined);
        }
        return this.queue(name).add(job, data, opts);
    }
    /** Idempotent repeatable (cron) job registration, called by the worker on boot. */
    async repeat(name, job, pattern, tz = 'UTC') {
        if (this.inMemory) {
            if (!this.crons.some((c) => c.name === name && c.job === job))
                this.crons.push({ name, job, pattern });
            this.timer ??= setInterval(() => { const now = new Date(); for (const c of this.crons)
                if (cronMatches(c.pattern, now))
                    void this.runInline(c.name, c.job, {}, 0); }, 60_000);
            return;
        }
        await this.queue(name).add(job, {}, { repeat: { pattern, tz }, jobId: `repeat:${job}` });
    }
    async onModuleDestroy() {
        if (this.timer)
            clearInterval(this.timer);
        await Promise.all([...this.queues.values()].map((q) => q.close()));
    }
};
exports.QueueService = QueueService;
exports.QueueService = QueueService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(redis_module_1.REDIS)),
    __param(1, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [ioredis_1.default, Object])
], QueueService);
//# sourceMappingURL=queue.service.js.map