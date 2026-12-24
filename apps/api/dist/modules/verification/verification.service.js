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
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const compliance_service_1 = require("../regulatory-config/compliance.service");
const notification_service_1 = require("../notifications/notification.service");
const adapters_1 = require("../../integrations/adapters");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
/**
 * Identity verification.
 *   DOCUMENT INSPECTION (is the document well-formed, unexpired, consistent, unaltered?)  ≠
 *   AUTHORITATIVE VERIFICATION (does an authoritative source confirm this person/identity?).
 * Auto-VERIFIED requires an authoritative MATCH. Markets that require an authoritative source can never be satisfied by manual review alone.
 */
let VerificationService = class VerificationService {
    prisma;
    audit;
    policy;
    compliance;
    notify;
    source;
    constructor(prisma, audit, policy, compliance, notify, source) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.compliance = compliance;
        this.notify = notify;
        this.source = source;
    }
    async ev(caseId, kind, actorType, actorId, detail) {
        await this.prisma.verificationEvent.create({ data: { caseId, kind, actorType, actorId, detail: detail } });
    }
    async startIdentity(applicationId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: { include: { user: true } }, product: true } });
        const cust = app.customer;
        const idRec = await this.prisma.identityRecord.findFirst({ where: { customerId: cust.id }, orderBy: { createdAt: 'desc' } });
        const answers = await this.prisma.applicationAnswer.findMany({ where: { applicationId, stepKey: { in: ['IDENTITY'] } } });
        const idAnswer = (answers[0]?.data ?? {});
        const profile = await this.compliance.activeProfile(app.country, app.region, app.product.category);
        return this.runIdentity(app, cust, idRec, idAnswer, profile);
    }
    async runIdentity(app, cust, idRec, idAnswer, profile) {
        const c = shared_1.COUNTRY_BY_CODE[app.country];
        const rules = (profile?.identificationRules ?? {});
        const vcase = await this.prisma.verificationCase.create({ data: { reference: (0, envelope_1.referenceCode)('VER'), customerId: cust.id, applicationId: app.id, type: 'IDENTITY', country: app.country, status: 'PENDING', source: 'DOCUMENT_INSPECTION', evidenceDocumentIds: [idAnswer.frontDocumentId, idAnswer.backDocumentId, idAnswer.selfieDocumentId].filter(Boolean) } });
        await this.ev(vcase.id, 'CASE_OPENED', 'SYSTEM', null);
        // ---- 1. document inspection (uses MRZ when provided; otherwise forces manual review because no extraction is available)
        const mrz = idAnswer.mrzLines ? (0, engine_1.parseMrz)(idAnswer.mrzLines) : null;
        const dob = cust.dateOfBirth ? cust.dateOfBirth.toISOString().slice(0, 10) : '';
        const inspection = (0, engine_1.inspectIdentityDocument)({ documentType: idRec?.documentType ?? 'UNKNOWN', issuingCountry: idRec?.issuingCountry ?? app.country, expiryDate: idRec?.expiryDate?.toISOString().slice(0, 10), mrzLines: idAnswer.mrzLines,
            extractedFirstName: mrz?.givenNames, extractedLastName: mrz?.surname, extractedDateOfBirth: mrz?.dateOfBirth ?? undefined }, { firstName: cust.legalFirstName ?? '', lastName: cust.legalLastName ?? '', dateOfBirth: dob, residenceCountry: app.country }, { acceptedTypes: c?.idDocuments ?? [], minValidityDaysRemaining: rules.minValidityDays ?? 30, minNameSimilarity: rules.minNameSimilarity ?? 0.9, minAgeYears: profile?.minCustomerAge ?? 18 }, (0, http_1.today)());
        const extractionDone = !!mrz;
        await this.ev(vcase.id, 'DOCUMENT_INSPECTION', 'SYSTEM', null, { result: inspection.result, authoritative: false, extractionDone, checks: inspection.checks.map((k) => ({ key: k.key, passed: k.passed, severity: k.severity })) });
        // ---- 2. authoritative source
        let authoritative = 'NOT_RUN';
        let authRef;
        try {
            const r = await this.source.verify({ country: app.country, firstName: cust.legalFirstName ?? '', lastName: cust.legalLastName ?? '', dateOfBirth: dob, documentType: idRec?.documentType ?? '', documentNumberLast4: idRec?.documentNumberMask?.slice(-4) });
            authoritative = r.result;
            authRef = r.reference;
            await this.ev(vcase.id, 'AUTHORITATIVE_CHECK', 'SYSTEM', null, { result: r.result, reference: r.reference, source: r.source, simulated: r.simulated });
        }
        catch (e) {
            authoritative = 'UNAVAILABLE';
            await this.ev(vcase.id, 'AUTHORITATIVE_CHECK_ERROR', 'SYSTEM', null, { error: e.message });
        }
        // ---- 3. liveness (selfie ↔ document photo comparison is performed by an IDV officer unless a liveness provider is configured)
        const liveness = idAnswer.selfieDocumentId ? 'REVIEW' : rules.requireLiveness ? 'NOT_RUN' : 'NOT_RUN';
        const signals = {
            documentInspection: !extractionDone && inspection.result === 'PASS' ? 'REVIEW' : inspection.result, authoritativeSource: authoritative,
            nameMatch: inspection.nameSimilarity ?? (mrz ? (0, engine_1.nameSimilarity)(`${mrz.givenNames} ${mrz.surname}`, `${cust.legalFirstName} ${cust.legalLastName}`) : undefined), dobMatch: inspection.dobMatches,
            liveness, address: 'PENDING', emailVerified: !!cust.user.emailVerifiedAt, phoneVerified: !!cust.user.phoneVerifiedAt, knownDevice: false,
        };
        const conf = (0, engine_1.identityConfidence)(signals);
        await this.prisma.scoreResult.create({ data: { applicationId: app.id, customerId: cust.id, kind: 'IDENTITY_CONFIDENCE', score: conf.score, band: conf.level, components: conf.components, reasons: { blockers: conf.blockers } } });
        // ---- 4. outcome
        let status = 'REQUIRES_MANUAL_REVIEW';
        let source = 'DOCUMENT_INSPECTION';
        if (conf.blockers.length && (authoritative === 'NO_MATCH' || inspection.result === 'FAIL'))
            status = 'REQUIRES_MANUAL_REVIEW'; // never auto-reject on identity — a human decides
        else if (authoritative === 'MATCH' && inspection.result === 'PASS' && extractionDone && conf.level === 'HIGH' && liveness !== 'REVIEW') {
            status = 'VERIFIED';
            source = 'AUTHORITATIVE_SOURCE';
        }
        const upd = await this.prisma.verificationCase.update({ where: { id: vcase.id }, data: { status, source, identityConfidence: conf.score, evidence: { inspection: inspection.result, authoritative, authRef, extractionDone, liveness, requireAuthoritative: !!rules.requireAuthoritativeSource }, decidedAt: status === 'VERIFIED' ? new Date() : null, expiresAt: status === 'VERIFIED' ? new Date(Date.now() + 365 * 86_400_000) : null } });
        await this.prisma.customerProfile.update({ where: { id: cust.id }, data: { identityStatus: status } });
        await this.ev(vcase.id, 'OUTCOME', 'SYSTEM', null, { status, confidence: conf });
        await this.audit.record({ event: 'IDENTITY_VERIFICATION_RUN', actorType: 'SYSTEM', customerId: cust.id, resource: 'verification_case', resourceId: vcase.id, action: 'DECIDE', details: { status, confidence: conf.score, authoritative } });
        return { caseId: upd.id, status, confidence: conf.score };
    }
    queue(q) {
        return this.prisma.verificationCase.findMany({ where: { status: q.status ?? 'REQUIRES_MANUAL_REVIEW', ...(q.type ? { type: q.type } : {}) }, orderBy: { createdAt: 'asc' }, take: q.take, skip: q.skip });
    }
    async detail(auth, meta, id) {
        const c = await this.prisma.verificationCase.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } });
        if (!c)
            throw (0, http_1.notFound)('Verification case');
        this.policy.assert(auth, 'verification:read', { country: c.country });
        await this.audit.record({ event: 'VERIFICATION_CASE_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'verification_case', resourceId: id, action: 'VIEW' });
        return c;
    }
    async decide(auth, meta, id, decision, notes) {
        const c = await this.prisma.verificationCase.findUnique({ where: { id } });
        if (!c)
            throw (0, http_1.notFound)('Verification case');
        this.policy.assert(auth, 'verification:decide', { country: c.country });
        if (c.status !== 'REQUIRES_MANUAL_REVIEW' && c.status !== 'PENDING')
            throw new http_1.DomainError('INVALID_STATE', 'This case is already decided', 409);
        if (notes.length < 10)
            throw new http_1.DomainError('RATIONALE_REQUIRED', 'Record your rationale', 422);
        const ev = (c.evidence ?? {});
        if (decision === 'VERIFIED' && ev.requireAuthoritative && ev.authoritative !== 'MATCH')
            throw new http_1.DomainError('AUTHORITATIVE_REQUIRED', 'This market requires an authoritative-source match; manual review alone cannot verify identity.', 422);
        await this.prisma.verificationCase.update({ where: { id }, data: { status: decision, source: decision === 'VERIFIED' ? 'MANUAL_REVIEW' : c.source, reviewerId: auth.user.id, decidedAt: new Date(), rejectionReason: decision === 'REJECTED' ? notes : null, expiresAt: decision === 'VERIFIED' ? new Date(Date.now() + 365 * 86_400_000) : null } });
        await this.prisma.customerProfile.update({ where: { id: c.customerId }, data: { identityStatus: decision } });
        await this.ev(id, 'MANUAL_DECISION', 'STAFF', auth.user.id, { decision, notes });
        await this.audit.record({ event: 'IDENTITY_MANUAL_DECISION', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'verification_case', resourceId: id, action: 'DECIDE', details: { decision } });
        const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: c.customerId } });
        await this.notify.send({ event: 'IDENTITY_VERIFICATION_RESULT', userId: u.userId });
        if (c.applicationId)
            await this.afterDecision(c.applicationId);
    }
    async afterDecision(applicationId) {
        const app = await this.prisma.application.findUnique({ where: { id: applicationId } });
        if (app && app.status === 'AWAITING_VERIFICATION')
            await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'UNDER_REVIEW' } });
    }
    // address verification: proof-of-address document reviewed by an IDV officer
    async decideAddress(auth, meta, customerId, decision, notes) {
        this.policy.assert(auth, 'verification:decide');
        await this.prisma.customerProfile.update({ where: { id: customerId }, data: { addressStatus: decision } });
        await this.prisma.address.updateMany({ where: { customerId, isCurrent: true, kind: 'RESIDENTIAL' }, data: { verificationStatus: decision } });
        await this.audit.record({ event: 'ADDRESS_DECISION', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'DECIDE', details: { decision, notes } });
    }
};
exports.VerificationService = VerificationService;
exports.VerificationService = VerificationService = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Inject)(adapters_1.IDENTITY_SOURCE)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, compliance_service_1.ComplianceService, notification_service_1.NotificationService, Object])
], VerificationService);
//# sourceMappingURL=verification.service.js.map