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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgreementsService = void 0;
const common_1 = require("@nestjs/common");
const handlebars_1 = __importDefault(require("handlebars"));
const engine_1 = require("@lending/engine");
const shared_1 = require("@lending/shared");
const config_1 = require("../../config/config");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const audit_service_1 = require("../audit/audit.service");
const document_service_1 = require("../documents/document.service");
const http_1 = require("../../common/http");
const pdf_1 = require("./pdf");
const hb = handlebars_1.default.create();
hb.registerHelper('money', (minor, cur) => (0, engine_1.formatMoney)(Number(minor), cur));
hb.registerHelper('pct', (v, dp = 2) => `${Number(v).toFixed(typeof dp === 'number' ? dp : 2)}%`);
hb.registerHelper('date', (iso) => (iso ? new Date(iso + (iso.length === 10 ? 'T00:00:00Z' : '')).toISOString().slice(0, 10) : ''));
hb.registerHelper('upper', (s) => String(s ?? '').toUpperCase());
let AgreementsService = class AgreementsService {
    prisma;
    audit;
    docs;
    cfg;
    constructor(prisma, audit, docs, cfg) {
        this.prisma = prisma;
        this.audit = audit;
        this.docs = docs;
        this.cfg = cfg;
    }
    /** Resolves the APPROVED, currently-effective template. Unapproved legal text is NEVER presented to a customer. */
    async resolveTemplate(typeOrKey, s) {
        const today = new Date();
        const cands = await this.prisma.documentTemplate.findMany({
            where: { status: 'APPROVED', OR: [{ type: typeOrKey }, { key: typeOrKey }], AND: [{ OR: [{ country: s.country }, { country: null }] }, { OR: [{ region: s.region ?? null }, { region: null }] }, { OR: [{ productCategory: s.category ?? null }, { productCategory: null }] }, { OR: [{ language: s.language }, { language: 'en' }] }, { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: today } }] }, { OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }] }] },
        });
        const score = (t) => (t.country === s.country ? 8 : 0) + (t.region && t.region === s.region ? 4 : 0) + (t.productCategory === s.category ? 2 : 0) + (t.language === s.language ? 1 : 0);
        const best = cands.sort((a, b) => score(b) - score(a) || b.version - a.version)[0];
        if (!best)
            throw new http_1.DomainError('NO_APPROVED_TEMPLATE', `No approved ${typeOrKey} template for ${s.country}. Legal must approve one before this can be shown.`, 422);
        return best;
    }
    async lenderVars(country) {
        const entity = await this.prisma.legalEntity.findFirst({ where: { country, active: true }, include: { authorizations: { where: { verifiedAt: { not: null }, OR: [{ validTo: null }, { validTo: { gt: new Date() } }] } } } });
        return { lenderName: entity?.name ?? this.cfg.COMPANY_LEGAL_NAME, lenderRegistration: entity?.registrationNumber ?? this.cfg.COMPANY_REGISTRATION_INFO, authorizations: (entity?.authorizations ?? []).map((a) => ({ authority: a.authority, type: a.type, reference: a.reference })), supportEmail: this.cfg.SUPPORT_EMAIL, dpoEmail: this.cfg.DPO_EMAIL };
    }
    render(tpl, vars) {
        const missing = tpl.requiredVariables.filter((v) => vars[v] === undefined || vars[v] === null);
        if (missing.length)
            throw new http_1.DomainError('TEMPLATE_VARIABLES_MISSING', 'Cannot generate document: missing data', 500, { missing });
        return hb.compile(tpl.content, { strict: false, noEscape: true })(vars);
    }
    /** Render → PDF → encrypted storage → immutable record with content hash. */
    async generate(a) {
        const tpl = await this.resolveTemplate(a.type, a.scope);
        const md = this.render(tpl, { ...(await this.lenderVars(a.scope.country)), ...a.vars });
        const pdf = await (0, pdf_1.markdownToPdf)(md, { title: a.title, footer: `${a.title} · generated ${new Date().toISOString().slice(0, 10)} · template v${tpl.version}` });
        const storedId = await this.docs.storeGenerated({ ownerCustomerId: a.customerId, kind: a.type === 'LOAN_AGREEMENT' || a.type === 'LOAN_OFFER_LETTER' ? 'SIGNED_AGREEMENT' : 'OTHER', title: a.title, content: pdf, mime: 'application/pdf', country: a.scope.country, applicationId: a.applicationId, loanId: a.loanId, uploadedBy: a.uploadedBy });
        const gd = await this.prisma.generatedDocument.create({ data: { reference: (0, envelope_1.referenceCode)('DOC'), type: a.type, templateId: tpl.id, templateVersion: tpl.version, customerId: a.customerId, applicationId: a.applicationId, loanId: a.loanId, language: tpl.language, storedDocumentId: storedId, contentSha256: (0, envelope_1.sha256Hex)(md), variables: this.safeVars(a.vars) } });
        return { generated: gd, markdown: md };
    }
    safeVars(v) { return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x))); }
    async markPresented(auth, id) {
        const gd = await this.prisma.generatedDocument.findFirst({ where: { id, customerId: auth.customerId } });
        if (!gd)
            throw (0, http_1.notFound)('Document');
        return this.prisma.generatedDocument.update({ where: { id }, data: { acknowledgedAt: new Date() } });
    }
    /**
     * Electronic signature. Requires a RECENT STEP-UP (MFA/passkey/OTP). Evidence captured: session, step-up method/time, IP, UA,
     * the SHA-256 of the exact content signed, template version, and the consents given. The record is append-only.
     */
    async sign(auth, meta, a) {
        const gd = await this.prisma.generatedDocument.findFirst({ where: { id: a.generatedDocumentId, customerId: auth.customerId } });
        if (!gd)
            throw (0, http_1.notFound)('Document');
        if (gd.status !== 'PRESENTED')
            throw new http_1.DomainError('NOT_SIGNABLE', 'This document can no longer be signed', 409);
        if (!gd.acknowledgedAt)
            throw new http_1.DomainError('NOT_ACKNOWLEDGED', 'Please read the document before signing', 422);
        const su = auth.session.stepUpAt;
        if (!su || Date.now() - su.getTime() > this.cfg.STEP_UP_MAX_AGE_SEC * 1000)
            throw new http_1.DomainError('STEP_UP_REQUIRED', 'Please confirm it is you to sign', 403);
        const sess = await this.prisma.session.findUnique({ where: { id: auth.session.id } });
        const sig = await this.prisma.$transaction(async (tx) => {
            const s = await tx.agreementSignature.create({ data: { generatedDocumentId: gd.id, signerUserId: auth.user.id, method: a.method, documentSha256: gd.contentSha256, documentVersion: gd.templateVersion, ip: meta.ip, userAgent: meta.userAgent, authEvidence: { sessionId: auth.session.id, stepUpAt: su.toISOString(), stepUpMethod: sess?.stepUpMethod ?? null, mfaVerifiedAt: auth.session.mfaVerifiedAt?.toISOString() ?? null }, consentIds: a.consentIds ?? [] } });
            await tx.generatedDocument.update({ where: { id: gd.id }, data: { status: 'SIGNED' } });
            return s;
        });
        await this.audit.record({ event: 'AGREEMENT_SIGNED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'generated_document', resourceId: gd.id, action: 'SIGN', details: { type: gd.type, sha256: gd.contentSha256, method: a.method } });
        return sig;
    }
    // ------------------- template governance -------------------
    listTemplates(q) {
        return this.prisma.documentTemplate.findMany({ where: { ...(q.type ? { type: q.type } : {}), ...(q.country ? { country: q.country } : {}), ...(q.status ? { status: q.status } : {}) }, orderBy: [{ key: 'asc' }, { version: 'desc' }], select: { id: true, key: true, type: true, country: true, region: true, productCategory: true, language: true, version: true, status: true, legalReviewRef: true, approvedAt: true, effectiveFrom: true } });
    }
    getTemplate(id) { return this.prisma.documentTemplate.findUniqueOrThrow({ where: { id } }); }
    async saveDraft(auth, meta, d) {
        if (!shared_1.DOCUMENT_TEMPLATE_TYPES.includes(d.type))
            throw new http_1.DomainError('UNKNOWN_TYPE', 'Unknown template type', 422);
        try {
            hb.precompile(d.content);
        }
        catch (e) {
            throw new http_1.DomainError('TEMPLATE_SYNTAX', `Template syntax error: ${e.message}`, 422);
        }
        const last = await this.prisma.documentTemplate.findFirst({ where: { key: d.key, country: d.country ?? null, language: d.language }, orderBy: { version: 'desc' } });
        const t = await this.prisma.documentTemplate.create({ data: { key: d.key, type: d.type, country: d.country, region: d.region, productCategory: d.productCategory, language: d.language, version: (last?.version ?? 0) + 1, content: d.content, requiredVariables: d.requiredVariables ?? [], effectiveFrom: d.effectiveFrom ? new Date(d.effectiveFrom) : null, createdBy: auth.user.id } });
        await this.audit.record({ event: 'TEMPLATE_DRAFTED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: t.id, action: 'CREATE', details: { key: d.key, version: t.version } });
        return t;
    }
    async approve(auth, meta, id, legalReviewRef) {
        const t = await this.prisma.documentTemplate.findUnique({ where: { id } });
        if (!t)
            throw (0, http_1.notFound)('Template');
        if (t.createdBy === auth.user.id)
            throw (0, http_1.forbidden)('A different person must approve this template', 'FOUR_EYES');
        if (!legalReviewRef)
            throw new http_1.DomainError('LEGAL_REVIEW_REQUIRED', 'Record the legal review reference', 422);
        await this.prisma.documentTemplate.updateMany({ where: { key: t.key, country: t.country, language: t.language, status: 'APPROVED', id: { not: id } }, data: { status: 'RETIRED' } });
        const u = await this.prisma.documentTemplate.update({ where: { id }, data: { status: 'APPROVED', legalReviewRef, approvedBy: auth.user.id, approvedAt: new Date() } });
        await this.audit.record({ event: 'TEMPLATE_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: id, action: 'DECIDE', details: { legalReviewRef } });
        return u;
    }
    async preview(id, vars) {
        const t = await this.getTemplate(id);
        return { markdown: this.render({ content: t.content, requiredVariables: [] }, { ...(await this.lenderVars(t.country ?? 'XX')), ...vars }) };
    }
    async customerDocuments(customerId) {
        return this.prisma.generatedDocument.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, reference: true, type: true, status: true, presentedAt: true, applicationId: true, loanId: true, storedDocumentId: true, signatures: { select: { signedAt: true, method: true } } }, take: 100 });
    }
    async contentFor(auth, id) {
        const gd = await this.prisma.generatedDocument.findFirst({ where: { id, customerId: auth.customerId } });
        if (!gd)
            throw (0, http_1.notFound)('Document');
        const tpl = await this.prisma.documentTemplate.findUniqueOrThrow({ where: { id: gd.templateId } });
        const md = this.render({ content: tpl.content, requiredVariables: [] }, { ...(await this.lenderVars(gd.variables?.country ?? 'XX')), ...gd.variables });
        if ((0, envelope_1.sha256Hex)(md) !== gd.contentSha256)
            throw new http_1.DomainError('CONTENT_MISMATCH', 'Document content could not be reproduced exactly', 500);
        return { id: gd.id, type: gd.type, status: gd.status, reference: gd.reference, markdown: md, acknowledgedAt: gd.acknowledgedAt };
    }
};
exports.AgreementsService = AgreementsService;
exports.AgreementsService = AgreementsService = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, document_service_1.DocumentService, Object])
], AgreementsService);
//# sourceMappingURL=agreements.service.js.map