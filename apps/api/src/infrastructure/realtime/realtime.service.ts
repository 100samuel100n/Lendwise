import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import { REDIS } from '../redis/redis.module';

export const RT_CHANNEL = 'rt:events';

/** Publishes real-time events via Redis so the worker process and any API replica can reach connected sockets. */
@Injectable()
export class RealtimePublisher {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}
  /** Payloads must be non-sensitive (ids, statuses, counts). */
  toUser(userId: string, event: string, payload: Record<string, unknown> = {}) {
    return this.redis.publish(RT_CHANNEL, JSON.stringify({ room: `user:${userId}`, event, payload })).catch(() => 0);
  }
  toRole(role: string, event: string, payload: Record<string, unknown> = {}) {
    return this.redis.publish(RT_CHANNEL, JSON.stringify({ room: `role:${role}`, event, payload })).catch(() => 0);
  }
}
