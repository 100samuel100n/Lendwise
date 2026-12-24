"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessagingService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const realtime_service_1 = require("../../infrastructure/realtime/realtime.service");
const http_1 = require("../../common/http");
/** Secure in-portal messaging. Email/SMS only ever say "you have a new secure message" — the content stays behind authentication. */
let MessagingService = class MessagingService {
    prisma;
    audit;
    policy;
    notify;
    rt;
    constructor(prisma, audit, policy, notify, rt) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
        this.rt = rt;
    }
    threads(customerId) { return this.prisma.messageThread.findMany({ where: { customerId }, orderBy: { updatedAt: 'desc' }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } } }); }
    async thread(customerId, id) {
        const t = await this.prisma.messageThread.findFirst({ where: { id, customerId }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
        if (!t)
            throw (0, http_1.notFound)('Conversation');
        await this.prisma.message.updateMany({ where: { threadId: id, senderType: 'STAFF', readAt: null }, data: { readAt: new Date() } });
        return t;
    }
    async customerSend(auth, d) {
        let threadId = d.threadId;
        if (threadId) {
            const t = await this.prisma.messageThread.findFirst({ where: { id: threadId, customerId: auth.customerId } });
            if (!t)
                throw (0, http_1.notFound)('Conversation');
        }
        else
            threadId = (await this.prisma.messageThread.create({ data: { customerId: auth.customerId, subject: d.subject ?? 'Message', applicationId: d.applicationId, loanId: d.loanId } })).id;
        if (d.attachmentDocumentIds?.length) {
            const n = await this.prisma.document.count({ where: { id: { in: d.attachmentDocumentIds }, ownerCustomerId: auth.customerId } });
            if (n !== d.attachmentDocumentIds.length)
                throw new http_1.DomainError('INVALID_ATTACHMENT', 'Attachment not found', 422);
        }
        const m = await this.prisma.message.create({ data: { threadId, senderType: 'CUSTOMER', senderId: auth.user.id, body: d.body, attachmentDocumentIds: d.attachmentDocumentIds ?? [] } });
        await this.prisma.messageThread.update({ where: { id: threadId }, data: { status: 'OPEN' } });
        await this.rt.toRole('CUSTOMER_SUPPORT', 'message_received', { threadId });
        return m;
    }
    inbox(auth, mine) {
        this.policy.assert(auth, 'support:read');
        return this.prisma.messageThread.findMany({ where: { status: 'OPEN', ...(mine ? { assignedToId: auth.user.id } : {}) }, orderBy: { updatedAt: 'asc' }, include: { messages: { orderBy: { createdAt: 'desc' }, take: 1 } }, take: 100 });
    }
    async staffThread(auth, id) {
        this.policy.assert(auth, 'support:read');
        const t = await this.prisma.messageThread.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
        if (!t)
            throw (0, http_1.notFound)('Conversation');
        await this.audit.record({ event: 'MESSAGE_THREAD_VIEWED', ...this.audit.fromAuth(auth), customerId: t.customerId, resource: 'message_thread', resourceId: id, action: 'VIEW' });
        return t;
    }
    async staffReply(auth, id, body) {
        this.policy.assert(auth, 'support:message');
        const t = await this.prisma.messageThread.findUniqueOrThrow({ where: { id } });
        const m = await this.prisma.message.create({ data: { threadId: id, senderType: 'STAFF', senderId: auth.user.id, body } });
        await this.prisma.messageThread.update({ where: { id }, data: { assignedToId: auth.user.id } });
        const c = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: t.customerId } });
        await this.notify.send({ event: 'SECURE_MESSAGE', userId: c.userId });
        await this.rt.toUser(c.userId, 'message_received', { threadId: id });
        return m;
    }
    close(auth, id) { this.policy.assert(auth, 'support:message'); return this.prisma.messageThread.update({ where: { id }, data: { status: 'CLOSED' } }); }
};
exports.MessagingService = MessagingService;
exports.MessagingService = MessagingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService, realtime_service_1.RealtimePublisher])
], MessagingService);
//# sourceMappingURL=messaging.service.js.map