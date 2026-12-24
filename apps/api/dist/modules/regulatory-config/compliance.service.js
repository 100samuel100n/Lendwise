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
var ComplianceService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComplianceService = exports.REQUIRED_FOR_ACTIVATION = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const outbox_service_1 = require("../audit/outbox.service");
const http_1 = require("../../common/http");
exports.REQUIRED_FOR_ACTIVATION = [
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
let ComplianceService = class ComplianceService {
    static { ComplianceService_1 = this; }
    prisma;
    audit;
    outbox;
    constructor(prisma, audit, outbox) {
        this.prisma = prisma;
        this.audit = audit;
        this.outbox = outbox;
    }
    static STARTER_CHECKED = ['identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'cancellationRights'];
    readiness(p) {
        const empty = exports.REQUIRED_FOR_ACTIVATION.filter((r) => p[r.field] === null || p[r.field] === undefined || p[r.field] === '').map((r) => r.label);
        const unconfirmed = ComplianceService_1.STARTER_CHECKED
            .filter((f) => p[f] && typeof p[f] === 'object' && p[f].starter === true)
            .map((f) => `${f}: starter value not yet confirmed by counsel (review it, then remove "starter": true)`);
        const perm = p.lendingPermission;
        const blankPerm = perm && typeof perm === 'object' && (!perm.type || !perm.reference) && !empty.includes('Lending permission / licence details')
            ? ['Lending permission / licence details (type and reference are blank)'] : [];
        const cw = p.collectionsRules?.contactWindow;
        const noWindow = p.collectionsRules && !empty.includes('Collections & contact rules') && !(typeof cw?.startHour === 'number' && typeof cw?.endHour === 'number')
            ? ['Collections & contact rules (no usable contact window; contact hours would not be enforced)'] : [];
        return [...empty, ...blankPerm, ...noWindow, ...unconfirmed];
    }
    static JSON_FIELDS = ['lendingPermission', 'identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'cancellationRights'];
    static TEXT_FIELDS = ['legalEntityId', 'agreementTemplateKey', 'disclosureTemplateKey', 'aprConvention', 'dayCount', 'legalReviewRef'];
    static INT_FIELDS = ['minCustomerAge', 'aprDisplayDecimals', 'dsrResponseDays'];
    /** Counsel often name keys differently from what the engine reads. Map the common aliases (originals are kept) and turn "08:00" into hours so rules are really enforced. */
    canonicalise(out, bad) {
        const obj = (k) => { if (out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]))
            out[k] = { ...out[k] }; return out[k]; };
        const hour = (v, roundUp) => {
            if (typeof v === 'number' && Number.isFinite(v))
                return v;
            const m = /^(\d{1,2})(?::(\d{2}))?$/.exec(String(v ?? '').trim());
            if (!m || Number(m[1]) > 24)
                return null;
            return Number(m[1]) + (roundUp && Number(m[2] ?? 0) > 0 ? 1 : 0); // later start / earlier end = the cautious side
        };
        const c = obj('collectionsRules');
        if (c) {
            const w = c.contactWindow && typeof c.contactWindow === 'object' ? { ...c.contactWindow } : null;
            if (w) {
                if (typeof w.startHour !== 'number') {
                    const h = hour(w.start, true);
                    if (h === null)
                        bad.push({ path: 'collectionsRules.contactWindow', message: 'Give the window as startHour/endHour (e.g. 8 and 21) or start/end like "08:00" and "21:00"' });
                    else
                        w.startHour = h;
                }
                if (typeof w.endHour !== 'number') {
                    const h = hour(w.end, false);
                    if (h !== null)
                        w.endHour = h;
                    else if (typeof w.startHour === 'number')
                        bad.push({ path: 'collectionsRules.contactWindow', message: 'end must look like "21:00"' });
                }
                c.contactWindow = w;
            }
            if (c.maxContactsPerWeek === undefined && typeof c.maxCallsPerDebtPer7Days === 'number')
                c.maxContactsPerWeek = c.maxCallsPerDebtPer7Days;
        }
        const cp = obj('complaintProcess');
        if (cp) {
            if (cp.ackDays === undefined && cp.acknowledgementDays !== undefined)
                cp.ackDays = cp.acknowledgementDays;
            if (cp.resolveDays === undefined && cp.targetResolutionDays !== undefined)
                cp.resolveDays = cp.targetResolutionDays;
        }
        const ad = obj('automatedDecisioning');
        if (ad) {
            if (ad.allowed === undefined && ad.enabled !== undefined)
                ad.allowed = !!ad.enabled;
            if (ad.humanReviewRight === undefined && ad.humanReviewAvailable !== undefined)
                ad.humanReviewRight = !!ad.humanReviewAvailable;
        }
    }
    /** One save for one or many categories of the same country/region; optionally submits each complete one for approval. Active profiles are skipped and reported. */
    async upsertMany(auth, meta, country, region, categories, data, submit = false) {
        const cats = categories === 'ALL' ? [...shared_1.PRODUCT_CATEGORIES] : categories;
        const results = [];
        for (const category of cats) {
            try {
                const saved = await this.upsertDraft(auth, meta, country, region, category, data);
                const missing = this.readiness(saved);
                let status = saved.status;
                if (submit && !missing.length) {
                    await this.submit(auth, meta, saved.id);
                    status = 'PENDING_APPROVAL';
                }
                results.push({ category, ok: true, status, missing });
            }
            catch (e) {
                results.push({ category, ok: false, error: e.message });
            }
        }
        return { results };
    }
    /** Turns what the edit form sends ('' / null / date-only strings) into values the database accepts, and reports bad fields as 422s instead of a generic 500. */
    async normalise(d, country) {
        const out = { ...d };
        const bad = [];
        this.canonicalise(out, bad);
        for (const k of ComplianceService_1.TEXT_FIELDS)
            if (k in out && (out[k] === '' || out[k] === null))
                out[k] = null;
        for (const k of ComplianceService_1.JSON_FIELDS)
            if (k in out && out[k] === null)
                out[k] = client_1.Prisma.DbNull;
        for (const k of ComplianceService_1.INT_FIELDS) {
            if (!(k in out) || out[k] === null || out[k] === '') {
                if (k in out)
                    out[k] = null;
                continue;
            }
            const n = Number(out[k]);
            if (!Number.isInteger(n))
                bad.push({ path: k, message: 'Must be a whole number' });
            else
                out[k] = n;
        }
        if ('nextReviewDue' in out) {
            if (!out.nextReviewDue)
                out.nextReviewDue = null;
            else {
                const dt = new Date(String(out.nextReviewDue).length === 10 ? `${out.nextReviewDue}T00:00:00.000Z` : out.nextReviewDue);
                if (isNaN(dt.getTime()))
                    bad.push({ path: 'nextReviewDue', message: 'Use a date like 2027-03-31' });
                else
                    out.nextReviewDue = dt;
            }
        }
        if ('allowedDisbursementRails' in out && !Array.isArray(out.allowedDisbursementRails))
            bad.push({ path: 'allowedDisbursementRails', message: 'Must be a list, e.g. ["FASTER_PAYMENTS"]' });
        // Legal entity: accept the id, the entity name (e.g. "LE-US-001") or its registration number; if left blank and the country has exactly one entity, use it.
        const ref = out.legalEntityId ? String(out.legalEntityId).trim() : '';
        if (ref) {
            const isId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref);
            const ent = isId
                ? await this.prisma.legalEntity.findUnique({ where: { id: ref } })
                : await this.prisma.legalEntity.findFirst({ where: { OR: [{ name: { equals: ref, mode: 'insensitive' } }, { registrationNumber: { equals: ref, mode: 'insensitive' } }] } });
            if (!ent)
                bad.push({ path: 'legalEntityId', message: `No legal entity called "${ref}". Add it first under "Legal entities & authorisations".` });
            else
                out.legalEntityId = ent.id;
        }
        else if (!('legalEntityId' in out) || out.legalEntityId === null) {
            const ents = await this.prisma.legalEntity.findMany({ where: { country, active: true }, select: { id: true }, take: 2 });
            if (ents.length === 1)
                out.legalEntityId = ents[0].id;
        }
        if (bad.length)
            throw new http_1.DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: bad });
        return out;
    }
    /** The ONLY gate for "can we lend here?". Region-specific profile wins, then the country-wide ('*') profile. */
    async activeProfile(country, region, category) {
        const candidates = await this.prisma.complianceProfile.findMany({ where: { country, productCategory: category, region: { in: [region ?? '*', '*'] }, status: { in: ['ACTIVE', 'RESTRICTED'] } } });
        const p = candidates.find((c) => c.region === (region ?? '*')) ?? candidates.find((c) => c.region === '*');
        if (!p)
            return null;
        const perm = p.lendingPermission;
        if (perm?.validTo && new Date(perm.validTo) < new Date())
            return null; // expired permission => treated as unavailable
        return p;
    }
    async marketsMatrix(country) {
        const rows = await this.prisma.complianceProfile.findMany({ where: country ? { country } : {}, orderBy: [{ country: 'asc' }, { region: 'asc' }, { productCategory: 'asc' }] });
        return rows.map((r) => ({ ...r, missingForActivation: r.status === 'ACTIVE' ? [] : this.readiness(r) }));
    }
    async upsertDraft(auth, meta, country, region, category, data) {
        if (!shared_1.COUNTRY_BY_CODE[country])
            throw new http_1.DomainError('UNKNOWN_COUNTRY', 'Unknown country', 422);
        if (!shared_1.PRODUCT_CATEGORIES.includes(category))
            throw new http_1.DomainError('UNKNOWN_CATEGORY', 'Unknown product category', 422);
        const allowed = ['legalEntityId', 'lendingPermission', 'minCustomerAge', 'identificationRules', 'creditReportAuthorization', 'dataRetention', 'rateFeeLimits', 'agreementTemplateKey', 'disclosureTemplateKey', 'complaintProcess', 'collectionsRules', 'automatedDecisioning', 'aprConvention', 'aprDisplayDecimals', 'dayCount', 'dsrResponseDays', 'cancellationRights', 'allowedDisbursementRails', 'legalReviewRef', 'nextReviewDue'];
        const clean = await this.normalise(Object.fromEntries(Object.entries(data).filter(([k]) => allowed.includes(k))), country);
        const existing = await this.prisma.complianceProfile.findUnique({ where: { country_region_productCategory: { country, region, productCategory: category } } });
        if (existing && ['ACTIVE', 'RESTRICTED'].includes(existing.status))
            throw new http_1.DomainError('ACTIVE_PROFILE_LOCKED', 'An active profile cannot be edited in place. Disable it, then edit and re-approve (or create the next version).', 409);
        const saved = existing
            ? await this.prisma.complianceProfile.update({ where: { id: existing.id }, data: { ...clean, status: 'DRAFT', version: existing.version + 1, reviewedBy: auth.user.id } })
            : await this.prisma.complianceProfile.create({ data: { country, region, productCategory: category, status: 'DRAFT', reviewedBy: auth.user.id, ...clean } });
        await this.audit.record({ event: 'COMPLIANCE_PROFILE_DRAFTED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: saved.id, action: 'UPDATE', details: { country, region, category, fields: Object.keys(clean) } });
        return saved;
    }
    async submit(auth, meta, id) {
        const p = await this.prisma.complianceProfile.findUnique({ where: { id } });
        if (!p)
            throw (0, http_1.notFound)('Compliance profile');
        const missing = this.readiness(p);
        if (missing.length)
            throw new http_1.DomainError('INCOMPLETE_PROFILE', 'The profile is incomplete', 422, { missing });
        await this.prisma.complianceProfile.update({ where: { id }, data: { status: 'PENDING_APPROVAL', reviewedBy: auth.user.id } });
        await this.audit.record({ event: 'COMPLIANCE_PROFILE_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'UPDATE' });
    }
    /** Activation needs a DIFFERENT approver than the reviewer/submitter (four-eyes) and a complete profile. */
    async activate(auth, meta, id, restricted = false) {
        const p = await this.prisma.complianceProfile.findUnique({ where: { id } });
        if (!p)
            throw (0, http_1.notFound)('Compliance profile');
        if (p.status !== 'PENDING_APPROVAL')
            throw new http_1.DomainError('INVALID_STATE', 'Only profiles pending approval can be activated', 409);
        if (p.reviewedBy === auth.user.id)
            throw (0, http_1.forbidden)('A different person must approve activation', 'FOUR_EYES');
        const missing = this.readiness(p);
        if (missing.length)
            throw new http_1.DomainError('INCOMPLETE_PROFILE', 'The profile is incomplete', 422, { missing });
        const perm = p.lendingPermission;
        if (perm?.validTo && new Date(perm.validTo) < new Date())
            throw new http_1.DomainError('PERMISSION_EXPIRED', 'The recorded lending permission has expired', 422);
        const upd = await this.prisma.complianceProfile.update({ where: { id }, data: { status: restricted ? 'RESTRICTED' : 'ACTIVE', approvedBy: auth.user.id, approvedAt: new Date() } });
        await this.audit.record({ event: 'MARKET_ACTIVATED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'DECIDE', details: { country: p.country, region: p.region, category: p.productCategory, restricted } });
        await this.outbox.add('market.activated', 'compliance_profile', id, { id, country: p.country, category: p.productCategory, status: upd.status });
        return upd;
    }
    /** Kill switch: immediately stops new applications/disbursements in a market (existing loans keep being serviced). */
    async disable(auth, meta, id, reason) {
        const p = await this.prisma.complianceProfile.update({ where: { id }, data: { status: 'DISABLED' } });
        await this.audit.record({ event: 'MARKET_DISABLED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_profile', resourceId: id, action: 'UPDATE', reason, details: { country: p.country, region: p.region, category: p.productCategory } });
        await this.outbox.add('market.disabled', 'compliance_profile', id, { id, country: p.country, category: p.productCategory });
        return p;
    }
    async publicAvailability() {
        const active = await this.prisma.complianceProfile.findMany({ where: { status: { in: ['ACTIVE', 'RESTRICTED'] } }, select: { country: true, region: true, productCategory: true, status: true } });
        const auths = await this.prisma.regulatoryAuthorization.findMany({ where: { displayPublicly: true, verifiedAt: { not: null }, OR: [{ validTo: null }, { validTo: { gt: new Date() } }] }, select: { country: true, authority: true, type: true, reference: true } });
        return shared_1.COUNTRIES.map((c) => ({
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
};
exports.ComplianceService = ComplianceService;
exports.ComplianceService = ComplianceService = ComplianceService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, outbox_service_1.OutboxService])
], ComplianceService);
//# sourceMappingURL=compliance.service.js.map