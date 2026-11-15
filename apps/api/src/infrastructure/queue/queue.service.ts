import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Queue, QueueEvents, JobsOptions } from 'bullmq';
import Redis from 'ioredis';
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

/** API processes only ENQUEUE; the worker process (src/worker.ts) consumes — transaction processing is separately deployable. */
@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly log = new Logger('Queue');
  private readonly queues = new Map<string, Queue>();
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  queue(name: QueueName): Queue {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, { connection: this.redis.duplicate({ maxRetriesPerRequest: null }), defaultJobOptions: { attempts: 5, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 1000, removeOnFail: 5000 } });
      this.queues.set(name, q);
    }
    return q;
  }
  add(name: QueueName, job: string, data: Record<string, unknown> = {}, opts: JobsOptions = {}) {
    return this.queue(name).add(job, data, opts);
  }
  /** Idempotent repeatable (cron) job registration, called by the worker on boot. */
  async repeat(name: QueueName, job: string, pattern: string, tz = 'UTC') {
    await this.queue(name).add(job, {}, { repeat: { pattern, tz }, jobId: `repeat:${job}` });
  }
  async onModuleDestroy() {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}
