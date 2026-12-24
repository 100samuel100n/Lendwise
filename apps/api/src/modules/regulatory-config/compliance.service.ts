import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { COUNTRIES, COUNTRY_BY_CODE, PRODUCT_CATEGORIES } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { DomainError, notFound, forbidden } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

export const REQUIRED_FOR_ACTIVATION: { field: string; label: string }[] = [
  { field: 'lendingPermission', label: 'Lending permission / licence details' },
  { field: 'minCustomerAge', label: 'Minimum customer age' },
  { field: 'identificationRules', label: 'Identification & verification requirements' },
  { field: 'creditReportAuthorization', label: 'Credit-report authorisation requirements' },
  { field: 'dataRetention', label: 'Data-retention rules' },
  { field: 'rateFeeLimits', label: 'Rate / fee limit review outcome (may state "no cap" but must be reviewed)' },
  { field: 'agreementTemplateKey', label: 'Approved agreement template' },
  { field: 'disclosureTemplateKey', label: 'Approved disclosure template' },
  { field: 'complaintProcess', label: 'Complaint process' },
  { field: 'collectionsRules', label: 'Collections & contact rules' },
  { field: 'automatedDecisioning', label: 'Automated-decision rules' },
  { field: 'aprConvention', label: 'APR / cost-of-credit convention' },
  { field: 'dsrResponseDays', label: 'Data-subject-request response window' },
  { field: 'legalReviewRef', label: 'Legal review reference' },
  { field: 'legalEntityId', label: 'Lending legal entity' },
];

