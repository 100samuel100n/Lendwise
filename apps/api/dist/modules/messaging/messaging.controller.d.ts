import { MessagingService } from './messaging.service';
import type { AuthContext } from '../../common/types';
export declare class MessagingController {
    private readonly svc;
    constructor(svc: MessagingService);
    threads(a: AuthContext): import(".prisma/client").Prisma.PrismaPromise<({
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
    thread(id: string, a: AuthContext): Promise<{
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
    send(b: any, a: AuthContext): Promise<{
        id: string;
        createdAt: Date;
        body: string;
        readAt: Date | null;
        threadId: string;
        senderType: string;
        senderId: string | null;
        attachmentDocumentIds: string[];
    }>;
    inbox(a: AuthContext, mine?: string): import(".prisma/client").Prisma.PrismaPromise<({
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
    staffThread(id: string, a: AuthContext): Promise<{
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
    reply(id: string, b: {
        body: string;
    }, a: AuthContext): Promise<{
        id: string;
        createdAt: Date;
        body: string;
        readAt: Date | null;
        threadId: string;
        senderType: string;
        senderId: string | null;
        attachmentDocumentIds: string[];
    }>;
    close(id: string, a: AuthContext): import(".prisma/client").Prisma.Prisma__MessageThreadClient<{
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
