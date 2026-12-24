import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainError, dec, notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

/** Owners at or above this share must be identified and verified individually (common AML/UBO threshold; confirm per country with compliance). */
const UBO_THRESHOLD_PCT = 25;

/**
 * Business verification (KYB) and beneficial-ownership (UBO) review. The service computes an AUTOMATED CHECKLIST so reviewers see
 * exactly what is missing; the verdict itself is always a human decision by someone holding `business:verify`.
 */
@Injectable()
export class BusinessKybService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService) {}

  checklist(b: any) {
    const members: any[] = b.members ?? [];
    const owners = members.filter((m) => m.ownershipPct !== null && dec(m.ownershipPct) > 0);
    const material = owners.filter((m) => dec(m.ownershipPct) >= UBO_THRESHOLD_PCT);
    const declared = owners.reduce((t, m) => t + dec(m.ownershipPct), 0);
    const checks = [
      { key: 'REGISTRATION', ok: !!b.registrationNumber && !!b.legalName, detail: 'Legal name and registration number recorded' },
      { key: 'INCORPORATION', ok: !!b.incorporationDate, detail: 'Incorporation date recorded' },
      { key: 'DIRECTOR', ok: members.some((m) => m.role === 'DIRECTOR'), detail: 'At least one director identified' },
      { key: 'CONTROL_PERSON', ok: members.some((m) => m.isControlPerson), detail: 'A person with significant control is identified' },
      { key: 'OWNERSHIP_PLAUSIBLE', ok: declared <= 100.0001, detail: `Declared ownership totals ${declared.toFixed(2)}% (must not exceed 100%)` },
      { key: 'MATERIAL_OWNERS_LINKED', ok: material.every((m) => !!m.customerId), detail: `Every owner of ≥${UBO_THRESHOLD_PCT}% has an account linked for identity checks` },
      { key: 'MATERIAL_OWNERS_VERIFIED', ok: material.every((m) => m.verificationStatus === 'VERIFIED'), detail: `Every owner of ≥${UBO_THRESHOLD_PCT}% is identity-verified` },
      { key: 'CONTROL_VERIFIED', ok: members.filter((m) => m.isControlPerson).every((m) => m.verificationStatus === 'VERIFIED') && members.some((m) => m.isControlPerson), detail: 'Control persons are identity-verified' },
    ];
    return { checks, undeclaredOwnershipPct: Math.max(0, Math.round((100 - declared) * 100) / 100), canVerify: checks.every((c) => c.ok) };
  }

  async list(auth: AuthContext, q: { status?: string; country?: string }) {
    this.policy.assert(auth, 'business:read');
    const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
    const rows = await this.prisma.business.findMany({ where: { ...scope, ...(q.status ? { kybStatus: q.status as any } : {}), ...(q.country ? { country: q.country } : {}) }, include: { _count: { select: { members: true, applications: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
    return rows.map((b) => ({ id: b.id, legalName: b.legalName, registrationNumber: b.registrationNumber, country: b.country, kybStatus: b.kybStatus, members: b._count.members, applications: b._count.applications, createdAt: b.createdAt }));
  }

  async detail(auth: AuthContext, id: string) {
    const b = await this.prisma.business.findUnique({ where: { id }, include: { members: { include: { customer: { select: { legalFirstName: true, legalLastName: true } } } } } });
    if (!b) throw notFound('Business');
    this.policy.assert(auth, 'business:read', { country: b.country });
    return {
      id: b.id, legalName: b.legalName, tradingName: b.tradingName, registrationNumber: b.registrationNumber, country: b.country, region: b.region, legalForm: b.legalForm, incorporationDate: b.incorporationDate, industry: b.industry, kybStatus: b.kybStatus,
      members: b.members.map((m) => ({ id: m.id, role: m.role, ownershipPct: m.ownershipPct === null ? null : dec(m.ownershipPct), isControlPerson: m.isControlPerson, verificationStatus: m.verificationStatus, invitedEmail: m.invitedEmail, linked: !!m.customerId, name: m.customer ? `${m.customer.legalFirstName ?? ''} ${m.customer.legalLastName ?? ''}`.trim() : null, acceptedAt: m.acceptedAt })),
      review: this.checklist(b),
    };
  }

  async start(auth: AuthContext, meta: RequestMeta, id: string) {
    const b = await this.prisma.business.findUnique({ where: { id } });
    if (!b) throw notFound('Business');
    this.policy.assert(auth, 'business:verify', { country: b.country });
    if (b.kybStatus === 'VERIFIED') return { ok: true };
    await this.prisma.business.update({ where: { id }, data: { kybStatus: 'PENDING' } });
    await this.audit.record({ event: 'KYB_STARTED', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }

  async decideMember(auth: AuthContext, meta: RequestMeta, memberId: string, d: { decision: 'VERIFIED' | 'REJECTED'; reason: string }) {
    const m = await this.prisma.businessMember.findUnique({ where: { id: memberId }, include: { business: true } });
    if (!m) throw notFound('Member');
    this.policy.assert(auth, 'business:verify', { country: m.business.country });
    if (d.decision === 'VERIFIED' && !m.customerId) throw new DomainError('NOT_LINKED', 'The person must have an account linked before they can be verified', 422);
    await this.prisma.businessMember.update({ where: { id: memberId }, data: { verificationStatus: d.decision } });
    await this.audit.record({ event: 'KYB_MEMBER_DECISION', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: m.businessId, action: 'UPDATE', reason: d.reason, details: { memberId, decision: d.decision } });
    return { ok: true };
  }

  async decide(auth: AuthContext, meta: RequestMeta, id: string, d: { decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_MANUAL_REVIEW'; reason: string }) {
    const b = await this.prisma.business.findUnique({ where: { id }, include: { members: true } });
    if (!b) throw notFound('Business');
    this.policy.assert(auth, 'business:verify', { country: b.country });
    if (!d.reason || d.reason.trim().length < 5) throw new DomainError('REASON_REQUIRED', 'A reason is required', 422);
    if (d.decision === 'VERIFIED') {
      const r = this.checklist(b);
      if (!r.canVerify) throw new DomainError('CHECKLIST_INCOMPLETE', 'The KYB checklist is incomplete', 422, { failing: r.checks.filter((c) => !c.ok).map((c) => c.key) });
    }
    await this.prisma.business.update({ where: { id }, data: { kybStatus: d.decision } });
    await this.audit.record({ event: 'KYB_DECISION', ...this.audit.fromAuth(auth, meta), resource: 'business', resourceId: id, action: 'UPDATE', reason: d.reason, details: { decision: d.decision } });
    const creator = await this.prisma.customerProfile.findFirst({ where: { id: b.createdBy }, select: { userId: true } }) ?? await this.prisma.customerProfile.findFirst({ where: { userId: b.createdBy }, select: { userId: true } });
    if (creator) await this.notify.send({ event: 'KYB_UPDATE', userId: creator.userId });
    return { ok: true };
  }
}
