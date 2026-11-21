import { Inject, Injectable } from '@nestjs/common';
import { COUNTRY_BY_CODE } from '@lending/shared';
import { identityConfidence, inspectIdentityDocument, parseMrz, nameSimilarity, IdentitySignals } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { NotificationService } from '../notifications/notification.service';
import { IDENTITY_SOURCE, IdentitySourcePort } from '../../integrations/adapters';
import { DomainError, forbidden, notFound, today } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

/**
 * Identity verification.
 *   DOCUMENT INSPECTION (is the document well-formed, unexpired, consistent, unaltered?)  ≠
 *   AUTHORITATIVE VERIFICATION (does an authoritative source confirm this person/identity?).
 * Auto-VERIFIED requires an authoritative MATCH. Markets that require an authoritative source can never be satisfied by manual review alone.
 */
@Injectable()
export class VerificationService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly compliance: ComplianceService, private readonly notify: NotificationService, @Inject(IDENTITY_SOURCE) private readonly source: IdentitySourcePort) {}

  private async ev(caseId: string, kind: string, actorType: string, actorId: string | null, detail?: unknown) {
    await this.prisma.verificationEvent.create({ data: { caseId, kind, actorType, actorId, detail: detail as any } });
  }

  async startIdentity(applicationId: string): Promise<{ caseId: string; status: string; confidence: number }> {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: { include: { user: true } }, product: true } });
    const cust = app.customer;
    const answers = await this.prisma.applicationAnswer.findMany({ where: { applicationId, stepKey: { in: ['IDENTITY'] } } });
    const idAnswer = (answers[0]?.data ?? {}) as any;
    // the PRIMARY document is the one saved on the identity step (a second document creates its own record, which must not be mistaken for it)
    const idRec = (idAnswer.identityRecordId ? await this.prisma.identityRecord.findUnique({ where: { id: idAnswer.identityRecordId } }) : null) ?? (await this.prisma.identityRecord.findFirst({ where: { customerId: cust.id }, orderBy: { createdAt: 'desc' } }));
    const profile = await this.compliance.activeProfile(app.country, app.region, app.product.category);
    return this.runIdentity(app, cust, idRec, idAnswer, profile);
  }

  private async runIdentity(app: any, cust: any, idRec: any, idAnswer: any, profile: any) {
    const c = COUNTRY_BY_CODE[app.country];
    const rules = (profile?.identificationRules ?? {}) as { requireAuthoritativeSource?: boolean; minValidityDays?: number; minNameSimilarity?: number; requireLiveness?: boolean };
    const vcase = await this.prisma.verificationCase.create({ data: { reference: referenceCode('VER'), customerId: cust.id, applicationId: app.id, type: 'IDENTITY', country: app.country, status: 'PENDING', source: 'DOCUMENT_INSPECTION', evidenceDocumentIds: [...new Set([idAnswer.frontDocumentId, idAnswer.backDocumentId, idAnswer.secondDocument?.frontDocumentId, idAnswer.secondDocument?.backDocumentId, idAnswer.selfieDocumentId, idAnswer.livenessVideoDocumentId, ...(idAnswer.livenessFrameDocumentIds ?? [])].filter(Boolean))] as string[] } });
    await this.ev(vcase.id, 'CASE_OPENED', 'SYSTEM', null);

    // ---- 1. document inspection (uses MRZ when provided; otherwise forces manual review because no extraction is available)
    const mrz = idAnswer.mrzLines ? parseMrz(idAnswer.mrzLines) : null;
    const dob = cust.dateOfBirth ? cust.dateOfBirth.toISOString().slice(0, 10) : '';
    const inspection = inspectIdentityDocument(
      { documentType: idRec?.documentType ?? 'UNKNOWN', issuingCountry: idRec?.issuingCountry ?? app.country, expiryDate: idRec?.expiryDate?.toISOString().slice(0, 10), mrzLines: idAnswer.mrzLines,
        extractedFirstName: mrz?.givenNames, extractedLastName: mrz?.surname, extractedDateOfBirth: mrz?.dateOfBirth ?? undefined },
      { firstName: cust.legalFirstName ?? '', lastName: cust.legalLastName ?? '', dateOfBirth: dob, residenceCountry: app.country },
      { acceptedTypes: c?.idDocuments ?? [], minValidityDaysRemaining: rules.minValidityDays ?? 30, minNameSimilarity: rules.minNameSimilarity ?? 0.9, minAgeYears: profile?.minCustomerAge ?? 18 }, today());
    const extractionDone = !!mrz;
    await this.ev(vcase.id, 'DOCUMENT_INSPECTION', 'SYSTEM', null, { result: inspection.result, authoritative: false, extractionDone, checks: inspection.checks.map((k) => ({ key: k.key, passed: k.passed, severity: k.severity })) });

    // ---- 2. authoritative source
    let authoritative: IdentitySignals['authoritativeSource'] = 'NOT_RUN';
    let authRef: string | undefined;
    try {
      const r = await this.source.verify({ country: app.country, firstName: cust.legalFirstName ?? '', lastName: cust.legalLastName ?? '', dateOfBirth: dob, documentType: idRec?.documentType ?? '', documentNumberLast4: idRec?.documentNumberMask?.slice(-4) });
      authoritative = r.result; authRef = r.reference;
      await this.ev(vcase.id, 'AUTHORITATIVE_CHECK', 'SYSTEM', null, { result: r.result, reference: r.reference, source: r.source, simulated: r.simulated });
    } catch (e) { authoritative = 'UNAVAILABLE'; await this.ev(vcase.id, 'AUTHORITATIVE_CHECK_ERROR', 'SYSTEM', null, { error: (e as Error).message }); }

    // ---- 3. liveness (selfie ↔ document photo comparison is performed by an IDV officer unless a liveness provider is configured)
    const liveness: IdentitySignals['liveness'] = idAnswer.selfieDocumentId ? 'REVIEW' : rules.requireLiveness ? 'NOT_RUN' : 'NOT_RUN';

    const signals: IdentitySignals = {
      documentInspection: !extractionDone && inspection.result === 'PASS' ? 'REVIEW' : inspection.result, authoritativeSource: authoritative,
      nameMatch: inspection.nameSimilarity ?? (mrz ? nameSimilarity(`${mrz.givenNames} ${mrz.surname}`, `${cust.legalFirstName} ${cust.legalLastName}`) : undefined), dobMatch: inspection.dobMatches,
      liveness, address: 'PENDING', emailVerified: !!cust.user.emailVerifiedAt, phoneVerified: !!cust.user.phoneVerifiedAt, knownDevice: false,
    };
    const conf = identityConfidence(signals);
    await this.prisma.scoreResult.create({ data: { applicationId: app.id, customerId: cust.id, kind: 'IDENTITY_CONFIDENCE', score: conf.score, band: conf.level, components: conf.components as any, reasons: { blockers: conf.blockers } as any } });

    // ---- 4. outcome
    let status: 'VERIFIED' | 'REJECTED' | 'REQUIRES_MANUAL_REVIEW' = 'REQUIRES_MANUAL_REVIEW';
    let source: 'AUTHORITATIVE_SOURCE' | 'DOCUMENT_INSPECTION' = 'DOCUMENT_INSPECTION';
    if (conf.blockers.length && (authoritative === 'NO_MATCH' || inspection.result === 'FAIL')) status = 'REQUIRES_MANUAL_REVIEW'; // never auto-reject on identity — a human decides
    else if (authoritative === 'MATCH' && inspection.result === 'PASS' && extractionDone && conf.level === 'HIGH' && liveness !== 'REVIEW') { status = 'VERIFIED'; source = 'AUTHORITATIVE_SOURCE'; }
    const upd = await this.prisma.verificationCase.update({ where: { id: vcase.id }, data: { status, source, identityConfidence: conf.score, evidence: { inspection: inspection.result, authoritative, authRef, extractionDone, liveness, secondDocument: idAnswer.secondDocument?.documentType ?? null, singleDocumentWaived: !!idAnswer.singleDocumentWaived, requireAuthoritative: !!rules.requireAuthoritativeSource } as any, decidedAt: status === 'VERIFIED' ? new Date() : null, expiresAt: status === 'VERIFIED' ? new Date(Date.now() + 365 * 86_400_000) : null } });
    await this.prisma.customerProfile.update({ where: { id: cust.id }, data: { identityStatus: status } });
    await this.ev(vcase.id, 'OUTCOME', 'SYSTEM', null, { status, confidence: conf });
    await this.audit.record({ event: 'IDENTITY_VERIFICATION_RUN', actorType: 'SYSTEM', customerId: cust.id, resource: 'verification_case', resourceId: vcase.id, action: 'DECIDE', details: { status, confidence: conf.score, authoritative } });
    return { caseId: upd.id, status, confidence: conf.score };
  }

  queue(q: { status?: string; type?: string; take: number; skip: number }) {
    return this.prisma.verificationCase.findMany({ where: { status: (q.status as any) ?? 'REQUIRES_MANUAL_REVIEW', ...(q.type ? { type: q.type as any } : {}) }, orderBy: { createdAt: 'asc' }, take: q.take, skip: q.skip });
  }
  async detail(auth: AuthContext, meta: RequestMeta, id: string) {
    const c = await this.prisma.verificationCase.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } });
    if (!c) throw notFound('Verification case');
    this.policy.assert(auth, 'verification:read', { country: c.country });
    await this.audit.record({ event: 'VERIFICATION_CASE_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'verification_case', resourceId: id, action: 'VIEW' });
    return c;
  }

  async decide(auth: AuthContext, meta: RequestMeta, id: string, decision: 'VERIFIED' | 'REJECTED', notes: string) {
    const c = await this.prisma.verificationCase.findUnique({ where: { id } });
    if (!c) throw notFound('Verification case');
    this.policy.assert(auth, 'verification:decide', { country: c.country });
    if (c.status !== 'REQUIRES_MANUAL_REVIEW' && c.status !== 'PENDING') throw new DomainError('INVALID_STATE', 'This case is already decided', 409);
    if (notes.length < 10) throw new DomainError('RATIONALE_REQUIRED', 'Record your rationale', 422);
    const ev = (c.evidence ?? {}) as any;
    if (decision === 'VERIFIED' && ev.requireAuthoritative && ev.authoritative !== 'MATCH') throw new DomainError('AUTHORITATIVE_REQUIRED', 'This market requires an authoritative-source match; manual review alone cannot verify identity.', 422);
    await this.prisma.verificationCase.update({ where: { id }, data: { status: decision, source: decision === 'VERIFIED' ? 'MANUAL_REVIEW' : c.source, reviewerId: auth.user.id, decidedAt: new Date(), rejectionReason: decision === 'REJECTED' ? notes : null, expiresAt: decision === 'VERIFIED' ? new Date(Date.now() + 365 * 86_400_000) : null } });
    await this.prisma.customerProfile.update({ where: { id: c.customerId }, data: { identityStatus: decision } });
    await this.ev(id, 'MANUAL_DECISION', 'STAFF', auth.user.id, { decision, notes });
    await this.audit.record({ event: 'IDENTITY_MANUAL_DECISION', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'verification_case', resourceId: id, action: 'DECIDE', details: { decision } });
    const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: c.customerId } });
    await this.notify.send({ event: 'IDENTITY_VERIFICATION_RESULT', userId: u.userId });
    if (c.applicationId) await this.afterDecision(c.applicationId);
  }

  async afterDecision(applicationId: string) {
    const app = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (app && app.status === 'AWAITING_VERIFICATION') await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'UNDER_REVIEW' } });
  }

  // address verification: proof-of-address document reviewed by an IDV officer
  async decideAddress(auth: AuthContext, meta: RequestMeta, customerId: string, decision: 'VERIFIED' | 'REJECTED', notes: string) {
    this.policy.assert(auth, 'verification:decide');
    await this.prisma.customerProfile.update({ where: { id: customerId }, data: { addressStatus: decision } });
    await this.prisma.address.updateMany({ where: { customerId, isCurrent: true, kind: 'RESIDENTIAL' }, data: { verificationStatus: decision } });
    await this.audit.record({ event: 'ADDRESS_DECISION', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'DECIDE', details: { decision, notes } });
  }
}