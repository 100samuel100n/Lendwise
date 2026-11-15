import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { DomainError, notFound } from '../../common/http';
import type { AuthContext } from '../../common/types';

/** Secure in-portal messaging. Email/SMS only ever say "you have a new secure message" — the content stays behind authentication. */
@Injectable()
export class MessagingService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService, private readonly rt: RealtimePublisher) {}

  threads(customerId: string) { return this.prisma.messageThread.findMany({ where: { customerId }, orderBy: { updatedAt: 'desc' }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } } }); }
  async thread(customerId: string, id: string) {
    const t = await this.prisma.messageThread.findFirst({ where: { id, customerId }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!t) throw notFound('Conversation');
    await this.prisma.message.updateMany({ where: { threadId: id, senderType: 'STAFF', readAt: null }, data: { readAt: new Date() } });
    return t;
  }
  async customerSend(auth: AuthContext, d: { body: string; threadId?: string; subject?: string; applicationId?: string; loanId?: string; attachmentDocumentIds?: string[] }) {
    let threadId = d.threadId;
    if (threadId) { const t = await this.prisma.messageThread.findFirst({ where: { id: threadId, customerId: auth.customerId } }); if (!t) throw notFound('Conversation'); }
    else threadId = (await this.prisma.messageThread.create({ data: { customerId: auth.customerId!, subject: d.subject ?? 'Message', applicationId: d.applicationId, loanId: d.loanId } })).id;
    if (d.attachmentDocumentIds?.length) { const n = await this.prisma.document.count({ where: { id: { in: d.attachmentDocumentIds }, ownerCustomerId: auth.customerId } }); if (n !== d.attachmentDocumentIds.length) throw new DomainError('INVALID_ATTACHMENT', 'Attachment not found', 422); }
    const m = await this.prisma.message.create({ data: { threadId, senderType: 'CUSTOMER', senderId: auth.user.id, body: d.body, attachmentDocumentIds: d.attachmentDocumentIds ?? [] } });
    await this.prisma.messageThread.update({ where: { id: threadId }, data: { status: 'OPEN' } });
    await this.rt.toRole('CUSTOMER_SUPPORT', 'message_received', { threadId });
    return m;
  }
  inbox(auth: AuthContext, mine: boolean) {
    this.policy.assert(auth, 'support:read');
    return this.prisma.messageThread.findMany({ where: { status: 'OPEN', ...(mine ? { assignedToId: auth.user.id } : {}) }, orderBy: { updatedAt: 'asc' }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } }, take: 100 });
  }
  async staffThread(auth: AuthContext, id: string) {
    this.policy.assert(auth, 'support:read');
    const t = await this.prisma.messageThread.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!t) throw notFound('Conversation');
    await this.audit.record({ event: 'MESSAGE_THREAD_VIEWED', ...this.audit.fromAuth(auth), customerId: t.customerId, resource: 'message_thread', resourceId: id, action: 'VIEW' });
    return t;
  }
  async staffReply(auth: AuthContext, id: string, body: string) {
    this.policy.assert(auth, 'support:message');
    const t = await this.prisma.messageThread.findUniqueOrThrow({ where: { id } });
    const m = await this.prisma.message.create({ data: { threadId: id, senderType: 'STAFF', senderId: auth.user.id, body } });
    await this.prisma.messageThread.update({ where: { id }, data: { assignedToId: auth.user.id } });
    const c = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: t.customerId } });
    await this.notify.send({ event: 'SECURE_MESSAGE', userId: c.userId });
    await this.rt.toUser(c.userId, 'message_received', { threadId: id });
    return m;
  }
  close(auth: AuthContext, id: string) { this.policy.assert(auth, 'support:message'); return this.prisma.messageThread.update({ where: { id }, data: { status: 'CLOSED' } }); }
}
