import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
type Ch = 'EMAIL' | 'SMS' | 'IN_APP' | 'PUSH' | 'SECURE_MESSAGE';
export interface SendInput {
    event: string;
    userId: string;
    channels?: Ch[];
    vars?: Record<string, string | number>;
    loanId?: string;
    collectionsRelated?: boolean;
    /** For pre-verification messages (e.g. email verification) where the destination isn't yet on the user record */
    overrideTo?: {
        email?: string;
        phone?: string;
    };
}
export declare class NotificationService {
    private readonly prisma;
    private readonly rt;
    private readonly cfg;
    private readonly log;
    constructor(prisma: PrismaService, rt: RealtimePublisher, cfg: AppConfig);
    private render;
    /** Approved template from DB (country+language specific) overrides the built-in generic default. */
    private resolve;
    send(i: SendInput): Promise<void>;
    private allowed;
    private mask;
    private log_;
    /** POST with bounded retries on 429/5xx/network errors. Provider response bodies are never logged (they can echo recipients). */
    private post;
    private esc;
    /** Minimal, accessible, table-free HTML wrapper; the plain-text part is always sent too. */
    private html;
    /** Transactional email through Resend. */
    private email;
    /** Telnyx requires E.164 (+<country><number>). */
    private e164;
    /** SMS through Telnyx (https://developers.telnyx.com/api/messaging/send-message). */
    private sms;
    /** Message to an address that is not (yet) a user, e.g. a guarantor invitation. Only for events flagged `security` in DEFAULTS. */
    sendDirect(event: string, to: string, vars: Record<string, string | number>): Promise<void>;
    /** The catalogue of events and the variables each may use — drives the template editor and its content-safety checks. */
    events(): {
        event: string;
        security: boolean;
        hasSms: boolean;
        subject: string;
    }[];
    /** Render arbitrary template text with sample values for preview. */
    preview(text: string, vars?: Record<string, string | number>): string;
    list(userId: string, take?: number): import(".prisma/client").Prisma.PrismaPromise<{
        data: import("@prisma/client/runtime/library").JsonValue | null;
        id: string;
        userId: string;
        createdAt: Date;
        event: string;
        body: string;
        title: string;
        readAt: Date | null;
    }[]>;
    markRead(userId: string, id: string): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
    markAllRead(userId: string): import(".prisma/client").Prisma.PrismaPromise<import(".prisma/client").Prisma.BatchPayload>;
}
export {};
