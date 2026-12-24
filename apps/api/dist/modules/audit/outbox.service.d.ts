import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { Tx } from '../../common/types';
export declare class OutboxService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    add(topic: string, aggregateType: string, aggregateId: string, payload: Record<string, unknown>, tx?: Tx): Promise<void>;
}
