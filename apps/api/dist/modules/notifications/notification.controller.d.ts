import { NotificationService } from './notification.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext } from '../../common/types';
export declare class NotificationController {
    private readonly svc;
    private readonly prisma;
    constructor(svc: NotificationService, prisma: PrismaService);
    list(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        data: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        userId: string;
        createdAt: Date;
        event: string;
        body: string;
        title: string;
        readAt: Date | null;
    }[]>;
    readAll(a: AuthContext): Promise<{
        ok: boolean;
    }>;
    read(id: string, a: AuthContext): Promise<{
        ok: boolean;
    }>;
    prefs(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<{
        id: string;
        userId: string;
        category: string;
        channel: import(".prisma/client").$Enums.Channel;
        enabled: boolean;
    }[]>;
    setPref(b: {
        channel: 'EMAIL' | 'SMS' | 'PUSH';
        category: 'SERVICE' | 'MARKETING';
        enabled: boolean;
    }, a: AuthContext): Promise<{
        id: string;
        userId: string;
        category: string;
        channel: import(".prisma/client").$Enums.Channel;
        enabled: boolean;
    }>;
    push(b: {
        token: string;
        platform: string;
    }, a: AuthContext): Promise<{
        ok: boolean;
    }>;
}