@Injectable()
export class ComplianceService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly outbox: OutboxService) {}

    private static readonly STARTER_CHECKED = ['identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'cancellationRights'];

  readiness(p: Record<string, any>): string[] {
    const empty = REQUIRED_FOR_ACTIVATION.filter((r) => p[r.field] === null || p[r.field] === undefined || p[r.field] === '').map((r) => r.label);
    const unconfirmed = ComplianceService.STARTER_CHECKED
      .filter((f) => p[f] && typeof p[f] === 'object' && (p[f] as Record<string, unknown>).starter === true)
      .map((f) => `${f}: starter value not yet confirmed by counsel (review it, then remove "starter": true)`);
    const perm = p.lendingPermission as { type?: string; reference?: string } | null;
    const blankPerm = perm && typeof perm === 'object' && (!perm.type || !perm.reference) && !empty.includes('Lending permission / licence details')
      ? ['Lending permission / licence details (type and reference are blank)'] : [];
    const cw = (p.collectionsRules as { contactWindow?: { startHour?: unknown; endHour?: unknown } } | null)?.contactWindow;
    const noWindow = p.collectionsRules && !empty.includes('Collections & contact rules') && !(typeof cw?.startHour === 'number' && typeof cw?.endHour === 'number')
      ? ['Collections & contact rules (no usable contact window; contact hours would not be enforced)'] : [];
    return [...empty, ...blankPerm, ...noWindow, ...unconfirmed];
  }

  private static readonly JSON_FIELDS = ['lendingPermission', 'identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'cancellationRights'];
  private static readonly TEXT_FIELDS = ['legalEntityId', 'agreementTemplateKey', 'disclosureTemplateKey', 'aprConvention', 'dayCount', 'legalReviewRef'];
  private static readonly INT_FIELDS = ['minCustomerAge', 'aprDisplayDecimals', 'dsrResponseDays'];

  /** Counsel often name keys differently from what the engine reads. Map the common aliases (originals are kept) and turn "08:00" into hours so rules are really enforced. */
  private canonicalise(out: Record<string, any>, bad: { path: string; message: string }[]) {
    const obj = (k: string) => { if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) out[k] = { ...out[k] }; return out[k] as Record<string, any> | undefined; };
    const hour = (v: unknown, roundUp: boolean): number | null => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(String(v ?? '').trim());
      if (!m || Number(m[1]) > 24) return null;
      return Number(m[1]) + (roundUp && Number(m[2] ?? 0) > 0 ? 1 : 0); // later start / earlier end = the cautious side
    };
    const c = obj('collectionsRules');
    if (c) {
      const w = c.contactWindow && typeof c.contactWindow === 'object' ? { ...c.contactWindow } : null;
      if (w) {
        if (typeof w.startHour !== 'number') { const h = hour(w.start, true); if (h === null) bad.push({ path: 'collectionsRules.contactWindow', message: 'Give the window as startHour/endHour (e.g. 8 and 21) or start/end like "08:00" and "21:00"' }); else w.startHour = h; }
        if (typeof w.endHour !== 'number') { const h = hour(w.end, false); if (h !== null) w.endHour = h; else if (typeof w.startHour === 'number') bad.push({ path: 'collectionsRules.contactWindow', message: 'end must look like "21:00"' }); }
        c.contactWindow = w;
      }
      if (c.maxContactsPerWeek === undefined && typeof c.maxCallsPerDebtPer7Days === 'number') c.maxContactsPerWeek = c.maxCallsPerDebtPer7Days;
    }
    const cp = obj('complaintProcess');
    if (cp) { if (cp.ackDays === undefined && cp.acknowledgementDays !== undefined) cp.ackDays = cp.acknowledgementDays; if (cp.resolveDays === undefined && cp.targetResolutionDays !== undefined) cp.resolveDays = cp.targetResolutionDays; }
    const ad = obj('automatedDecisioning');
    if (ad) { if (ad.allowed === undefined && ad.enabled !== undefined) ad.allowed = !!ad.enabled; if (ad.humanReviewRight === undefined && ad.humanReviewAvailable !== undefined) ad.humanReviewRight = !!ad.humanReviewAvailable; }
  }

  /** One save for one or many categories of the same country/region; optionally submits each complete one for approval. Active profiles are skipped and reported. */
  async upsertMany(auth: AuthContext, meta: RequestMeta, country: string, region: string, categories: string[] | 'ALL', data: Record<string, any>, submit = false) {
    const cats = categories === 'ALL' ? [...PRODUCT_CATEGORIES] : categories;
    const results: { category: string; ok: boolean; status?: string; missing?: string[]; error?: string }[] = [];
    for (const category of cats) {
      try {
        const saved = await this.upsertDraft(auth, meta, country, region, category, data);
        const missing = this.readiness(saved);
        let status: string = saved.status;
        if (submit && !missing.length) { await this.submit(auth, meta, saved.id); status = 'PENDING_APPROVAL'; }
        results.push({ category, ok: true, status, missing });
      } catch (e) { results.push({ category, ok: false, error: (e as Error).message }); }
    }
    return { results };
  }

  /** Turns what the edit form sends ('' / null / date-only strings) into values the database accepts, and reports bad fields as 422s instead of a generic 500. */
  private async normalise(d: Record<string, any>, country: string): Promise<Record<string, any>> {
    const out: Record<string, any> = { ...d };
    const bad: { path: string; message: string }[] = [];
    this.canonicalise(out, bad);
    for (const k of ComplianceService.TEXT_FIELDS) if (k in out && (out[k] === '' || out[k] === null)) out[k] = null;
    for (const k of ComplianceService.JSON_FIELDS) if (k in out && out[k] === null) out[k] = Prisma.DbNull;
    for (const k of ComplianceService.INT_FIELDS) {
      if (!(k in out) || out[k] === null || out[k] === '') { if (k in out) out[k] = null; continue; }
      const n = Number(out[k]);
      if (!Number.isInteger(n)) bad.push({ path: k, message: 'Must be a whole number' }); else out[k] = n;
    }
    if ('nextReviewDue' in out) {
      if (!out.nextReviewDue) out.nextReviewDue = null;
      else { const dt = new Date(String(out.nextReviewDue).length === 10 ? `${out.nextReviewDue}T00:00:00.000Z` : out.nextReviewDue); if (isNaN(dt.getTime())) bad.push({ path: 'nextReviewDue', message: 'Use a date like 2027-03-31' }); else out.nextReviewDue = dt; }
    }
    if ('allowedDisbursementRails' in out && !Array.isArray(out.allowedDisbursementRails)) bad.push({ path: 'allowedDisbursementRails', message: 'Must be a list, e.g. ["FASTER_PAYMENTS"]' });
    // Legal entity: accept the id, the entity name (e.g. "LE-US-001") or its registration number; if left blank and the country has exactly one entity, use it.
    const ref = out.legalEntityId ? String(out.legalEntityId).trim() : '';
    if (ref) {
      const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
      const ent = isId
        ? await this.prisma.legalEntity.findUnique({ where: { id: ref } })
        : await this.prisma.legalEntity.findFirst({ where: { OR: [{ name: { equals: ref, mode: 'insensitive' } }, { registrationNumber: { equals: ref, mode: 'insensitive' } }] } });
      if (!ent) bad.push({ path: 'legalEntityId', message: `No legal entity called "${ref}". Add it first under "Legal entities & authorisations".` });
      else out.legalEntityId = ent.id;
    } else if (!('legalEntityId' in out) || out.legalEntityId === null) {
      const ents = await this.prisma.legalEntity.findMany({ where: { country, active: true }, select: { id: true }, take: 2 });
      if (ents.length === 1) out.legalEntityId = ents[0].id;
    }
    if (bad.length) throw new DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: bad });
    return out;
  }
  
  /** The ONLY gate for "can we lend here?". Region-specific profile wins, then the country-wide ('*') profile. */
  async activeProfile(country: string, region: string | null | undefined, category: string) {
    const candidates = await this.prisma.complianceProfile.findMany({ where: { country, productCategory: category as any, region: { in: [region ?? '*', '*'] }, status: { in: ['ACTIVE', 'RESTRICTED'] } } });
    const p = candidates.find((c) => c.region === (region ?? '*')) ?? candidates.find((c) => c.region === '*');
    if (!p) return null;
    const perm = p.lendingPermission as { validTo?: string } | null;
    if (perm?.validTo && new Date(perm.validTo) < new Date()) return null; // expired permission => treated as unavailable
    return p;
  }

  /** Same gate, used when no state/province has been chosen yet: the market counts as open if ANY region of the country has an active, unexpired profile for the category. */
  async anyActiveProfile(country: string, category: string) {
    const rows = await this.prisma.complianceProfile.findMany({ where: { country, productCategory: category as any, status: { in: ['ACTIVE', 'RESTRICTED'] } } });
    return rows.find((p) => { const perm = p.lendingPermission as { validTo?: string } | null; return !(perm?.validTo && new Date(perm.validTo) < new Date()); }) ?? null;
  }

  async marketsMatrix(country?: string) {
    const rows = await this.prisma.complianceProfile.findMany({ where: country ? { country } : {}, orderBy: [{ country: 'asc' }, { region: 'asc' }, { productCategory: 'asc' }] });
    return rows.map((r) => ({ ...r, missingForActivation: r.status === 'ACTIVE' ? [] : this.readiness(r) }));
  }

  async upsertDraft(auth: AuthContext, meta: RequestMeta, country: string, region: string, category: string, data: Record<string, any>) {
    if (!COUNTRY_BY_CODE[country]) throw new DomainError('UNKNOWN_COUNTRY', 'Unknown country', 422);
    if (!(PRODUCT_CATEGORIES as readonly string[]).includes(category)) throw new DomainError('UNKNOWN_CATEGORY', 'Unknown product category', 422);
    const allowed = ['legalEntityId', 'lendingPermission', 'minCustomerAge', 'identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'agreementTemplateKey', 'disclosureTemplateKey', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'aprConvention', 'aprDisplayDecimals', 'dayCount', 'dsrResponseDays', 'cancellationRights', 'allowedDisbursementRails', 'legalReviewRef', 'nextReviewDue'];
    const clean = await this.normalise(Object.fromEntries(Object.entries(data).filter(([k]) => allowed.includes(k))), country);
    const existing = await this.prisma.complianceProfile.findUnique({ where: { country_region_productCategory: { country, region, productCategory: category as any } } });
    if (existing && ['ACTIVE', 'RESTRICTED'].includes(existing.status)) throw new DomainError('ACTIVE_PROFILE_LOCKED', 'An active profile cannot be edited in place. Disable it, then edit and re-approve (or create the next version).', 409);
    const saved = existing
      ? await this.prisma.complianceProfile.update({ where: { id: existing.id }, data: { ...clean, status: 'DRAFT', version: existing.version + 1, reviewedBy: auth.user.id } as any })
      : await this.prisma.complianceProfile.create({ data: { country, region, productCategory: category as any, status: 'DRAFT', reviewedBy: auth.user.id, ...clean } as any });
    await this.audit.record({ event: 'COMPLIANCE_PROFILE_DRAFTED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: saved.id, action: 'UPDATE', details: { country, region, category, fields: Object.keys(clean) } });
    return saved;
  }

  async submit(auth: AuthContext, meta: RequestMeta, id: string) {
    const p = await this.prisma.complianceProfile.findUnique({ where: { id } });
    if (!p) throw notFound('Compliance profile');
    const missing = this.readiness(p);
    if (missing.length) throw new DomainError('INCOMPLETE_PROFILE', 'The profile is incomplete', 422, { missing });
    await this.prisma.complianceProfile.update({ where: { id }, data: { status: 'PENDING_APPROVAL', reviewedBy: auth.user.id } });
    await this.audit.record({ event: 'COMPLIANCE_PROFILE_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'UPDATE' });
  }

  /** Activation needs a DIFFERENT approver than the reviewer/submitter (four-eyes) and a complete profile — except a SUPER_ADMIN, who may both prepare and activate. */
  async activate(auth: AuthContext, meta: RequestMeta, id: string, restricted = false) {
    const p = await this.prisma.complianceProfile.findUnique({ where: { id } });
    if (!p) throw notFound('Compliance profile');
    if (p.status !== 'PENDING_APPROVAL') throw new DomainError('INVALID_STATE', 'Only profiles pending approval can be activated', 409);
    if (p.reviewedBy === auth.user.id && !auth.roles.includes('SUPER_ADMIN')) throw forbidden('A different person must approve activation', 'FOUR_EYES');
    const missing = this.readiness(p);
    if (missing.length) throw new DomainError('INCOMPLETE_PROFILE', 'The profile is incomplete', 422, { missing });
    const perm = p.lendingPermission as { validTo?: string } | null;
    if (perm?.validTo && new Date(perm.validTo) < new Date()) throw new DomainError('PERMISSION_EXPIRED', 'The recorded lending permission has expired', 422);
    const upd = await this.prisma.complianceProfile.update({ where: { id }, data: { status: restricted ? 'RESTRICTED' : 'ACTIVE', approvedBy: auth.user.id, approvedAt: new Date() } });
    await this.audit.record({ event: 'MARKET_ACTIVATED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'DECIDE', details: { country: p.country, region: p.region, category: p.productCategory, restricted } });
    await this.outbox.add('market.activated', 'compliance_profile', id, { id, country: p.country, category: p.productCategory, status: upd.status });
    return upd;
  }

  /** Kill switch: immediately stops new applications/disbursements in a market (existing loans keep being serviced). */
  async disable(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    const p = await this.prisma.complianceProfile.update({ where: { id }, data: { status: 'DISABLED' } });
    await this.audit.record({ event: 'MARKET_DISABLED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'UPDATE', reason, details: { country: p.country, region: p.region, category: p.productCategory } });
    await this.outbox.add('market.disabled', 'compliance_profile', id, { id, country: p.country, category: p.productCategory });
    return p;
  }

  async publicAvailability() {
    const active = await this.prisma.complianceProfile.findMany({ where: { status: { in: ['ACTIVE', 'RESTRICTED'] } }, select: { country: true, region: true, productCategory: true, status: true } });
    const auths = await this.prisma.regulatoryAuthorization.findMany({ where: { displayPublicly: true, verifiedAt: { not: null }, OR: [{ validTo: null }, { validTo: { gt: new Date() } }] }, select: { country: true, authority: true, type: true, reference: true } });
    return COUNTRIES.map((c) => ({
      code: c.code, name: c.name, group: c.group, currency: c.currency, languages: c.languages, aprName: c.aprName, regionLabel: c.regionLabel, regions: c.regions,
      available: active.some((a) => a.country === c.code),
      categories: [...new Set(active.filter((a) => a.country === c.code).map((a) => a.productCategory))],
      regionsAvailable: [...new Set(active.filter((a) => a.country === c.code && a.region !== '*').map((a) => a.region))],
      authorizations: auths.filter((a) => a.country === c.code),
    }));
  }

  async upcomingReviews(days = 60) {
    return this.prisma.complianceProfile.findMany({ where: { status: { in: ['ACTIVE', 'RESTRICTED'] }, nextReviewDue: { lte: new Date(Date.now() + days * 86_400_000) } }, orderBy: { nextReviewDue: 'asc' } });
  }
}