import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainError, notFound, pageParams } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

@Injectable()
export class ComplaintsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService) {}

  async submit(customerId: string, userId: string, d: { category: string; description: string; loanId?: string; applicationId?: string; vulnerable?: boolean }) {
    const c = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    const country = c.countryOfResidence ?? 'XX';
    const prof = (await this.prisma.complianceProfile.findMany({ where: { country, status: { in: ['ACTIVE', 'RESTRICTED'] } } })).find((x) => x.complaintProcess);
    const cp = (prof?.complaintProcess as { ackDays?: number; resolveDays?: number } | null) ?? {};
    const ackDays = cp.ackDays ?? 5, resolveDays = cp.resolveDays ?? 30; // fallback clocks when no approved complaint process is configured
    const r = await this.prisma.complaint.create({ data: { reference: referenceCode('CMPL'), customerId, country, category: d.category, description: d.description, loanId: d.loanId, applicationId: d.applicationId, vulnerable: !!d.vulnerable || c.vulnerable, ackDueAt: new Date(Date.now() + ackDays * 86_400_000), resolveDueAt: new Date(Date.now() + resolveDays * 86_400_000), events: { create: { actorType: 'CUSTOMER', actorId: userId, kind: 'RECEIVED' } } } });
    await this.notify.send({ event: 'COMPLAINT_UPDATE', userId, vars: { reference: r.reference } });
    await this.audit.record({ event: 'COMPLAINT_RECEIVED', actorType: 'CUSTOMER', actorId: userId, customerId, resource: 'complaint', resourceId: r.id, action: 'CREATE', details: { category: d.category } });
    return { id: r.id, reference: r.reference, acknowledgeBy: r.ackDueAt, resolveBy: r.resolveDueAt };
  }
  mine(customerId: string) { return this.prisma.complaint.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, reference: true, category: true, status: true, createdAt: true, resolution: true, resolveDueAt: true } }); }

  async queue(auth: AuthContext, q: any) {
    this.policy.assert(auth, 'complaint:read');
    const p = pageParams(q);
    const rows = await this.prisma.complaint.findMany({ where: { status: q.status ?? { in: ['RECEIVED', 'ACKNOWLEDGED', 'INVESTIGATING', 'ESCALATED'] } }, orderBy: { resolveDueAt: 'asc' }, take: p.take, skip: p.skip });
    return rows.map((r) => ({ ...r, redressMinor: r.redressMinor === null ? null : Number(r.redressMinor), ackOverdue: !r.acknowledgedAt && r.ackDueAt < new Date(), resolveOverdue: r.resolveDueAt < new Date() && !['RESOLVED', 'CLOSED'].includes(r.status) }));
  }
  async detail(auth: AuthContext, id: string) { this.policy.assert(auth, 'complaint:read'); const c = await this.prisma.complaint.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } }); if (!c) throw notFound('Complaint'); return { ...c, redressMinor: c.redressMinor === null ? null : Number(c.redressMinor) }; }
  async act(auth: AuthContext, meta: RequestMeta, id: string, d: { action: 'ACKNOWLEDGE' | 'ASSIGN' | 'NOTE' | 'RESOLVE' | 'ESCALATE' | 'REFER_REGULATOR'; note?: string; resolution?: string; redressMinor?: number; rootCause?: string }) {
    this.policy.assert(auth, 'complaint:manage');
    const c = await this.prisma.complaint.findUniqueOrThrow({ where: { id } });
    const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: c.customerId } });
    const data: any = {};
    if (d.action === 'ACKNOWLEDGE') { data.status = 'ACKNOWLEDGED'; data.acknowledgedAt = new Date(); data.investigatorId = c.investigatorId ?? auth.user.id; }
    if (d.action === 'ASSIGN') { data.investigatorId = auth.user.id; data.status = c.status === 'RECEIVED' ? 'INVESTIGATING' : c.status; }
    if (d.action === 'ESCALATE') data.status = 'ESCALATED';
    if (d.action === 'REFER_REGULATOR') data.regulatorReferred = true;
    if (d.action === 'RESOLVE') { if (!d.resolution || d.resolution.length < 10) throw new DomainError('RESOLUTION_REQUIRED', 'Record the resolution', 422); Object.assign(data, { status: 'RESOLVED', resolution: d.resolution, redressMinor: d.redressMinor !== undefined ? BigInt(d.redressMinor) : null, rootCause: d.rootCause, closedAt: new Date() }); }
    await this.prisma.$transaction([this.prisma.complaint.update({ where: { id }, data }), this.prisma.complaintEvent.create({ data: { complaintId: id, actorType: 'STAFF', actorId: auth.user.id, kind: d.action, detail: d.note ?? d.resolution } })]);
    if (['ACKNOWLEDGE', 'RESOLVE'].includes(d.action)) await this.notify.send({ event: 'COMPLAINT_UPDATE', userId: u.userId, vars: { reference: c.reference } });
    await this.audit.record({ event: 'COMPLAINT_ACTION', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'complaint', resourceId: id, action: d.action });
  }
  /** Root-cause analytics for management information. */
  async insights() {
    const byCat = await this.prisma.complaint.groupBy({ by: ['category', 'country'], _count: true });
    const root = await this.prisma.complaint.groupBy({ by: ['rootCause'], where: { rootCause: { not: null } }, _count: true });
    const overdue = await this.prisma.complaint.count({ where: { resolveDueAt: { lt: new Date() }, status: { notIn: ['RESOLVED', 'CLOSED'] } } });
    return { byCategory: byCat, rootCauses: root, overdue };
  }
}
