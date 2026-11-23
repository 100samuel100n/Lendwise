import { checkCollateralDeclaration } from '@lending/shared';
import { Injectable } from '@nestjs/common';
import { COLLATERAL_TYPES } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { DocumentService } from '../documents/document.service';
import { DomainError, dec, notFound, num, toDate } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

const INSURED = new Set(['RESIDENTIAL_PROPERTY', 'COMMERCIAL_PROPERTY', 'VEHICLE', 'EQUIPMENT', 'MACHINERY']);
const VALUATION_METHODS = ['FULL_APPRAISAL', 'DESKTOP', 'AVM', 'INDEX', 'MARKET_QUOTE'];

/**
 * Collateral registry: assets, point-in-time valuations (append-only history) and liens with a computed loan-to-value at the time
 * the lien is attached. The daily LTV monitor (ServicingJobs.ltvMonitor) reads the same tables, so what staff register here is
 * what drives monitoring and the origination readiness gate.
 */
@Injectable()
export class CollateralService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly docs: DocumentService) {}

  private view(a: any) {
    const v = a.valuations?.[0];
    return {
      id: a.id, type: a.type, description: a.description, country: a.country, status: a.status, declaredValue: Number((a.details as any)?.estimatedValue) > 0 ? Number((a.details as any).estimatedValue) : null, registryRef: a.registryRef, insuranceExpiry: a.insuranceExpiry?.toISOString().slice(0, 10) ?? null, createdAt: a.createdAt,
      latestValuation: v ? { valueMinor: num(v.valueMinor), currency: v.currency, method: v.method, valuer: v.valuer, valuationDate: v.valuationDate.toISOString().slice(0, 10), nextDue: v.nextDue?.toISOString().slice(0, 10) ?? null } : null,
      liens: (a.liens ?? []).map((l: any) => ({ id: l.id, loanId: l.loanId, applicationId: l.applicationId, rank: l.rank, maxAdvanceMinor: l.maxAdvanceMinor === null ? null : num(l.maxAdvanceMinor), ltvAtOriginationPct: l.ltvAtOriginationPct === null ? null : dec(l.ltvAtOriginationPct), registeredAt: l.registeredAt, registryRef: l.registryRef, releasedAt: l.releasedAt })),
    };
  }
  private include = { valuations: { orderBy: { valuationDate: 'desc' as const }, take: 1 }, liens: true };

  // ------------------------------------------------------------------ customer
  /** The customer's assets, each with the applications it is currently put forward for (so "Your assets" and an application's Security step stay linked). */
  async mine(customerId: string) {
    const rows = await this.prisma.collateralAsset.findMany({ where: { ownerCustomerId: customerId }, include: this.include, orderBy: { createdAt: 'desc' } });
    const answers = await this.prisma.applicationAnswer.findMany({ where: { stepKey: 'COLLATERAL', application: { customerId } }, select: { data: true, application: { select: { id: true, reference: true, status: true } } } });
    const usedIn = new Map<string, { id: string; reference: string; status: string }[]>();
    for (const a of answers) for (const id of (((a.data as any)?.assetIds ?? []) as string[])) usedIn.set(id, [...(usedIn.get(id) ?? []), a.application]);
    return rows.map((a) => ({ ...this.view(a), usedIn: usedIn.get(a.id) ?? [] }));
  }

  /**
   * A customer deletes an asset they declared. Allowed only while it is still PENDING (not verified/active), has no lien, and is not part of a
   * submitted application. Draft applications that listed it are updated (their Security step becomes incomplete again). Photos and documents
   * uploaded for it are permanently deleted from storage too.
   */
  async removeMine(customerId: string, assetId: string) {
    const asset = await this.prisma.collateralAsset.findFirst({ where: { id: assetId, ownerCustomerId: customerId }, include: { liens: true } });
    if (!asset) throw notFound('Asset');
    if (asset.status !== 'PENDING') throw new DomainError('ASSET_LOCKED', 'This asset has been verified or is already securing a loan, so it cannot be deleted here. Message us if it is wrong.', 409);
    if (asset.liens.some((l) => !l.releasedAt)) throw new DomainError('ASSET_HAS_LIEN', 'This asset is attached to an application or loan and cannot be deleted.', 409);
    const links = await this.prisma.applicationAnswer.findMany({ where: { stepKey: 'COLLATERAL', application: { customerId } }, include: { application: { select: { id: true, status: true, completedSteps: true } } } });
    const using = links.filter((l) => (((l.data as any)?.assetIds ?? []) as string[]).includes(assetId));
    if (using.some((l) => l.application.status !== 'DRAFT')) throw new DomainError('ASSET_IN_SUBMITTED_APPLICATION', 'This asset is part of a submitted application and cannot be deleted.', 409);
    const evidence = (((asset.details as any)?.evidence ?? []) as { documentId?: string }[]).map((e) => e.documentId).filter(Boolean) as string[];
    for (const docId of evidence) await this.docs.purge(docId, { id: customerId, type: 'CUSTOMER' }, 'asset deleted by customer');
    await this.prisma.$transaction([
      ...using.map((l) => this.prisma.applicationAnswer.update({ where: { id: l.id }, data: { data: { ...(l.data as any), assetIds: (((l.data as any).assetIds ?? []) as string[]).filter((x) => x !== assetId), primaryAssetIds: (((l.data as any).primaryAssetIds ?? []) as string[]).filter((x) => x !== assetId) } } })),
      ...using.map((l) => this.prisma.application.update({ where: { id: l.application.id }, data: { completedSteps: l.application.completedSteps.filter((k) => k !== 'COLLATERAL') } })),
      this.prisma.collateralAsset.delete({ where: { id: assetId } }),
    ]);
    await this.audit.record({ event: 'COLLATERAL_DELETED_BY_CUSTOMER', actorType: 'CUSTOMER', actorId: customerId, customerId, resource: 'collateral_asset', resourceId: assetId, action: 'DELETE', details: { type: asset.type, filesRemoved: evidence.length } });
    return { ok: true, filesRemoved: evidence.length };
  }

  /** A customer can DECLARE an asset they intend to pledge. It stays PENDING until staff verify evidence and value it. */
  async declare(customerId: string, country: string, d: { type: string; description: string; details?: Record<string, unknown>; insuranceExpiry?: string }) {
    if (!(COLLATERAL_TYPES as readonly string[]).includes(d.type)) throw new DomainError('INVALID_TYPE', 'Unknown asset type', 422);
    const problems = checkCollateralDeclaration(d.type, d.details as Record<string, any> | undefined);
    if (problems.length) throw new DomainError('INCOMPLETE_DECLARATION', 'Please complete the asset declaration', 422, { missing: problems });
    const ev = ((d.details as any)?.evidence ?? []) as { documentId: string }[];
    if (ev.length) { const mine = await this.prisma.document.count({ where: { id: { in: ev.map((e) => e.documentId) }, ownerCustomerId: customerId } }); if (mine !== new Set(ev.map((e) => e.documentId)).size) throw new DomainError('EVIDENCE_NOT_YOURS', 'One of the uploaded files could not be found', 422); }
    const a = await this.prisma.collateralAsset.create({ data: { type: d.type, description: d.description.slice(0, 300), ownerCustomerId: customerId, country, details: (d.details ?? {}) as any, insuranceExpiry: d.insuranceExpiry ? toDate(d.insuranceExpiry) : null, status: 'PENDING' }, include: this.include });
    await this.audit.record({ event: 'COLLATERAL_DECLARED', actorType: 'CUSTOMER', customerId, resource: 'collateral', resourceId: a.id, action: 'CREATE' });
    return this.view(a);
  }

  // ------------------------------------------------------------------ staff
  async list(auth: AuthContext, q: { customerId?: string; applicationId?: string; loanId?: string; status?: string }) {
    this.policy.assert(auth, 'collateral:read');
    const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
    // assets the customer declared in the application's Security step count as linked even before a lien is attached
    const declared = q.applicationId ? (((await this.prisma.applicationAnswer.findUnique({ where: { applicationId_stepKey: { applicationId: q.applicationId, stepKey: 'COLLATERAL' } } }))?.data as any)?.assetIds ?? []) as string[] : [];
    const rows = await this.prisma.collateralAsset.findMany({
      where: { ...scope, ...(q.status ? { status: q.status as any } : {}), ...(q.customerId ? { ownerCustomerId: q.customerId } : {}), ...(q.applicationId || q.loanId ? { OR: [{ liens: { some: { ...(q.applicationId ? { applicationId: q.applicationId } : {}), ...(q.loanId ? { loanId: q.loanId } : {}) } } }, ...(declared.length ? [{ id: { in: declared } }] : [])] } : {}) },
      include: this.include, orderBy: { createdAt: 'desc' }, take: 100,
    });
    return rows.map((a) => this.view(a));
  }

  async register(auth: AuthContext, meta: RequestMeta, d: { type: string; description: string; country: string; ownerCustomerId?: string; ownerBusinessId?: string; details?: Record<string, unknown>; registryRef?: string; insuranceExpiry?: string }) {
    this.policy.assert(auth, 'collateral:write', { country: d.country });
    if (!(COLLATERAL_TYPES as readonly string[]).includes(d.type)) throw new DomainError('INVALID_TYPE', 'Unknown asset type', 422);
    if (!d.ownerCustomerId && !d.ownerBusinessId) throw new DomainError('OWNER_REQUIRED', 'An owner (customer or business) is required', 422);
    const a = await this.prisma.collateralAsset.create({ data: { type: d.type, description: d.description, country: d.country, ownerCustomerId: d.ownerCustomerId, ownerBusinessId: d.ownerBusinessId, details: (d.details ?? {}) as any, registryRef: d.registryRef, insuranceExpiry: d.insuranceExpiry ? toDate(d.insuranceExpiry) : null, status: 'PENDING' }, include: this.include });
    await this.audit.record({ event: 'COLLATERAL_REGISTERED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: a.id, action: 'CREATE', details: { type: d.type, country: d.country } });
    return this.view(a);
  }

  async addValuation(auth: AuthContext, meta: RequestMeta, id: string, d: { valueMinor: number; currency: string; method: string; valuer: string; valuationDate: string; nextDue?: string; documentId?: string }) {
    const a = await this.prisma.collateralAsset.findUnique({ where: { id } });
    if (!a) throw notFound('Collateral');
    this.policy.assert(auth, 'collateral:write', { country: a.country });
    if (!VALUATION_METHODS.includes(d.method)) throw new DomainError('INVALID_METHOD', `Method must be one of ${VALUATION_METHODS.join(', ')}`, 422);
    if (!Number.isInteger(d.valueMinor) || d.valueMinor <= 0) throw new DomainError('INVALID_VALUE', 'Value must be a positive amount in minor units', 422);
    if (toDate(d.valuationDate) > new Date()) throw new DomainError('FUTURE_DATE', 'A valuation cannot be dated in the future', 422);
    const v = await this.prisma.collateralValuation.create({ data: { assetId: id, valueMinor: BigInt(d.valueMinor), currency: d.currency, method: d.method, valuer: d.valuer, valuationDate: toDate(d.valuationDate), nextDue: d.nextDue ? toDate(d.nextDue) : null, documentId: d.documentId, createdBy: auth.user.id } });
    await this.audit.record({ event: 'COLLATERAL_VALUED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'CREATE', details: { valueMinor: d.valueMinor, method: d.method } });
    return { id: v.id };
  }

  /** PENDING → ACTIVE requires a valuation and (for insurable asset types) unexpired insurance. */
  async setStatus(auth: AuthContext, meta: RequestMeta, id: string, status: 'ACTIVE' | 'RELEASED' | 'SEIZED', reason: string) {
    const a = await this.prisma.collateralAsset.findUnique({ where: { id }, include: { valuations: { take: 1 }, liens: true } });
    if (!a) throw notFound('Collateral');
    this.policy.assert(auth, 'collateral:write', { country: a.country });
    if (status === 'ACTIVE') {
      if (!a.valuations.length) throw new DomainError('VALUATION_REQUIRED', 'Record a valuation before activating', 422);
      if (INSURED.has(a.type) && (!a.insuranceExpiry || a.insuranceExpiry < new Date())) throw new DomainError('INSURANCE_REQUIRED', 'Valid insurance is required for this asset type', 422);
    }
    if (status === 'RELEASED' && a.liens.some((l) => !l.releasedAt)) throw new DomainError('LIEN_ACTIVE', 'Release all liens first', 422);
    await this.prisma.collateralAsset.update({ where: { id }, data: { status } });
    await this.audit.record({ event: 'COLLATERAL_STATUS', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'UPDATE', reason, details: { status } });
    return { ok: true };
  }

  /** Attach a lien to an application or loan; LTV is computed from the latest valuation and the amount secured. */
  async attachLien(auth: AuthContext, meta: RequestMeta, id: string, d: { loanId?: string; applicationId?: string; rank?: number; maxAdvanceMinor?: number; registryRef?: string; registeredAt?: string }) {
    const a = await this.prisma.collateralAsset.findUnique({ where: { id }, include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 }, liens: { where: { releasedAt: null } } } });
    if (!a) throw notFound('Collateral');
    this.policy.assert(auth, 'collateral:write', { country: a.country });
    if (a.status !== 'ACTIVE') throw new DomainError('NOT_ACTIVE', 'Only ACTIVE collateral can be pledged', 422);
    if (!!d.loanId === !!d.applicationId) throw new DomainError('TARGET_REQUIRED', 'Provide exactly one of loanId or applicationId', 422);
    const val = a.valuations[0];
    let secured = 0;
    if (d.loanId) { const l = await this.prisma.loan.findUnique({ where: { id: d.loanId } }); if (!l) throw notFound('Loan'); secured = num(l.outstandingPrincipalMinor); if (l.currency !== val.currency) throw new DomainError('CURRENCY_MISMATCH', 'Valuation and loan currencies differ', 422); }
    else { const ap = await this.prisma.application.findUnique({ where: { id: d.applicationId } }); if (!ap) throw notFound('Application'); secured = num(ap.amountMinor); if (ap.currency !== val.currency) throw new DomainError('CURRENCY_MISMATCH', 'Valuation and application currencies differ', 422); }
    const rank = d.rank ?? a.liens.length + 1;
    // Prior-ranking liens reduce the value available to this lien; ltv is cumulative exposure ÷ value.
    const senior = a.liens.filter((l) => l.rank < rank).reduce((t, l) => t + num(l.maxAdvanceMinor), 0);
    const ltv = Math.round(((senior + secured) / num(val.valueMinor)) * 10000) / 100;
    const lien = await this.prisma.collateralLien.create({ data: { assetId: id, loanId: d.loanId, applicationId: d.applicationId, rank, maxAdvanceMinor: d.maxAdvanceMinor !== undefined ? BigInt(d.maxAdvanceMinor) : BigInt(secured), ltvAtOriginationPct: ltv, registeredAt: d.registeredAt ? toDate(d.registeredAt) : null, registryRef: d.registryRef } });
    await this.audit.record({ event: 'COLLATERAL_LIEN_ATTACHED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: id, action: 'CREATE', details: { lienId: lien.id, ltvPct: ltv, rank } });
    return { id: lien.id, ltvPct: ltv };
  }

  async releaseLien(auth: AuthContext, meta: RequestMeta, lienId: string, reason: string) {
    const l = await this.prisma.collateralLien.findUnique({ where: { id: lienId }, include: { asset: true, loan: true } });
    if (!l) throw notFound('Lien');
    this.policy.assert(auth, 'collateral:write', { country: l.asset.country });
    if (l.releasedAt) return { ok: true };
    if (l.loan && !['CLOSED', 'REFINANCED', 'RECOVERED', 'CHARGED_OFF'].includes(l.loan.status)) throw new DomainError('LOAN_OPEN', 'A lien can only be released once the loan is closed', 422);
    await this.prisma.collateralLien.update({ where: { id: lienId }, data: { releasedAt: new Date() } });
    await this.audit.record({ event: 'COLLATERAL_LIEN_RELEASED', ...this.audit.fromAuth(auth, meta), resource: 'collateral', resourceId: l.assetId, action: 'UPDATE', reason, details: { lienId } });
    return { ok: true };
  }
}