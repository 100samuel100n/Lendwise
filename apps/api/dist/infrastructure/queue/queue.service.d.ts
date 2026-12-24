import { OnModuleDestroy } from '@nestjs/common';
import { Queue, JobsOptions } from 'bullmq';
import Redis from 'ioredis';
import { AppConfig } from '../../config/config';
export declare const QUEUES: {
    readonly SCAN: "scan";
    readonly NOTIFY: "notify";
    readonly SERVICING: "servicing";
    readonly COMPLIANCE: "compliance";
    readonly PRIVACY: "privacy";
    readonly OUTBOX: "outbox";
    readonly REPORTING: "reporting";
    readonly TREASURY: "treasury";
    readonly MODELS: "models";
};
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
type Handler = (job: {
    name: string;
    data: any;
}) => Promise<unknown>;
/**
 * With REDIS_URL set: BullMQ queues, consumed by the workers (in-process or a separate worker service).
 * WITHOUT Redis: jobs run in THIS process (retried with backoff) and cron jobs are scheduled by a one-minute timer (UTC).
 * That keeps everything working on a single instance; use Redis once you scale out.
 */
export declare class QueueService implements OnModuleDestroy {
    private readonly redis;
    private readonly cfg;
    private readonly log;
    private readonly queues;
    private readonly handlers;
    private readonly crons;
    private timer?;
    constructor(redis: Redis, cfg: AppConfig);
    get inMemory(): boolean;
    /** In-memory mode only: the worker registers its handlers here instead of creating BullMQ workers. */
    registerHandler(name: QueueName, fn: Handler): void;
    queue(name: QueueName): Queue;
    private runInline;
    add(name: QueueName, job: string, data?: Record<string, unknown>, opts?: JobsOptions): Promise<any>;
    /** Idempotent repeatable (cron) job registration, called by the worker on boot. */
    repeat(name: QueueName, job: string, pattern: string, tz?: string): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
export {};
