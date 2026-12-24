import { Injectable, Logger } from '@nestjs/common';
import { COUNTRY_BY_CODE } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { VaultService } from '../../infrastructure/encryption/vault.service';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { DocumentService } from '../documents/document.service';
import { NotificationService } from '../notifications/notification.service';
import { SessionService } from '../authentication/session.service';
import { DomainError, notFound, num } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

const ACTIVE_LOAN = ['PENDING_ACTIVATION', 'CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW', 'CHARGED_OFF'];

/**
 * Privacy engineering: consent ledger, data-subject requests with country SLA clocks, retention & erasure (including cryptographic
 * erasure of vault identifiers), legal holds, breach register with regulator deadlines, cross-border transfer register.
 * Erasure never overrides statutory retention duties or legal holds: the outcome is then RESTRICTION of processing, with reasons.
 */
@Injectable()
export class PrivacyService {
  private readonly log = new Logger('Privacy');
  constructor(private readonly prisma: PrismaService, private readonly vault: VaultService, private readonly storage: ObjectStorage, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly twoPerson: TwoPersonService, private readonly docs: DocumentService, private readonly notify: NotificationService, private readonly sessions: SessionService) {}

  // ---------------------------------------------------------------- consent
  async setConsent(customerId: string, meta: RequestMeta, d: { purpose: string; granted: boolean; noticeVersionId?: string }) {
    if (d.granted) {
      const c = await this.prisma.consentRecord.create({ data: { customerId, purpose: d.purpose, granted: true, noticeVersionId: d.noticeVersionId, ip: meta.ip, evidence: { userAgent: meta.userAgent } as any } });
      await this.audit.record({ event: 'CONSENT_GRANTED', actorType: 'CUSTOMER', customerId, resource: 'consent', resourceId: c.id, action: 'CREATE', ip: meta.ip, details: { purpose: d.purpose } });
      return c;
    }
    await this.prisma.consentRecord.updateMany({ where: { customerId, purpose: d.purpose, granted: true, withdrawnAt: null }, data: { withdrawnAt: new Date() } });
    const c = await this.prisma.consentRecord.create({ data: { customerId, purpose: d.purpose, granted: false, noticeVersionId: d.noticeVersionId, ip: meta.ip } });
    await this.audit.record({ event: 'CONSENT_WITHDRAWN', actorType: 'CUSTOMER', customerId, resource: 'consent', resourceId: c.id, action: 'UPDATE', ip: meta.ip, details: { purpose: d.purpose } });
    if (d.purpose === 'CREDIT_REPORT_ACCESS') await this.prisma.application.updateMany({ where: { customerId, status: { in: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW'] } }, data: { riskFlags: { push: 'CONSENT_WITHDRAWN' } } });
    return c;
  }
  async myConsents(customerId: string) {
    const rows = await this.prisma.consentRecord.findMany({ where: { customerId }, orderBy: { grantedAt: 'desc' } });
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.purpose)) latest.set(r.purpose, r);
    return { current: [...latest.values()].map((r) => ({ id: r.id, purpose: r.purpose, granted: r.granted && !r.withdrawnAt, at: r.grantedAt })), history: rows };
  }
  latestNotice(country: string, language: string) {
    return this.prisma.privacyNotice.findFirst({ where: { country, language: { in: [language, 'en'] }, status: 'APPROVED' }, orderBy: [{ version: 'desc' }] });
  }

  // ---------------------------------------------------------------- DSR
  async submitDsr(customerId: string, d: { type: string; details?: string; fields?: string[] }) {
    const cust = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    const country = cust.countryOfResidence ?? 'XX';
    const prof = await this.prisma.complianceProfile.findFirst({ where: { country, status: { in: ['ACTIVE', 'RESTRICTED'] }, dsrResponseDays: { not: null } } });
    const days = prof?.dsrResponseDays ?? COUNTRY_BY_CODE[country]?.dsrResponseDaysDefault ?? 30;
    const r = await this.prisma.dataSubjectRequest.create({ data: { reference: referenceCode('DSR'), customerId, type: d.type, details: d.details, fields: d.fields ?? [], dueAt: new Date(Date.now() + days * 86_400_000), status: 'RECEIVED' } });
    await this.audit.record({ event: 'DSR_RECEIVED', actorType: 'CUSTOMER', customerId, resource: 'dsr', resourceId: r.id, action: 'CREATE', details: { type: d.type, dueDays: days } });
    await this.notify.send({ event: 'DSR_UPDATE', userId: cust.userId, vars: { reference: r.reference } });
    return r;
  }
  myDsrs(customerId: string) { return this.prisma.dataSubjectRequest.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' } }); }
  dsrQueue(overdueOnly = false) { return this.prisma.dataSubjectRequest.findMany({ where: { status: { in: ['RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS'] }, ...(overdueOnly ? { dueAt: { lt: new Date() } } : {}) }, orderBy: { dueAt: 'asc' }, take: 200 }); }

  /** Assemble everything we hold about the person (access / portability). Sensitive identifiers appear only as masks. */
  async buildExport(customerId: string) {
    const [profile, addresses, apps, loans, consents, comms, employment, docs, complaints, identity, bank] = await Promise.all([
      this.prisma.customerProfile.findUnique({ where: { id: customerId }, include: { user: { select: { email: true, phone: true, createdAt: true } } } }),
      this.prisma.address.findMany({ where: { customerId } }),
      this.prisma.application.findMany({ where: { customerId }, include: { answers: true, events: { select: { kind: true, toStatus: true, createdAt: true } } } }),
      this.prisma.loan.findMany({ where: { customerId }, include: { installments: true, payments: { select: { reference: true, amountMinor: true, status: true, createdAt: true } } } }),
      this.prisma.consentRecord.findMany({ where: { customerId } }), this.prisma.communicationLog.findMany({ where: { userId: (await this.prisma.customerProfile.findUnique({ where: { id: customerId } }))?.userId }, select: { event: true, channel: true, status: true, createdAt: true } }),
      this.prisma.employmentRecord.findMany({ where: { customerId } }), this.prisma.document.findMany({ where: { ownerCustomerId: customerId, deletedAt: null }, select: { id: true, kind: true, createdAt: true } }),
      this.prisma.complaint.findMany({ where: { customerId } }), this.prisma.identityRecord.findMany({ where: { customerId }, select: { documentType: true, documentNumberMask: true, identifierType: true, identifierMask: true, expiryDate: true } }), this.prisma.bankAccount.findMany({ where: { customerId }, select: { holderName: true, accountLast4: true, bankName: true, status: true } }),
    ]);
    const decisions = await this.prisma.decision.findMany({ where: { applicationId: { in: apps.map((a) => a.id) } }, select: { applicationId: true, decision: true, automated: true, customerExplanation: true, createdAt: true } });
    return JSON.parse(JSON.stringify({ generatedAt: new Date().toISOString(), profile, addresses, identity, employment, bankAccounts: bank, applications: apps, decisions, loans, consents, communications: comms, documents: docs, complaints }, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)));
  }

  async handleDsr(auth: AuthContext, meta: RequestMeta, id: string, d: { action: 'START_IDENTITY_CHECK' | 'FULFIL' | 'REJECT' | 'EXTEND'; note?: string }) {
    this.policy.assert(auth, 'privacy:manage_dsr');
    const r = await this.prisma.dataSubjectRequest.findUnique({ where: { id } });
    if (!r) throw notFound('Request');
    const cust = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: r.customerId } });
    if (d.action === 'START_IDENTITY_CHECK') await this.prisma.dataSubjectRequest.update({ where: { id }, data: { status: 'IDENTITY_CHECK', handledBy: auth.user.id } });
    else if (d.action === 'EXTEND') {
      if (r.extended) throw new DomainError('ALREADY_EXTENDED', 'The deadline has already been extended once', 422);
      await this.prisma.dataSubjectRequest.update({ where: { id }, data: { extended: true, dueAt: new Date(r.dueAt.getTime() + 60 * 86_400_000), outcome: d.note } });
    } else if (d.action === 'REJECT') {
      await this.prisma.dataSubjectRequest.update({ where: { id }, data: { status: 'REJECTED', rejectionReason: d.note, completedAt: new Date(), handledBy: auth.user.id } });
    } else {
      let outcome = ''; let status: 'COMPLETED' | 'PARTIALLY_COMPLETED' = 'COMPLETED'; let exportDoc: string | undefined;
      if (['ACCESS', 'PORTABILITY'].includes(r.type)) {
        const data = await this.buildExport(r.customerId);
        exportDoc = await this.docs.storeGenerated({ ownerCustomerId: r.customerId, kind: 'OTHER', title: `Data export ${r.reference}`, content: Buffer.from(JSON.stringify(data, null, 2)), mime: 'application/pdf', country: cust.countryOfResidence ?? 'XX', uploadedBy: auth.user.id });
        outcome = 'Export prepared and available in your secure documents.';
      } else if (r.type === 'DELETION') {
        const res = await this.erase(auth, r.customerId, meta);
        status = res.erased ? 'COMPLETED' : 'PARTIALLY_COMPLETED'; outcome = res.erased ? 'Personal data erased.' : `Processing restricted. Not erased because: ${res.blockers.join('; ')}`;
      } else if (r.type === 'RESTRICTION') { await this.prisma.customerProfile.update({ where: { id: r.customerId }, data: { restrictedProcessing: true } }); outcome = 'Processing restricted.'; }
      else if (r.type === 'AUTOMATED_DECISION_REVIEW' || r.type === 'OBJECTION') { await this.prisma.application.updateMany({ where: { customerId: r.customerId, status: { in: ['DRAFT', 'SUBMITTED', 'UNDER_REVIEW'] } }, data: { requestedHumanReview: true } }); outcome = 'A person will review the relevant decisions.'; }
      else outcome = d.note ?? 'Completed';
      await this.prisma.dataSubjectRequest.update({ where: { id }, data: { status, outcome, exportDocumentId: exportDoc, completedAt: new Date(), handledBy: auth.user.id } });
    }
    await this.notify.send({ event: 'DSR_UPDATE', userId: cust.userId, vars: { reference: r.reference } });
    await this.audit.record({ event: 'DSR_HANDLED', ...this.audit.fromAuth(auth, meta), customerId: r.customerId, resource: 'dsr', resourceId: id, action: d.action, details: { type: r.type } });
  }

  // ---------------------------------------------------------------- erasure & retention
  async erasureBlockers(customerId: string): Promise<string[]> {
    const b: string[] = [];
    if (await this.prisma.loan.count({ where: { customerId, status: { in: ACTIVE_LOAN as any } } })) b.push('active or charged-off credit agreement');
    if (await this.prisma.legalHold.count({ where: { customerId, releasedAt: null } })) b.push('legal hold');
    const cust = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    const rp = await this.prisma.retentionPolicy.findMany({ where: { country: cust.countryOfResidence ?? '', active: true, dataCategory: 'LOAN_RECORDS' } });
    for (const p of rp) {
      const closed = await this.prisma.loan.findFirst({ where: { customerId, closedAt: { gt: new Date(Date.now() - p.retentionMonths * 30.4375 * 86_400_000) } } });
      if (closed) b.push(`statutory retention of loan records (${p.retentionMonths} months from closure)`);
    }
    if (await this.prisma.complianceCase.count({ where: { customerId, status: { not: 'CLOSED' } } })) b.push('open compliance case');
    return b;
  }

  /** Erase or restrict. Identifier tokens are crypto-shredded (DEK destroyed), documents deleted, profile anonymised. */
  async erase(auth: AuthContext | null, customerId: string, meta?: RequestMeta) {
    const blockers = await this.erasureBlockers(customerId);
    const cust = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    if (blockers.length) { await this.prisma.customerProfile.update({ where: { id: customerId }, data: { restrictedProcessing: true } }); return { erased: false, blockers }; }
    const actor = { id: auth?.user.id ?? 'system', service: 'privacy.erasure' };
    const ids = await this.prisma.identityRecord.findMany({ where: { customerId } });
    for (const i of ids) { for (const t of [i.identifierToken, i.documentNumberToken]) if (t) await this.vault.destroy(t, actor, 'erasure').catch(() => undefined); }
    const docs = await this.prisma.documentVersion.findMany({ where: { document: { ownerCustomerId: customerId } } });
    for (const v of docs) await this.storage.delete(v.storageKey).catch(() => undefined);
    await this.prisma.$transaction([
      this.prisma.identityRecord.deleteMany({ where: { customerId } }),
      this.prisma.document.updateMany({ where: { ownerCustomerId: customerId }, data: { deletedAt: new Date(), status: 'DELETED' } }),
      this.prisma.bankAccount.updateMany({ where: { customerId }, data: { accountEnc: 'ERASED', routingEnc: null, holderName: 'ERASED', status: 'REVOKED' } }),
      this.prisma.address.deleteMany({ where: { customerId } }),
      this.prisma.customerProfile.update({ where: { id: customerId }, data: { legalFirstName: null, middleName: null, legalLastName: null, previousNames: undefined, dateOfBirth: null, secondaryEmail: null, alternativePhone: null, gender: null, maritalStatus: null, citizenships: [], taxResidencies: [], restrictedProcessing: true } }),
      this.prisma.user.update({ where: { id: cust.userId }, data: { email: `erased+${customerId}@invalid.local`, phone: null, status: 'DISABLED' } }),
      this.prisma.applicationAnswer.deleteMany({ where: { application: { customerId } } }),
    ]);
    await this.sessions.revokeAll(cust.userId, 'ERASED');
    await this.audit.record({ event: 'CUSTOMER_DATA_ERASED', ...(auth ? this.audit.fromAuth(auth, meta) : { actorType: 'SYSTEM' as const }), customerId, resource: 'customer_profile', resourceId: customerId, action: 'DELETE', details: { identifiers: ids.length, documents: docs.length } });
    return { erased: true, blockers: [] };
  }

  /** Scheduled retention: finds customers whose every record category has passed its approved retention period. */
  async runRetention() {
    const policies = await this.prisma.retentionPolicy.findMany({ where: { active: true } });
    let erased = 0, restricted = 0;
    for (const p of policies.filter((x) => x.dataCategory === 'APPLICATION_DECLINED')) {
      const cutoff = new Date(Date.now() - p.retentionMonths * 30.4375 * 86_400_000);
      const apps = await this.prisma.application.findMany({ where: { country: p.country, status: { in: ['DECLINED', 'WITHDRAWN', 'EXPIRED'] }, updatedAt: { lt: cutoff } }, select: { customerId: true }, distinct: ['customerId'], take: 100 });
      for (const { customerId } of apps) {
        const hasOther = await this.prisma.application.count({ where: { customerId, status: { notIn: ['DECLINED', 'WITHDRAWN', 'EXPIRED'] } } }) + await this.prisma.loan.count({ where: { customerId } });
        if (hasOther) continue;
        const r = await this.erase(null, customerId); r.erased ? erased++ : restricted++;
      }
    }
    return { erased, restricted };
  }

  // ---------------------------------------------------------------- legal holds
  async placeHold(auth: AuthContext, meta: RequestMeta, d: { customerId?: string; loanId?: string; reason: string }) {
    this.policy.assert(auth, 'privacy:legal_hold');
    const h = await this.prisma.legalHold.create({ data: { customerId: d.customerId, loanId: d.loanId, reason: d.reason, placedBy: auth.user.id } });
    if (d.customerId) await this.prisma.document.updateMany({ where: { ownerCustomerId: d.customerId }, data: { legalHold: true } });
    await this.audit.record({ event: 'LEGAL_HOLD_PLACED', ...this.audit.fromAuth(auth, meta), customerId: d.customerId, resource: 'legal_hold', resourceId: h.id, action: 'CREATE', reason: d.reason });
    return h;
  }
  async releaseHold(auth: AuthContext, meta: RequestMeta, id: string) {
    this.policy.assert(auth, 'privacy:legal_hold');
    const payload = { holdId: id };
    try { await this.twoPerson.consume(auth.user.id, 'LEGAL_HOLD_RELEASE', 'legal_hold', id, payload); }
    catch (e) { if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e; const r = await this.twoPerson.request(auth, { action: 'LEGAL_HOLD_RELEASE', resourceType: 'legal_hold', resourceId: id, payload }); return { pendingApproval: true, approvalRequestId: r.id }; }
    const h = await this.prisma.legalHold.update({ where: { id }, data: { releasedAt: new Date(), releasedBy: auth.user.id } });
    if (h.customerId && !(await this.prisma.legalHold.count({ where: { customerId: h.customerId, releasedAt: null } }))) await this.prisma.document.updateMany({ where: { ownerCustomerId: h.customerId }, data: { legalHold: false } });
    await this.audit.record({ event: 'LEGAL_HOLD_RELEASED', ...this.audit.fromAuth(auth, meta), resource: 'legal_hold', resourceId: id, action: 'UPDATE' });
    return { pendingApproval: false };
  }
  holds() { return this.prisma.legalHold.findMany({ orderBy: { placedAt: 'desc' }, take: 200 }); }

  // ---------------------------------------------------------------- breaches & transfers
  async reportBreach(auth: AuthContext, meta: RequestMeta, d: { discoveredAt: string; description: string; severity: number; categories: string[]; recordsAffected?: number; countriesAffected: string[] }) {
    this.policy.assert(auth, 'privacy:breach_manage');
    const discovered = new Date(d.discoveredAt);
    // starting-point clocks; counsel confirms each regime (GDPR-like: 72h to the supervisory authority)
    const deadlines = Object.fromEntries(d.countriesAffected.map((c) => [c, COUNTRY_BY_CODE[c]?.gdprLike ? { regulatorBy: new Date(discovered.getTime() + 72 * 3_600_000).toISOString(), basis: '72h from awareness (GDPR-style — confirm)' } : { regulatorBy: null, basis: 'Determine with local counsel' }]));
    const b = await this.prisma.dataBreach.create({ data: { reference: referenceCode('BRC'), discoveredAt: discovered, description: d.description, severity: d.severity, categories: d.categories, recordsAffected: d.recordsAffected, countriesAffected: d.countriesAffected, regulatorDeadlines: deadlines as any, ownerId: auth.user.id } });
    await this.audit.record({ event: 'BREACH_REPORTED', ...this.audit.fromAuth(auth, meta), resource: 'data_breach', resourceId: b.id, action: 'CREATE', details: { severity: d.severity, countries: d.countriesAffected } });
    return b;
  }
  breaches() { return this.prisma.dataBreach.findMany({ orderBy: { discoveredAt: 'desc' }, take: 100 }); }
  async updateBreach(auth: AuthContext, id: string, d: any) { this.policy.assert(auth, 'privacy:breach_manage'); return this.prisma.dataBreach.update({ where: { id }, data: { status: d.status, rootCause: d.rootCause, remediation: d.remediation, regulatorNotifiedAt: d.regulatorNotifiedAt ? new Date(d.regulatorNotifiedAt) : undefined, individualsNotifiedAt: d.individualsNotifiedAt ? new Date(d.individualsNotifiedAt) : undefined, closedAt: d.status === 'CLOSED' ? new Date() : undefined } }); }
  transfers() { return this.prisma.crossBorderTransfer.findMany({ orderBy: { recordedAt: 'desc' } }); }
  addTransfer(auth: AuthContext, d: any) { this.policy.assert(auth, 'privacy:manage_dsr'); return this.prisma.crossBorderTransfer.create({ data: { ...d, approvedBy: auth.user.id } }); }
  retentionPolicies() { return this.prisma.retentionPolicy.findMany({ orderBy: [{ country: 'asc' }, { dataCategory: 'asc' }] }); }
  async upsertRetention(auth: AuthContext, d: { country: string; dataCategory: string; retentionMonths: number; trigger: string; action: string; legalBasis?: string }) {
    this.policy.assert(auth, 'privacy:manage_dsr');
    return this.prisma.retentionPolicy.upsert({ where: { country_dataCategory: { country: d.country, dataCategory: d.dataCategory } }, update: { ...d, approvedBy: auth.user.id }, create: { ...d, approvedBy: auth.user.id } });
  }
}
