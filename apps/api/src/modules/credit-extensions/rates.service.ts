import { Injectable, Logger } from '@nestjs/common';
import { addDays } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { LoansService } from '../loan-servicing/loans.service';
import { DomainError, dec, notFound, today, toDate } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

const ACTIVE = ['CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE'] as const;
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Variable-rate management.
 *  1. Staff (or a feed adapter) record published reference-rate observations (SONIA, SOFR, EURIBOR, …).
 *  2. The daily job finds variable-rate loans whose product references that rate, computes  reference + spread  (within floor/cap),
 *     and — if it differs from the loan's current rate — creates a RateReset effective after the contractual notice period and
 *     notifies the customer.
 *  3. On/after the effective date a person with `loan:modify_terms` applies it. Applying goes through LoansService.restructure
 *     (two-person approval, new schedule version, immutable modification record) — rates never change silently.
 */
@Injectable()
export class RatesService {
  private readonly log = new Logger('RateResets');
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService, private readonly loans: LoansService) {}

  async record(auth: AuthContext, meta: RequestMeta, d: { name: string; effectiveDate: string; ratePct: number; source?: string }) {
    this.policy.assert(auth, 'rates:manage');
    if (!(d.ratePct > -5 && d.ratePct < 100)) throw new DomainError('IMPLAUSIBLE_RATE', 'Rate looks implausible — check the value (percent, e.g. 4.25)', 422);
    const name = d.name.trim().toUpperCase();
    const existing = await this.prisma.referenceRateValue.findUnique({ where: { name_effectiveDate: { name, effectiveDate: toDate(d.effectiveDate) } } });
    if (existing) throw new DomainError('ALREADY_RECORDED', 'A value for this rate and date already exists; published observations are not overwritten', 409);
    const r = await this.prisma.referenceRateValue.create({ data: { name, effectiveDate: toDate(d.effectiveDate), ratePct: d.ratePct, source: d.source, enteredBy: auth.user.id } });
    await this.audit.record({ event: 'REFERENCE_RATE_RECORDED', ...this.audit.fromAuth(auth, meta), resource: 'reference_rate', resourceId: r.id, action: 'CREATE', details: { name, ratePct: d.ratePct } });
    return { id: r.id };
  }
  async list(auth: AuthContext, name?: string) {
    this.policy.assert(auth, 'rates:manage');
    return (await this.prisma.referenceRateValue.findMany({ where: name ? { name: name.toUpperCase() } : {}, orderBy: [{ effectiveDate: 'desc' }], take: 200 })).map((r) => ({ id: r.id, name: r.name, effectiveDate: r.effectiveDate.toISOString().slice(0, 10), ratePct: dec(r.ratePct), source: r.source }));
  }

  /** Daily job. Idempotent: at most one open reset per loan. */
  async planResets(asOf: string = today()): Promise<{ checked: number; created: number }> {
    const loans = await this.prisma.loan.findMany({ where: { rateType: 'VARIABLE', status: { in: [...ACTIVE] } }, include: { rateResets: { where: { appliedAt: null } } } });
    let created = 0;
    for (const loan of loans) {
      try {
        if (loan.rateResets.length) continue;
        const pv = await this.prisma.productVersion.findUnique({ where: { id: loan.productVersionId } });
        const c = (pv?.config ?? {}) as { referenceRate?: string; rateSpreadPct?: number; rateFloorPct?: number; rateCapPct?: number; rateChangeNoticeDays?: number };
        if (!c.referenceRate) continue;
        const ref = await this.prisma.referenceRateValue.findFirst({ where: { name: c.referenceRate.toUpperCase(), effectiveDate: { lte: toDate(asOf) } }, orderBy: { effectiveDate: 'desc' } });
        if (!ref) continue;
        let next = dec(ref.ratePct) + (c.rateSpreadPct ?? 0);
        if (c.rateFloorPct !== undefined) next = Math.max(next, c.rateFloorPct);
        if (c.rateCapPct !== undefined) next = Math.min(next, c.rateCapPct);
        next = round6(next);
        if (Math.abs(next - dec(loan.annualRatePct)) < 0.0001) continue;
        const eff = addDays(asOf, c.rateChangeNoticeDays ?? 30);
        await this.prisma.rateReset.create({ data: { loanId: loan.id, effectiveDate: toDate(eff), referenceRate: ref.ratePct, newRatePct: next, noticeSentAt: new Date() } });
        await this.prisma.customerProfile.findUnique({ where: { id: loan.customerId }, select: { userId: true } }).then((cp) => cp && this.notify.send({ event: 'RATE_CHANGE_NOTICE', userId: cp.userId, loanId: loan.id, vars: { reference: loan.loanNumber, effective: eff } }));
        created++;
      } catch (e) { this.log.error(`rate reset planning ${loan.id}: ${(e as Error).message}`); }
    }
    return { checked: loans.length, created };
  }

  async pending(auth: AuthContext) {
    this.policy.assert(auth, 'loan:read');
    const scope = auth.staff?.countries.includes('*') ? {} : { loan: { country: { in: auth.staff?.countries ?? [] } } };
    const rows = await this.prisma.rateReset.findMany({ where: { appliedAt: null, ...scope }, include: { loan: { select: { loanNumber: true, annualRatePct: true, country: true } } }, orderBy: { effectiveDate: 'asc' }, take: 200 });
    return rows.map((r) => ({ id: r.id, loanId: r.loanId, loanNumber: r.loan.loanNumber, currentRatePct: dec(r.loan.annualRatePct), newRatePct: dec(r.newRatePct), referenceRatePct: r.referenceRate === null ? null : dec(r.referenceRate), effectiveDate: r.effectiveDate.toISOString().slice(0, 10), due: r.effectiveDate <= new Date() }));
  }

  async apply(auth: AuthContext, meta: RequestMeta, id: string) {
    const r = await this.prisma.rateReset.findUnique({ where: { id }, include: { loan: true } });
    if (!r) throw notFound('Rate reset');
    if (r.appliedAt) return { ok: true };
    if (r.effectiveDate > new Date()) throw new DomainError('NOT_YET_EFFECTIVE', 'The notice period has not elapsed', 422);
    const res: any = await this.loans.restructure(auth, meta, r.loanId, { kind: 'RATE_RESET', newAnnualRatePct: dec(r.newRatePct), reason: `Reference-rate reset (${dec(r.referenceRate ?? 0)}% + spread)` });
    if (res?.pendingApproval) return res; // second person must approve, then call again
    await this.prisma.rateReset.update({ where: { id }, data: { appliedAt: new Date() } });
    await this.audit.record({ event: 'RATE_RESET_APPLIED', ...this.audit.fromAuth(auth, meta), resource: 'loan', resourceId: r.loanId, action: 'UPDATE', details: { newRatePct: dec(r.newRatePct) } });
    return { ok: true };
  }
}
