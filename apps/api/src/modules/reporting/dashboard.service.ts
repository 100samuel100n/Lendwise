import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { PolicyService } from '../authorization/policy.service';
import type { AuthContext } from '../../common/types';

const DAY = 86_400_000;

/**
 * Operational snapshot for the admin dashboard (customers, pipeline, verification, risk, servicing, support, security, activity).
 * Every metric runs on its own and is isolated: if one query fails it is reported as null (and logged) instead of breaking the whole
 * dashboard. Staff only see what their permissions allow; sections they may not read are returned as null.
 */
@Injectable()
export class DashboardService {
  private readonly log = new Logger('Dashboard');
  constructor(private readonly prisma: PrismaService, private readonly policy: PolicyService) {}

  private async safe<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
    try { return await fn(); } catch (e) { this.log.warn(`metric ${name} failed: ${(e as Error).message.split('\n').pop()}`); return null; }
  }
  private can(a: AuthContext, p: string) { return a.permissions.has(p as any); }

  async snapshot(auth: AuthContext) {
    const p = this.prisma; const now = new Date(); const d1 = new Date(now.getTime() - DAY); const d7 = new Date(now.getTime() - 7 * DAY); const d30 = new Date(now.getTime() - 30 * DAY);
    const s = this.safe.bind(this);
    const out: Record<string, any> = { generatedAt: now.toISOString() };

    if (this.can(auth, 'customer:read')) {
      const [total, today, week, month, verified, pending, vulnerable, suspended, byCountry, noMfa] = await Promise.all([
        s('customers.total', () => p.customerProfile.count()), s('customers.today', () => p.customerProfile.count({ where: { createdAt: { gt: d1 } } })), s('customers.week', () => p.customerProfile.count({ where: { createdAt: { gt: d7 } } })), s('customers.month', () => p.customerProfile.count({ where: { createdAt: { gt: d30 } } })),
        s('customers.verified', () => p.customerProfile.count({ where: { identityStatus: 'VERIFIED' } })), s('customers.idPending', () => p.customerProfile.count({ where: { identityStatus: { in: ['PENDING', 'REQUIRES_MANUAL_REVIEW'] as any } } })),
        s('customers.vulnerable', () => p.customerProfile.count({ where: { vulnerable: true } })), s('customers.suspended', () => p.user.count({ where: { type: 'CUSTOMER', status: { in: ['DISABLED', 'LOCKED'] } } })),
        s('customers.byCountry', () => p.customerProfile.groupBy({ by: ['countryOfResidence'], _count: { _all: true }, orderBy: { _count: { countryOfResidence: 'desc' } }, take: 8 })),
        s('customers.noMfa', () => p.user.count({ where: { type: 'CUSTOMER', status: 'ACTIVE', mfaEnrolledAt: null } })),
      ]);
      out.customers = { total, newToday: today, newThisWeek: week, newThisMonth: month, identityVerified: verified, identityPending: pending, vulnerable, suspendedOrLocked: suspended, withoutMfa: noMfa, byCountry: (byCountry ?? []).map((r: any) => ({ country: r.countryOfResidence ?? 'unknown', count: r._count._all })) };
    }

    if (this.can(auth, 'application:read')) {
      const [byStatus, submittedWeek, drafts, staleDrafts, unassigned, amounts, byProduct, decisionsWeek] = await Promise.all([
        s('apps.byStatus', () => p.application.groupBy({ by: ['status'], _count: { _all: true } })),
        s('apps.submittedWeek', () => p.application.count({ where: { submittedAt: { gt: d7 } } })),
        s('apps.drafts', () => p.application.count({ where: { status: 'DRAFT' } })),
        s('apps.staleDrafts', () => p.application.count({ where: { status: 'DRAFT', updatedAt: { lt: d7 } } })),
        s('apps.unassigned', () => p.application.count({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'REFERRED', 'AWAITING_VERIFICATION'] }, assignedToId: null } })),
        s('apps.amounts', () => p.application.groupBy({ by: ['currency'], where: { status: { notIn: ['DRAFT', 'WITHDRAWN', 'EXPIRED', 'DECLINED'] } }, _sum: { amountMinor: true }, _count: { _all: true } })),
        s('apps.byProduct', () => p.application.groupBy({ by: ['productId'], where: { createdAt: { gt: d30 } }, _count: { _all: true }, orderBy: { _count: { productId: 'desc' } }, take: 6 })),
        s('apps.decisionsWeek', () => p.application.groupBy({ by: ['status'], where: { decidedAt: { gt: d7 } }, _count: { _all: true } })),
      ]);
      const products = byProduct?.length ? await s('apps.productNames', () => p.loanProduct.findMany({ where: { id: { in: byProduct.map((x: any) => x.productId) } }, select: { id: true, name: true } })) : [];
      const pn = new Map((products ?? []).map((x: any) => [x.id, x.name]));
      const st = Object.fromEntries((byStatus ?? []).map((r: any) => [r.status, r._count._all]));
      const approved = (decisionsWeek ?? []).filter((r: any) => ['APPROVED', 'OFFER_ISSUED', 'OFFER_ACCEPTED', 'DISBURSED', 'CONDITIONALLY_APPROVED'].includes(r.status)).reduce((n: number, r: any) => n + r._count._all, 0);
      const declined = (decisionsWeek ?? []).filter((r: any) => r.status === 'DECLINED').reduce((n: number, r: any) => n + r._count._all, 0);
      out.applications = { byStatus: st, funnel: (byStatus ?? []).map((r: any) => ({ status: r.status, count: r._count._all })), submittedThisWeek: submittedWeek, drafts, staleDrafts, unassigned,
        inPipeline: (amounts ?? []).map((r: any) => ({ currency: r.currency, count: r._count._all, amountMinor: Number(r._sum.amountMinor ?? 0) })),
        topProducts: (byProduct ?? []).map((r: any) => ({ product: pn.get(r.productId) ?? 'Unknown', count: r._count._all })), approvedThisWeek: approved, declinedThisWeek: declined, approvalRatePct: approved + declined ? Math.round((approved / (approved + declined)) * 100) : null };
    }

    if (this.can(auth, 'loan:read')) {
      const [byStatus, dpd, disbursedWeek] = await Promise.all([
        s('loans.byStatus', () => p.loan.groupBy({ by: ['status'], _count: { _all: true } })),
        s('loans.pastDue', () => p.loan.count({ where: { status: { in: ['PAST_DUE', 'DELINQUENT'] } } })),
        s('loans.newWeek', () => p.loan.count({ where: { createdAt: { gt: d7 } } })),
      ]);
      out.loans = { byStatus: Object.fromEntries((byStatus ?? []).map((r: any) => [r.status, r._count._all])), pastDueOrDelinquent: dpd, newThisWeek: disbursedWeek };
    }

    out.queues = {
      verification: this.can(auth, 'verification:read') ? await s('q.verification', () => p.verificationCase.count({ where: { status: 'REQUIRES_MANUAL_REVIEW' } })) : null,
      documentsAwaitingReview: this.can(auth, 'document:review') ? await s('q.docs', () => p.document.count({ where: { status: 'UPLOADED', deletedAt: null, classification: { not: 'HIGHEST' } } })) : null,
      approvals: await s('q.approvals', () => p.twoPersonRequest.count({ where: { status: 'PENDING' } })),
      fraud: this.can(auth, 'fraud:read') ? await s('q.fraud', () => p.fraudAlert.count({ where: { status: 'OPEN' } as any })) : null,
      compliance: this.can(auth, 'compliance:read') ? await s('q.compliance', () => p.complianceCase.count({ where: { status: 'OPEN' } as any })) : null,
      complaints: this.can(auth, 'complaint:read') ? await s('q.complaints', () => p.complaint.count({ where: { status: { in: ['OPEN', 'RECEIVED', 'INVESTIGATING'] } } as any })) : null,
      dsr: this.can(auth, 'privacy:read') ? await s('q.dsr', () => p.dataSubjectRequest.count({ where: { status: { notIn: ['COMPLETED', 'REJECTED'] } } as any })) : null,
      collections: this.can(auth, 'collections:read') ? await s('q.collections', () => p.collectionCase.count({ where: { closedAt: null } })) : null,
      collateralToVerify: this.can(auth, 'collateral:read') ? await s('q.collateral', () => p.collateralAsset.count({ where: { status: 'PENDING' } })) : null,
      support: this.can(auth, 'support:read') ? await s('q.support', () => p.messageThread.count({ where: { status: 'OPEN' } as any })) : null,
    };

    if (this.can(auth, 'iam:read')) {
      const [staffActive, sessions, failed, bg, noMfa] = await Promise.all([
        s('sec.staff', () => p.staffProfile.count({ where: { status: 'ACTIVE' } })),
        s('sec.sessions', () => p.session.count({ where: { audience: 'STAFF', revokedAt: null, expiresAt: { gt: now } } })),
        s('sec.failed', () => p.loginEvent.count({ where: { result: { in: ['BAD_PASSWORD', 'MFA_FAILED', 'LOCKED', 'BLOCKED'] }, createdAt: { gt: d1 } } })),
        s('sec.breakGlass', () => p.breakGlassSession.count({ where: { endedAt: null } })),
        s('sec.noMfa', () => p.staffProfile.count({ where: { status: 'ACTIVE', user: { mfaEnrolledAt: null } } })),
      ]);
      out.security = { activeStaff: staffActive, activeStaffSessions: sessions, failedSignIns24h: failed, openBreakGlass: bg, staffWithoutMfa: noMfa };
    }

    if (this.can(auth, 'audit:read')) {
      const [recent, byEvent] = await Promise.all([
        s('audit.recent', () => p.auditEvent.findMany({ orderBy: { ts: 'desc' }, take: 12, select: { id: true, ts: true, event: true, actorType: true, actorRole: true, resource: true, result: true, ip: true } })),
        s('audit.byEvent', () => p.auditEvent.groupBy({ by: ['event'], where: { ts: { gt: d1 } }, _count: { _all: true }, orderBy: { _count: { event: 'desc' } }, take: 8 })),
      ]);
      out.activity = { recent: recent ?? [], topEvents24h: (byEvent ?? []).map((r: any) => ({ event: r.event, count: r._count._all })) };
    }

    out.documents = this.can(auth, 'document:read') ? { total: await s('docs.total', () => p.document.count({ where: { deletedAt: null } })), uploadedThisWeek: await s('docs.week', () => p.document.count({ where: { createdAt: { gt: d7 }, deletedAt: null } })) } : null;
    return out;
  }
}