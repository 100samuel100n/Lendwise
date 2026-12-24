import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { ScreeningService } from './screening.service';
import { DomainError, notFound, num } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

@Injectable()
export class AmlService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly screening: ScreeningService) {}

  cases(q: { status?: string; type?: string; take: number; skip: number }) {
    return this.prisma.complianceCase.findMany({ where: { ...(q.status ? { status: q.status as any } : { status: { not: 'CLOSED' } }), ...(q.type ? { type: q.type as any } : {}) }, orderBy: [{ priority: 'asc' }, { openedAt: 'asc' }], take: q.take, skip: q.skip });
  }
  async caseDetail(auth: AuthContext, meta: RequestMeta, id: string) {
    const c = await this.prisma.complianceCase.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } });
    if (!c) throw notFound('Case');
    await this.audit.record({ event: 'COMPLIANCE_CASE_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'compliance_case', resourceId: id, action: 'VIEW' });
    const screening = c.applicationId ? await this.prisma.screeningResult.findMany({ where: { applicationId: c.applicationId }, orderBy: { createdAt: 'desc' } }) : [];
    return { ...c, screening };
  }
  async open(auth: AuthContext, meta: RequestMeta, d: { type: string; summary: string; customerId?: string; applicationId?: string; loanId?: string; priority?: number }) {
    this.policy.assert(auth, 'compliance:case_manage');
    const c = await this.prisma.complianceCase.create({ data: { reference: referenceCode('CMP'), type: d.type as any, summary: d.summary, customerId: d.customerId, applicationId: d.applicationId, loanId: d.loanId, priority: d.priority ?? 2, openedBy: auth.user.id, assignedToId: auth.user.id } });
    await this.audit.record({ event: 'COMPLIANCE_CASE_OPENED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: c.id, action: 'CREATE', details: { type: d.type } });
    return c;
  }
  async addEvent(auth: AuthContext, id: string, kind: string, detail: unknown) {
    this.policy.assert(auth, 'compliance:case_manage');
    return this.prisma.complianceCaseEvent.create({ data: { caseId: id, actorId: auth.user.id, kind, detail: detail as any } });
  }
  async escalate(auth: AuthContext, meta: RequestMeta, id: string, toUserId?: string) {
    this.policy.assert(auth, 'aml:escalate');
    await this.prisma.complianceCase.update({ where: { id }, data: { status: 'ESCALATED', escalatedToId: toUserId } });
    await this.addEvent(auth, id, 'ESCALATED', { toUserId });
    await this.audit.record({ event: 'COMPLIANCE_CASE_ESCALATED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: id, action: 'ESCALATE' });
  }
  async close(auth: AuthContext, meta: RequestMeta, id: string, outcome: string) {
    this.policy.assert(auth, 'aml:decide');
    if (outcome.length < 10) throw new DomainError('RATIONALE_REQUIRED', 'Record the outcome and rationale', 422);
    await this.prisma.complianceCase.update({ where: { id }, data: { status: 'CLOSED', outcome, closedAt: new Date() } });
    await this.addEvent(auth, id, 'CLOSED', { outcome });
    await this.audit.record({ event: 'COMPLIANCE_CASE_CLOSED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: id, action: 'DECIDE' });
  }

  /** Ongoing monitoring (daily): typologies relevant to lending. Thresholds are configuration (SystemSetting aml.thresholds), not code. */
  async monitor() {
    const t = ((await this.prisma.systemSetting.findUnique({ where: { key: 'aml.thresholds' } }))?.value ?? { earlyRepaymentDays: 30, unappliedPctOfPrincipal: 50 }) as { earlyRepaymentDays: number; unappliedPctOfPrincipal: number };
    let raised = 0;
    const early = await this.prisma.loan.findMany({ where: { status: 'CLOSED', closureReason: 'EARLY_SETTLEMENT', closedAt: { gt: new Date(Date.now() - 2 * 86_400_000) } } });
    for (const l of early) {
      if (l.commencementDate && l.closedAt && (l.closedAt.getTime() - l.commencementDate.getTime()) / 86_400_000 <= t.earlyRepaymentDays && !(await this.prisma.complianceCase.findFirst({ where: { loanId: l.id, type: 'AML' } }))) {
        await this.prisma.complianceCase.create({ data: { reference: referenceCode('CMP'), type: 'AML', loanId: l.id, customerId: l.customerId, summary: `Loan repaid in full within ${t.earlyRepaymentDays} days of disbursement — review source of funds`, priority: 2 } }); raised++;
      }
    }
    const susp = await this.prisma.paymentAllocation.groupBy({ by: ['loanId'], where: { bucket: 'UNAPPLIED', reversed: false }, _sum: { amountMinor: true } });
    for (const s of susp) {
      const l = await this.prisma.loan.findUnique({ where: { id: s.loanId } });
      if (l && num(s._sum.amountMinor) > (num(l.originalPrincipalMinor) * t.unappliedPctOfPrincipal) / 100 && !(await this.prisma.complianceCase.findFirst({ where: { loanId: l.id, type: 'AML', status: { not: 'CLOSED' } } }))) {
        await this.prisma.complianceCase.create({ data: { reference: referenceCode('CMP'), type: 'AML', loanId: l.id, customerId: l.customerId, summary: 'Large unapplied overpayment relative to loan size', priority: 2 } }); raised++;
      }
    }
    return { raised };
  }

  /** Periodic re-screening of active customers against refreshed lists. */
  async rescreenActive(batch = 500) {
    const loans = await this.prisma.loan.findMany({ where: { status: { notIn: ['CLOSED', 'RECOVERED', 'PENDING_ACTIVATION'] } }, select: { customerId: true }, distinct: ['customerId'], take: batch, orderBy: { updatedAt: 'asc' } });
    let alerts = 0;
    for (const { customerId } of loans) {
      const c = await this.prisma.customerProfile.findUnique({ where: { id: customerId } });
      if (!c) continue;
      const rs = await this.screening.screen({ subjectType: 'CUSTOMER', subjectId: customerId, name: `${c.legalFirstName} ${c.legalLastName}`, dateOfBirth: c.dateOfBirth?.toISOString().slice(0, 10), countries: [c.countryOfResidence ?? '', ...c.citizenships].filter(Boolean) });
      if (rs.some((r) => r.status === 'ALERT')) { alerts++; await this.prisma.complianceCase.create({ data: { reference: referenceCode('CMP'), type: 'SANCTIONS', customerId, summary: 'Rescreening alert on existing customer', priority: 1 } }); }
    }
    return { screened: loans.length, alerts };
  }
}
