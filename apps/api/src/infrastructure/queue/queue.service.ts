import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue, JobsOptions } from 'bullmq';
import Redis from 'ioredis';
import { CONFIG, AppConfig } from '../../config/config';
import { REDIS } from '../redis/redis.module';

export const QUEUES = {
  SCAN: 'scan',
  NOTIFY: 'notify',
  SERVICING: 'servicing',
  COMPLIANCE: 'compliance',
  PRIVACY: 'privacy',
  OUTBOX: 'outbox',
  REPORTING: 'reporting',
  TREASURY: 'treasury',
  MODELS: 'models',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
type Handler = (job: { name: string; data: any }) => Promise<unknown>;

/** Does a 5-field cron expression (minute hour day-of-month month day-of-week; *, numbers, lists, step) match this minute? */
function cronMatches(pattern: string, d: Date): boolean {
  const f = pattern.trim().split(/\s+/);
  if (f.length !== 5) return false;
  const vals = [d.getUTCMinutes(), d.getUTCHours(), d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCDay()];
  return f.every((spec, i) => spec.split(',').some((p) => {
    if (p === '*') return true;
    const step = /^\*\/(\d+)$/.exec(p);
    if (step) return vals[i] % Number(step[1]) === 0;
    return Number(p) === vals[i];
  }));
}

/**
 * With REDIS_URL set: BullMQ queues, consumed by the workers (in-process or a separate worker service).
 * WITHOUT Redis: jobs run in THIS process (retried with backoff) and cron jobs are scheduled by a one-minute timer (UTC).
 * That keeps everything working on a single instance; use Redis once you scale out.
 */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly log = new Logger('Queue');
  private readonly queues = new Map<string, Queue>();
  private readonly handlers = new Map<string, Handler>();
  private readonly crons: Array<{ name: QueueName; job: string; pattern: string }> = [];
  private timer?: NodeJS.Timeout;
  constructor(@Inject(REDIS) private readonly redis: Redis, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  get inMemory() { return !this.cfg.REDIS_URL; }
  /** In-memory mode only: the worker registers its handlers here instead of creating BullMQ workers. */
  registerHandler(name: QueueName, fn: Handler) { this.handlers.set(name, fn); }

  queue(name: QueueName): Queue {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, { connection: this.redis.duplicate({ maxRetriesPerRequest: null }), defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 } });
      this.queues.set(name, q);
    }
    return q;
  }

  private async runInline(name: QueueName, job: string, data: Record<string, unknown>, attempt: number): Promise<void> {
    const h = this.handlers.get(name);
    if (!h) { if (attempt < 20) setTimeout(() => void this.runInline(name, job, data, attempt + 1), 1000); return; } // handlers register just after boot
    try { await h({ name: job, data }); this.log.log(`${name}/${job} ok`); }
    catch (e) {
      this.log.error(`${name}/${job} failed: ${(e as Error).message}`);
      if (attempt < 4) setTimeout(() => void this.runInline(name, job, data, attempt + 1), 5_000 * 2 ** attempt);
    }
  }

  add(name: QueueName, job: string, data: Record<string, unknown> = {}, opts: JobsOptions = {}) {
    if (this.inMemory) { setTimeout(() => void this.runInline(name, job, data, 0), Number(opts.delay ?? 0)); return Promise.resolve(undefined as any); }
    return this.queue(name).add(job, data, opts);
  }

  /** Idempotent repeatable (cron) job registration, called by the worker on boot. */
  async repeat(name: QueueName, job: string, pattern: string, tz = 'UTC') {
    if (this.inMemory) {
      if (!this.crons.some((c) => c.name === name && c.job === job)) this.crons.push({ name, job, pattern });
      this.timer ??= setInterval(() => { const now = new Date(); for (const c of this.crons) if (cronMatches(c.pattern, now)) void this.runInline(c.name, c.job, {}, 0); }, 60_000);
      return;
    }
    await this.queue(name).add(job, {}, { repeat: { pattern, tz }, jobId: `repeat:${job}` });
  }

  async onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}