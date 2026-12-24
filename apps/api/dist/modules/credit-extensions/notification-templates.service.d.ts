import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import type { AuthContext, RequestMeta } from '../../common/types';
/** Maker-checker management of the e-mail/SMS/in-app wording that overrides the built-in generic defaults. */
export declare class NotificationTemplatesService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService);
    catalogue(auth: AuthContext): {
        event: string;
        security: boolean;
        hasSms: boolean;
        subject: string;
    }[];
    list(auth: AuthContext, q: {
        event?: string;
        status?: string;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        status: import(".prisma/client").$Enums.TemplateStatus;
        id: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        event: string;
        channel: import(".prisma/client").$Enums.Channel;
        language: string;
        version: number;
        subject: string | null;
        body: string;
        createdBy: string | null;
        approvedAt: Date | null;
    }[]>;
    /** Static checks on the template text: it parses, and uses only allowed placeholders (code/link only on security events). */
    validate(event: string, text: string, subject?: string | null): void;
    create(auth: AuthContext, meta: RequestMeta, d: {
        event: string;
        channel: 'EMAIL' | 'SMS' | 'IN_APP';
        country?: string | null;
        language: string;
        subject?: string;
        body: string;
    }): Promise<{
        status: import(".prisma/client").$Enums.TemplateStatus;
        id: string;
        createdAt: Date;
        country: string | null;
        approvedBy: string | null;
        event: string;
        channel: import(".prisma/client").$Enums.Channel;
        language: string;
        version: number;
        subject: string | null;
        body: string;
        createdBy: string | null;
        approvedAt: Date | null;
    }>;
    submit(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        ok: boolean;
    }>;
    approve(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        ok: boolean;
    }>;
    retire(auth: AuthContext, meta: RequestMeta, id: string): Promise<{
        ok: boolean;
    }>;
    preview(auth: AuthContext, d: {
        event: string;
        subject?: string;
        body: string;
    }): {
        subject: string | null;
        body: string;
    };
    private get;
}
