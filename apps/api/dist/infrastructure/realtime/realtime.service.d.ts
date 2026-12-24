import Redis from 'ioredis';
export declare const RT_CHANNEL = "rt:events";
/** Publishes real-time events via Redis so the worker process and any API replica can reach connected sockets. */
export declare class RealtimePublisher {
    private readonly redis;
    constructor(redis: Redis);
    /** Payloads must be non-sensitive (ids, statuses, counts). */
    toUser(userId: string, event: string, payload?: Record<string, unknown>): Promise<number>;
    toRole(role: string, event: string, payload?: Record<string, unknown>): Promise<number>;
}
