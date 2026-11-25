import { Inject, Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { formatMoney } from '@lending/engine';
import { DOCUMENT_TEMPLATE_TYPES } from '@lending/shared';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { sha256Hex, referenceCode } from '../../infrastructure/encryption/envelope';
import { AuditService } from '../audit/audit.service';
import { DocumentService } from '../documents/document.service';
import { DomainError, forbidden, notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';
import { markdownToPdf } from './pdf';

const hb = Handlebars.create();
hb.registerHelper('money', (minor: number | string, cur: string) => formatMoney(Number(minor), cur));
hb.registerHelper('pct', (v: number | string, dp = 2) => `${Number(v).toFixed(typeof dp === 'number' ? dp : 2)}%`);
hb.registerHelper('date', (iso: string) => (iso ? new Date(iso + (iso.length === 10 ? 'T00:00:00Z' : '')).toISOString().slice(0, 10) : ''));
hb.registerHelper('upper', (s: string) => String(s ?? '').toUpperCase());

export interface RenderScope { country: string; region?: string | null; language: string; category?: string | null }

@Injectable()
export class AgreementsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly docs: DocumentService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  /** Resolves the APPROVED, currently-effective template. Unapproved legal text is NEVER presented to a customer. */
  async resolveTemplate(typeOrKey: string, s: RenderScope) {
    const today = new Date();
    const cands = await this.prisma.documentTemplate.findMany({
      where: { status: 'APPROVED', OR: [{ type: typeOrKey }, { key: typeOrKey }], AND: [{ OR: [{ country: s.country }, { country: null }] }, { OR: [{ region: s.region ?? null }, { region: null }] }, { OR: [{ productCategory: (s.category as any) ?? null }, { productCategory: null }] }, { OR: [{ language: s.language }, { language: 'en' }] }, { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: today } }] }, { OR: [{ effectiveTo: null }, { effectiveTo: { gte: today } }] }] },
    });
    const score = (t: (typeof cands)[number]) => (t.country === s.country ? 8 : 0) + (t.region && t.region === s.region ? 4 : 0) + (t.productCategory === s.category ? 2 : 0) + (t.language === s.language ? 1 : 0);
    const best = cands.sort((a, b) => score(b) - score(a) || b.version - a.version)[0];
    if (!best) throw new DomainError('NO_APPROVED_TEMPLATE', `No approved ${typeOrKey} template for ${s.country}. Legal must approve one before this can be shown.`, 422);
    return best;
  }

  /** Customer-facing lender details (public website, generated documents). Only authorisations marked "display publicly" in Admin are ever included. */
  async lenderVars(country: string) {
    const entity = await this.prisma.legalEntity.findFirst({ where: { country, active: true }, include: { authorizations: { where: { verifiedAt: { not: null }, displayPublicly: true, OR: [{ validTo: null }, { validTo: { gt: new Date() } }] } } } });
    return { lenderName: entity?.name ?? this.cfg.COMPANY_LEGAL_NAME, lenderRegistration: entity?.registrationNumber ?? this.cfg.COMPANY_REGISTRATION_INFO, authorizations: (entity?.authorizations ?? []).map((a) => ({ authority: a.authority, type: a.type, reference: a.reference })), supportEmail: this.cfg.SUPPORT_EMAIL, dpoEmail: this.cfg.DPO_EMAIL };
  }

  render(tpl: { content: string; requiredVariables: string[] }, vars: Record<string, unknown>) {
    const missing = tpl.requiredVariables.filter((v) => vars[v] === undefined || vars[v] === null);
    if (missing.length) throw new DomainError('TEMPLATE_VARIABLES_MISSING', 'Cannot generate document: missing data', 500, { missing });
    return hb.compile(tpl.content, { strict: false, noEscape: true })(vars);
  }

  /** Render → PDF → encrypted storage → immutable record with content hash. */
  async generate(a: { type: string; scope: RenderScope; vars: Record<string, unknown>; customerId: string; applicationId?: string; loanId?: string; uploadedBy: string; title: string }) {
    const tpl = await this.resolveTemplate(a.type, a.scope);
    const md = this.render(tpl, { ...(await this.lenderVars(a.scope.country)), ...a.vars });
    const pdf = await markdownToPdf(md, { title: a.title, footer: `${a.title} · generated ${new Date().toISOString().slice(0, 10)} · template v${tpl.version}` });
    const storedId = await this.docs.storeGenerated({ ownerCustomerId: a.customerId, kind: a.type === 'LOAN_AGREEMENT' || a.type === 'LOAN_OFFER_LETTER' ? 'SIGNED_AGREEMENT' : 'OTHER', title: a.title, content: pdf, mime: 'application/pdf', country: a.scope.country, applicationId: a.applicationId, loanId: a.loanId, uploadedBy: a.uploadedBy });
    const gd = await this.prisma.generatedDocument.create({ data: { reference: referenceCode('DOC'), type: a.type, templateId: tpl.id, templateVersion: tpl.version, customerId: a.customerId, applicationId: a.applicationId, loanId: a.loanId, language: tpl.language, storedDocumentId: storedId, contentSha256: sha256Hex(md), variables: this.safeVars(a.vars) as any } });
    return { generated: gd, markdown: md };
  }
  private safeVars(v: Record<string, unknown>) { return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'bigint' ? x.toString() : x))); }

  async markPresented(auth: AuthContext, id: string) {
    const gd = await this.prisma.generatedDocument.findFirst({ where: { id, customerId: auth.customerId } });
    if (!gd) throw notFound('Document');
    return this.prisma.generatedDocument.update({ where: { id }, data: { acknowledgedAt: new Date() } });
  }

  /**
   * Electronic signature. Requires a RECENT STEP-UP (MFA/passkey/OTP). Evidence captured: session, step-up method/time, IP, UA,
   * the SHA-256 of the exact content signed, template version, and the consents given. The record is append-only.
   */
  async sign(auth: AuthContext, meta: RequestMeta, a: { generatedDocumentId: string; method: string; consentIds?: string[] }) {
    const gd = await this.prisma.generatedDocument.findFirst({ where: { id: a.generatedDocumentId, customerId: auth.customerId } });
    if (!gd) throw notFound('Document');
    if (gd.status !== 'PRESENTED') throw new DomainError('NOT_SIGNABLE', 'This document can no longer be signed', 409);
    if (!gd.acknowledgedAt) throw new DomainError('NOT_ACKNOWLEDGED', 'Please read the document before signing', 422);
    const su = auth.session.stepUpAt;
    if (!su || Date.now() - su.getTime() > this.cfg.STEP_UP_MAX_AGE_SEC * 1000) throw new DomainError('STEP_UP_REQUIRED', 'Please confirm it is you to sign', 403);
    const sess = await this.prisma.session.findUnique({ where: { id: auth.session.id } });
    const sig = await this.prisma.$transaction(async (tx) => {
      const s = await tx.agreementSignature.create({ data: { generatedDocumentId: gd.id, signerUserId: auth.user.id, method: a.method, documentSha256: gd.contentSha256, documentVersion: gd.templateVersion, ip: meta.ip, userAgent: meta.userAgent, authEvidence: { sessionId: auth.session.id, stepUpAt: su.toISOString(), stepUpMethod: sess?.stepUpMethod ?? null, mfaVerifiedAt: auth.session.mfaVerifiedAt?.toISOString() ?? null } as any, consentIds: a.consentIds ?? [] } });
      await tx.generatedDocument.update({ where: { id: gd.id }, data: { status: 'SIGNED' } });
      return s;
    });
    await this.audit.record({ event: 'AGREEMENT_SIGNED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'generated_document', resourceId: gd.id, action: 'SIGN', details: { type: gd.type, sha256: gd.contentSha256, method: a.method } });
    return sig;
  }

  // ------------------- template governance -------------------
  listTemplates(q: { type?: string; country?: string; status?: string }) {
    return this.prisma.documentTemplate.findMany({ where: { ...(q.type ? { type: q.type } : {}), ...(q.country ? { country: q.country } : {}), ...(q.status ? { status: q.status as any } : {}) }, orderBy: [{ key: 'asc' }, { version: 'desc' }], select: { id: true, key: true, type: true, country: true, region: true, productCategory: true, language: true, version: true, status: true, legalReviewRef: true, approvedAt: true, effectiveFrom: true } });
  }
  getTemplate(id: string) { return this.prisma.documentTemplate.findUniqueOrThrow({ where: { id } }); }
  async saveDraft(auth: AuthContext, meta: RequestMeta, d: { key: string; type: string; country?: string; region?: string; productCategory?: string; language: string; content: string; requiredVariables?: string[]; effectiveFrom?: string }) {
    if (!(DOCUMENT_TEMPLATE_TYPES as readonly string[]).includes(d.type)) throw new DomainError('UNKNOWN_TYPE', 'Unknown template type', 422);
    try { hb.precompile(d.content); } catch (e) { throw new DomainError('TEMPLATE_SYNTAX', `Template syntax error: ${(e as Error).message}`, 422); }
    const last = await this.prisma.documentTemplate.findFirst({ where: { key: d.key, country: d.country ?? null, language: d.language }, orderBy: { version: 'desc' } });
    const t = await this.prisma.documentTemplate.create({ data: { key: d.key, type: d.type, country: d.country, region: d.region, productCategory: d.productCategory as any, language: d.language, version: (last?.version ?? 0) + 1, content: d.content, requiredVariables: d.requiredVariables ?? [], effectiveFrom: d.effectiveFrom ? new Date(d.effectiveFrom) : null, createdBy: auth.user.id } });
    await this.audit.record({ event: 'TEMPLATE_DRAFTED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: t.id, action: 'CREATE', details: { key: d.key, version: t.version } });
    return t;
  }
  /**
   * Edit a template.
   *  - DRAFT / IN_REVIEW: edited in place; an IN_REVIEW template goes back to DRAFT so the reviewer sees the new text.
   *  - APPROVED / RETIRED: NEVER changed in place — signed agreements re-render from the exact approved text and must keep matching their hash.
   *    The edit is saved as a NEW draft version instead (returned with `newVersion: true`), which then goes through approval again.
   */
  async updateTemplate(auth: AuthContext, meta: RequestMeta, id: string, d: { content?: string; requiredVariables?: string[]; effectiveFrom?: string | null; productCategory?: string | null; region?: string | null }) {
    const t = await this.prisma.documentTemplate.findUnique({ where: { id } });
    if (!t) throw notFound('Template');
    if (d.content !== undefined) { try { hb.precompile(d.content); } catch (e) { throw new DomainError('TEMPLATE_SYNTAX', `Template syntax error: ${(e as Error).message}`, 422); } }
    if (t.status === 'DRAFT' || t.status === 'IN_REVIEW') {
      const u = await this.prisma.documentTemplate.update({ where: { id }, data: { ...(d.content !== undefined ? { content: d.content } : {}), ...(d.requiredVariables ? { requiredVariables: d.requiredVariables } : {}), ...(d.effectiveFrom !== undefined ? { effectiveFrom: d.effectiveFrom ? new Date(d.effectiveFrom) : null } : {}), ...(d.productCategory !== undefined ? { productCategory: d.productCategory as any } : {}), ...(d.region !== undefined ? { region: d.region } : {}), status: 'DRAFT' } });
      await this.audit.record({ event: 'TEMPLATE_EDITED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: id, action: 'UPDATE', details: { key: t.key, version: t.version } });
      return { ...u, newVersion: false };
    }
    const last = await this.prisma.documentTemplate.findFirst({ where: { key: t.key, country: t.country, language: t.language }, orderBy: { version: 'desc' } });
    const n = await this.prisma.documentTemplate.create({ data: { key: t.key, type: t.type, country: t.country, region: d.region !== undefined ? d.region : t.region, productCategory: (d.productCategory !== undefined ? d.productCategory : t.productCategory) as any, language: t.language, version: (last?.version ?? t.version) + 1, content: d.content ?? t.content, requiredVariables: d.requiredVariables ?? t.requiredVariables, effectiveFrom: d.effectiveFrom ? new Date(d.effectiveFrom) : null, createdBy: auth.user.id } });
    await this.audit.record({ event: 'TEMPLATE_NEW_VERSION_FROM_EDIT', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: n.id, action: 'CREATE', details: { key: t.key, from: t.version, to: n.version } });
    return { ...n, newVersion: true };
  }
  async retireTemplate(auth: AuthContext, meta: RequestMeta, id: string) {
    const t = await this.prisma.documentTemplate.findUnique({ where: { id } });
    if (!t) throw notFound('Template');
    await this.prisma.documentTemplate.update({ where: { id }, data: { status: 'RETIRED' } });
    await this.audit.record({ event: 'TEMPLATE_RETIRED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: id, action: 'UPDATE', details: { key: t.key, version: t.version } });
    return { ok: true };
  }
  /** Permanently delete a template version. Refused while it is live (APPROVED) or once any customer document was generated from it. */
  async deleteTemplate(auth: AuthContext, meta: RequestMeta, id: string) {
    const t = await this.prisma.documentTemplate.findUnique({ where: { id } });
    if (!t) throw notFound('Template');
    if (t.status === 'APPROVED') throw new DomainError('TEMPLATE_LIVE', 'This template is live. Retire it first, then delete it.', 409);
    const used = await this.prisma.generatedDocument.count({ where: { templateId: id } });
    if (used) { if (t.status !== 'RETIRED') await this.prisma.documentTemplate.update({ where: { id }, data: { status: 'RETIRED' } }); throw new DomainError('TEMPLATE_IN_USE', `${used} customer document(s) were generated from this version, so it must be kept as a legal record. It has been retired instead.`, 409); }
    await this.prisma.documentTemplate.delete({ where: { id } });
    await this.audit.record({ event: 'TEMPLATE_DELETED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: id, action: 'DELETE', details: { key: t.key, version: t.version, status: t.status } });
    return { ok: true };
  }
  async approve(auth: AuthContext, meta: RequestMeta, id: string, legalReviewRef: string) {
    const t = await this.prisma.documentTemplate.findUnique({ where: { id } });
    if (!t) throw notFound('Template');
    if (t.createdBy === auth.user.id) throw forbidden('A different person must approve this template', 'FOUR_EYES');
    if (!legalReviewRef) throw new DomainError('LEGAL_REVIEW_REQUIRED', 'Record the legal review reference', 422);
    await this.prisma.documentTemplate.updateMany({ where: { key: t.key, country: t.country, language: t.language, status: 'APPROVED', id: { not: id } }, data: { status: 'RETIRED' } });
    const u = await this.prisma.documentTemplate.update({ where: { id }, data: { status: 'APPROVED', legalReviewRef, approvedBy: auth.user.id, approvedAt: new Date() } });
    await this.audit.record({ event: 'TEMPLATE_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'document_template', resourceId: id, action: 'DECIDE', details: { legalReviewRef } });
    return u;
  }
  async preview(id: string, vars: Record<string, unknown>) {
    const t = await this.getTemplate(id);
    return { markdown: this.render({ content: t.content, requiredVariables: [] }, { ...(await this.lenderVars(t.country ?? 'XX')), ...vars }) };
  }
  async customerDocuments(customerId: string) {
    return this.prisma.generatedDocument.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, reference: true, type: true, status: true, presentedAt: true, applicationId: true, loanId: true, storedDocumentId: true, signatures: { select: { signedAt: true, method: true } } }, take: 100 });
  }
  async contentFor(auth: AuthContext, id: string) {
    const gd = await this.prisma.generatedDocument.findFirst({ where: { id, customerId: auth.customerId } });
    if (!gd) throw notFound('Document');
    const tpl = await this.prisma.documentTemplate.findUniqueOrThrow({ where: { id: gd.templateId } });
    const md = this.render({ content: tpl.content, requiredVariables: [] }, { ...(await this.lenderVars((gd.variables as any)?.country ?? 'XX')), ...(gd.variables as any) });
    if (sha256Hex(md) !== gd.contentSha256) throw new DomainError('CONTENT_MISMATCH', 'Document content could not be reproduced exactly', 500);
    return { id: gd.id, type: gd.type, status: gd.status, reference: gd.reference, markdown: md, acknowledgedAt: gd.acknowledgedAt };
  }
}