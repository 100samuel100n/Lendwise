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
  /** Who a thread belongs to — staff must always see which customer (and which application) they are talking to. */
  private async withCustomer<T extends { customerId: string; applicationId: string | null }>(threads: T[]) {
    const cids = [...new Set(threads.map((t) => t.customerId))]; const aids = [...new Set(threads.map((t) => t.applicationId).filter(Boolean) as string[])];
    const [custs, apps] = await Promise.all([
      this.prisma.customerProfile.findMany({ where: { id: { in: cids } }, select: { id: true, legalFirstName: true, legalLastName: true, countryOfResidence: true, identityStatus: true, user: { select: { email: true } } } }),
      aids.length ? this.prisma.application.findMany({ where: { id: { in: aids } }, select: { id: true, reference: true, status: true } }) : Promise.resolve([] as { id: string; reference: string; status: string }[]),
    ]);
    const cm = new Map(custs.map((c) => [c.id, { id: c.id, name: `${c.legalFirstName ?? ''} ${c.legalLastName ?? ''}`.trim() || 'Unnamed customer', email: c.user.email.replace(/^(.{2}).*(@.*)$/, '$1•••$2'), country: c.countryOfResidence, identityStatus: c.identityStatus }]));
    const am = new Map(apps.map((a) => [a.id, a]));
    return threads.map((t) => ({ ...t, customer: cm.get(t.customerId) ?? null, application: t.applicationId ? am.get(t.applicationId) ?? null : null }));
  }
  async inbox(auth: AuthContext, mine: boolean) {
    this.policy.assert(auth, 'support:read');
    const rows = await this.prisma.messageThread.findMany({ where: { status: 'OPEN', ...(mine ? { assignedToId: auth.user.id } : {}) }, orderBy: { updatedAt: 'asc' }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } }, take: 100 });
    return this.withCustomer(rows);
  }
  async staffThread(auth: AuthContext, id: string) {
    this.policy.assert(auth, 'support:read');
    const t = await this.prisma.messageThread.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!t) throw notFound('Conversation');
    await this.audit.record({ event: 'MESSAGE_THREAD_VIEWED', ...this.audit.fromAuth(auth), customerId: t.customerId, resource: 'message_thread', resourceId: id, action: 'VIEW' });
    const [full] = await this.withCustomer([t]);
    const waiver = t.applicationId ? await this.prisma.applicationAnswer.findUnique({ where: { applicationId_stepKey: { applicationId: t.applicationId, stepKey: 'IDENTITY_WAIVER' } } }) : null;
    return { ...full, identityWaiver: (waiver?.data as any) ?? null };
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