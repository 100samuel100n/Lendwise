import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import { DomainError, notFound, num, toDate } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

const LIVE_LOAN = ['PENDING_ACTIVATION', 'CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW'] as const;

/**
 * Facilities (revolving / committed credit lines). AVAILABILITY IS ALWAYS COMPUTED, never stored:
 *   available = limit − Σ outstanding principal of live loans drawn on the facility − Σ approved-but-unfunded drawdowns
 * so a repayment on a revolving facility restores headroom automatically and concurrent drawdowns cannot over-commit it.
 */
@Injectable()
export class FacilitiesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService) {}

  async availability(facilityId: string) {
    const f = await this.prisma.facility.findUnique({ where: { id: facilityId } });
    if (!f) throw notFound('Facility');
    const loans = await this.prisma.loan.aggregate({ where: { facilityId, status: { in: [...LIVE_LOAN] } }, _sum: { outstandingPrincipalMinor: true } });
    const reserved = await this.prisma.facilityDrawdown.aggregate({ where: { facilityId, status: 'APPROVED' }, _sum: { amountMinor: true } });
    const requested = await this.prisma.facilityDrawdown.aggregate({ where: { facilityId, status: 'REQUESTED' }, _sum: { amountMinor: true } });
    const drawn = num(loans._sum.outstandingPrincipalMinor);
    const limit = num(f.limitMinor);
    const expired = !!f.expiryDate && f.expiryDate < new Date();
    const available = f.status === 'ACTIVE' && !expired ? Math.max(0, limit - drawn - num(reserved._sum.amountMinor)) : 0;
    return { limitMinor: limit, drawnMinor: drawn, reservedMinor: num(reserved._sum.amountMinor), pendingRequestsMinor: num(requested._sum.amountMinor), availableMinor: available, expired };
  }

  private async view(f: any) {
    const a = await this.availability(f.id);
    return { id: f.id, reference: f.reference, customerId: f.customerId, businessId: f.businessId, productId: f.productId, currency: f.currency, status: f.expiryDate && f.expiryDate < new Date() && f.status === 'ACTIVE' ? 'EXPIRED' : f.status, revolving: f.revolving, expiryDate: f.expiryDate?.toISOString().slice(0, 10) ?? null, ...a };
  }

  // ---------------------------------------------------------------- customer
  async mine(customerId: string) {
    const rows = await this.prisma.facility.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' } });
    return Promise.all(rows.map((f) => this.view(f)));
  }
  async myDrawdowns(customerId: string, facilityId: string) {
    const f = await this.prisma.facility.findFirst({ where: { id: facilityId, customerId } });
    if (!f) throw notFound('Facility');
    return (await this.prisma.facilityDrawdown.findMany({ where: { facilityId }, orderBy: { createdAt: 'desc' }, take: 50 })).map((d) => ({ id: d.id, amountMinor: num(d.amountMinor), termPeriods: d.termPeriods, status: d.status, purpose: d.purpose, decisionNote: d.decisionNote, createdAt: d.createdAt }));
  }
  async requestDrawdown(customerId: string, facilityId: string, d: { amountMinor: number; termPeriods: number; purpose?: string }) {
    const f = await this.prisma.facility.findFirst({ where: { id: facilityId, customerId } });
    if (!f) throw notFound('Facility');
    if (!Number.isInteger(d.amountMinor) || d.amountMinor <= 0) throw new DomainError('INVALID_AMOUNT', 'Enter a valid amount', 422);
    // serialise concurrent requests on this facility
    return this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `facility:${facilityId}`);
      const a = await this.availability(facilityId);
      if (f.status !== 'ACTIVE') throw new DomainError('FACILITY_NOT_ACTIVE', 'This facility is not available for drawdown', 422);
      if (a.expired) throw new DomainError('FACILITY_EXPIRED', 'This facility has expired', 422);
      if (d.amountMinor > a.availableMinor - a.pendingRequestsMinor) throw new DomainError('EXCEEDS_AVAILABLE', 'The amount is more than your available credit', 422, { availableMinor: Math.max(0, a.availableMinor - a.pendingRequestsMinor) });
      const row = await tx.facilityDrawdown.create({ data: { facilityId, customerId, amountMinor: BigInt(d.amountMinor), termPeriods: d.termPeriods, purpose: d.purpose?.slice(0, 200) } });
      await this.audit.record({ event: 'DRAWDOWN_REQUESTED', actorType: 'CUSTOMER', customerId, resource: 'facility', resourceId: facilityId, action: 'CREATE', details: { amountMinor: d.amountMinor } }, tx);
      return { id: row.id, status: row.status };
    });
  }
  async cancelDrawdown(customerId: string, id: string) {
    const r = await this.prisma.facilityDrawdown.updateMany({ where: { id, customerId, status: 'REQUESTED' }, data: { status: 'CANCELLED' } });
    if (!r.count) throw new DomainError('NOT_CANCELLABLE', 'Only a pending request can be cancelled', 422);
    return { ok: true };
  }

  // ---------------------------------------------------------------- staff
  async list(auth: AuthContext, q: { status?: string; customerId?: string }) {
    this.policy.assert(auth, 'facility:read');
    const rows = await this.prisma.facility.findMany({ where: { ...(q.status ? { status: q.status } : {}), ...(q.customerId ? { customerId: q.customerId } : {}) }, orderBy: { createdAt: 'desc' }, take: 100 });
    return Promise.all(rows.map((f) => this.view(f)));
  }
  async detail(auth: AuthContext, id: string) {
    this.policy.assert(auth, 'facility:read');
    const f = await this.prisma.facility.findUnique({ where: { id }, include: { loans: { select: { id: true, loanNumber: true, status: true, outstandingPrincipalMinor: true } }, drawdowns: { orderBy: { createdAt: 'desc' }, take: 50 } } });
    if (!f) throw notFound('Facility');
    return { ...(await this.view(f)), loans: f.loans.map((l) => ({ ...l, outstandingPrincipalMinor: num(l.outstandingPrincipalMinor) })), drawdowns: f.drawdowns.map((d) => ({ id: d.id, amountMinor: num(d.amountMinor), termPeriods: d.termPeriods, status: d.status, purpose: d.purpose, createdAt: d.createdAt })) };
  }
  async create(auth: AuthContext, meta: RequestMeta, d: { customerId: string; businessId?: string; productId: string; currency: string; limitMinor: number; expiryDate?: string; revolving?: boolean }) {
    this.policy.assert(auth, 'facility:manage');
    if (!Number.isInteger(d.limitMinor) || d.limitMinor <= 0) throw new DomainError('INVALID_LIMIT', 'Limit must be a positive amount in minor units', 422);
    const product = await this.prisma.loanProduct.findUnique({ where: { id: d.productId } });
    if (!product || product.status !== 'ACTIVE') throw new DomainError('PRODUCT_INACTIVE', 'The product must be ACTIVE', 422);
    const f = await this.prisma.facility.create({ data: { reference: referenceCode('FAC'), customerId: d.customerId, businessId: d.businessId, productId: d.productId, currency: d.currency, limitMinor: BigInt(d.limitMinor), expiryDate: d.expiryDate ? toDate(d.expiryDate) : null, revolving: d.revolving ?? true } });
    await this.audit.record({ event: 'FACILITY_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: f.id, action: 'CREATE', details: { limitMinor: d.limitMinor } });
    return this.view(f);
  }
  async setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'ACTIVE' | 'FROZEN' | 'CLOSED', reason: string) {
    this.policy.assert(auth, 'facility:manage');
    const f = await this.prisma.facility.findUnique({ where: { id } });
    if (!f) throw notFound('Facility');
    if (status === 'CLOSED' && (await this.availability(id)).drawnMinor > 0) throw new DomainError('BALANCE_OUTSTANDING', 'Repay all drawn loans before closing the facility', 422);
    await this.prisma.facility.update({ where: { id }, data: { status } });
    await this.audit.record({ event: 'FACILITY_STATUS', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: id, action: 'UPDATE', reason, details: { status } });
    return { ok: true };
  }
  async decideDrawdown(auth: AuthContext, meta: RequestMeta, id: string, d: { approve: boolean; note?: string }) {
    this.policy.assert(auth, 'facility:manage');
    const dd = await this.prisma.facilityDrawdown.findUnique({ where: { id }, include: { facility: true } });
    if (!dd) throw notFound('Drawdown');
    if (dd.status !== 'REQUESTED') throw new DomainError('ALREADY_DECIDED', 'This request has already been decided', 409);
    await this.prisma.$transaction(async (tx) => {
      await this.prisma.lockTx(tx, `facility:${dd.facilityId}`);
      if (d.approve) {
        const a = await this.availability(dd.facilityId);
        if (num(dd.amountMinor) > a.availableMinor) throw new DomainError('EXCEEDS_AVAILABLE', 'The facility no longer has this much available', 422);
      }
      await tx.facilityDrawdown.update({ where: { id }, data: { status: d.approve ? 'APPROVED' : 'REJECTED', decidedBy: auth.user.id, decidedAt: new Date(), decisionNote: d.note } });
      await this.audit.record({ event: d.approve ? 'DRAWDOWN_APPROVED' : 'DRAWDOWN_REJECTED', ...this.audit.fromAuth(auth, meta), customerId: dd.customerId, resource: 'facility', resourceId: dd.facilityId, action: 'UPDATE', details: { drawdownId: id } }, tx);
    });
    const cp = await this.prisma.customerProfile.findUnique({ where: { id: dd.customerId }, select: { userId: true } });
    if (cp) await this.notify.send({ event: 'DRAWDOWN_UPDATE', userId: cp.userId });
    return { ok: true };
  }
  /** Link the loan originated for an approved drawdown; from then on its balance (not the reservation) counts against the limit. */
  async fundDrawdown(auth: AuthContext, meta: RequestMeta, id: string, loanId: string) {
    this.policy.assert(auth, 'facility:manage');
    const dd = await this.prisma.facilityDrawdown.findUnique({ where: { id } });
    if (!dd) throw notFound('Drawdown');
    if (dd.status !== 'APPROVED') throw new DomainError('NOT_APPROVED', 'Only an approved drawdown can be funded', 422);
    const loan = await this.prisma.loan.findUnique({ where: { id: loanId } });
    if (!loan || loan.customerId !== dd.customerId) throw new DomainError('LOAN_MISMATCH', 'The loan does not belong to this customer', 422);
    if (loan.facilityId && loan.facilityId !== dd.facilityId) throw new DomainError('LOAN_MISMATCH', 'The loan is already linked to another facility', 422);
    if (num(loan.originalPrincipalMinor) > num(dd.amountMinor)) throw new DomainError('EXCEEDS_DRAWDOWN', 'The loan is larger than the approved drawdown', 422);
    await this.prisma.$transaction([
      this.prisma.loan.update({ where: { id: loanId }, data: { facilityId: dd.facilityId } }),
      this.prisma.facilityDrawdown.update({ where: { id }, data: { status: 'FUNDED' } }),
    ]);
    const a = await this.availability(dd.facilityId);
    await this.prisma.facility.update({ where: { id: dd.facilityId }, data: { drawnMinor: BigInt(a.drawnMinor) } }); // denormalised for reporting only
    await this.audit.record({ event: 'DRAWDOWN_FUNDED', ...this.audit.fromAuth(auth, meta), resource: 'facility', resourceId: dd.facilityId, action: 'UPDATE', details: { drawdownId: id, loanId } });
    return { ok: true };
  }
}
