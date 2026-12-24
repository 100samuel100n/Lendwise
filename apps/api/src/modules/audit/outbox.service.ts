import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { Tx } from '../../common/types';

/** Transactional outbox: domain events written in the SAME transaction as the state change, relayed by a worker. */
const ALLOWED_PAYLOAD_KEYS = new Set(['id', 'status', 'fromStatus', 'toStatus', 'country', 'region', 'currency', 'category', 'productCode', 'amountMinor', 'termPeriods', 'dpd', 'band', 'outcome', 'kind', 'at']);

@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}
  async add(topic: string, aggregateType: string, aggregateId: string, payload: Record<string, unknown>, tx?: Tx) {
    // allow-list: analytics/warehouse events must never carry personal or sensitive data
    const safe = Object.fromEntries(Object.entries(payload).filter(([k]) => ALLOWED_PAYLOAD_KEYS.has(k)).map(([k, v]) => [k, typeof v === 'bigint' ? v.toString() : v]));
    await (tx ?? this.prisma).outboxEvent.create({ data: { topic, aggregateType, aggregateId, payload: safe as any } });
  }
}
