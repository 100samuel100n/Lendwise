import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import type { AuthContext } from '../../common/types';
/** Secure in-portal messaging. Email/SMS only ever say "you have a new secure message" — the content stays behind authentication. */
export declare class MessagingService {
    private readonly prisma;
    private readonly audit;
    private readonly policy;
    private readonly notify;
    private readonly rt;
    constructor(prisma: PrismaService, audit: AuditService, policy: PolicyService, notify: NotificationService, rt: RealtimePublisher);
    threads(customerId: string): import(".prisma/client").Prisma.PrismaPromise<({
        messages: {
            id: string;
            createdAt: Date;
            body: string;
            readAt: Date | null;
            threadId: string;
            senderType: string;
            senderId: string | null;
            attachmentDocumentIds: string[];
        }[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        subject: string;
        loanId: string | null;
        applicationId: string | null;
        assignedToId: string | null;
    })[]>;
    thread(customerId: string, id: string): Promise<{
        messages: {
            id: string;
            createdAt: Date;
            body: string;
            readAt: Date | null;
            threadId: string;
            senderType: string;
            senderId: string | null;
            attachmentDocumentIds: string[];
        }[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        subject: string;
        loanId: string | null;
        applicationId: string | null;
        assignedToId: string | null;
    }>;
    customerSend(auth: AuthContext, d: {
        body: string;
        threadId?: string;
        subject?: string;
        applicationId?: string;
        loanId?: string;
        attachmentDocumentIds?: string[];
    }): Promise<{
        id: string;
        createdAt: Date;
        body: string;
        readAt: Date | null;
        threadId: string;
        senderType: string;
        senderId: string | null;
        attachmentDocumentIds: string[];
    }>;
    inbox(auth: AuthContext, mine: boolean): import(".prisma/client").Prisma.PrismaPromise<({
        messages: {
            id: string;
            createdAt: Date;
            body: string;
            readAt: Date | null;
            threadId: string;
            senderType: string;
            senderId: string | null;
            attachmentDocumentIds: string[];
        }[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        subject: string;
        loanId: string | null;
        applicationId: string | null;
        assignedToId: string | null;
    })[]>;
    staffThread(auth: AuthContext, id: string): Promise<{
        messages: {
            id: string;
            createdAt: Date;
            body: string;
            readAt: Date | null;
            threadId: string;
            senderType: string;
            senderId: string | null;
            attachmentDocumentIds: string[];
        }[];
    } & {
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        subject: string;
        loanId: string | null;
        applicationId: string | null;
        assignedToId: string | null;
    }>;
    staffReply(auth: AuthContext, id: string, body: string): Promise<{
        id: string;
        createdAt: Date;
        body: string;
        readAt: Date | null;
        threadId: string;
        senderType: string;
        senderId: string | null;
        attachmentDocumentIds: string[];
    }>;
    close(auth: AuthContext, id: string): import(".prisma/client").Prisma.Prisma__MessageThreadClient<{
        status: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        customerId: string;
        subject: string;
        loanId: string | null;
        applicationId: string | null;
        assignedToId: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
