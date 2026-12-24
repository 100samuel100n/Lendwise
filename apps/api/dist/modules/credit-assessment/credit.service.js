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
exports.CreditService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const document_service_1 = require("../documents/document.service");
const models_service_1 = require("../risk-management/models.service");
const adapters_1 = require("../../integrations/adapters");
const http_1 = require("../../common/http");
/**
 * Credit assessment: (1) consent-gated bureau pull via the CreditBureauPort, (2) scorecard from an APPROVED model with
 * reason codes. Credit score is one input — it is never the whole decision (affordability is assessed separately).
 */
let CreditService = class CreditService {
    prisma;
    audit;
    docs;
    models;
    bureau;
    constructor(prisma, audit, docs, models, bureau) {
        this.prisma = prisma;
        this.audit = audit;
        this.docs = docs;
        this.models = models;
        this.bureau = bureau;
    }
    async pull(applicationId, actorId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: true, product: true } });
        const consent = await this.prisma.consentRecord.findFirst({ where: { customerId: app.customerId, purpose: 'CREDIT_REPORT_ACCESS', granted: true, withdrawnAt: null }, orderBy: { grantedAt: 'desc' } });
        if (!consent)
            throw new http_1.DomainError('CONSENT_REQUIRED', 'Customer authorisation for credit report access is missing or withdrawn', 422);
        const idRec = await this.prisma.identityRecord.findFirst({ where: { customerId: app.customerId, identifierToken: { not: null } }, orderBy: { createdAt: 'desc' } });
        const addr = await this.prisma.address.findFirst({ where: { customerId: app.customerId, isCurrent: true, kind: 'RESIDENTIAL' } });
        const summary = await this.bureau.pull({ country: app.country, applicationId, consentId: consent.id, identifierToken: idRec?.identifierToken ?? undefined, subject: { firstName: app.customer.legalFirstName ?? '', lastName: app.customer.legalLastName ?? '', dateOfBirth: app.customer.dateOfBirth?.toISOString().slice(0, 10) ?? '', postalCode: addr?.postalCode } });
        const rep = await this.prisma.creditReport.create({ data: { customerId: app.customerId, applicationId, bureau: summary.bureau, reportRef: summary.reportRef, consentId: consent.id, summary: summary, pulledBy: actorId, expiresAt: new Date(Date.now() + 30 * 86_400_000) } });
        await this.audit.record({ event: 'CREDIT_REPORT_PULLED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId, customerId: app.customerId, resource: 'credit_report', resourceId: rep.id, action: 'CREATE', details: { bureau: summary.bureau, simulated: summary.simulated, consentId: consent.id } });
        return { report: rep, summary };
    }
    async assess(applicationId, extraFacts = {}) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true } });
        const rep = await this.prisma.creditReport.findFirst({ where: { applicationId }, orderBy: { pulledAt: 'desc' } });
        const sc = await this.models.scorecard(app.country, app.product.category);
        if (!sc)
            return { assessment: null, reason: 'NO_APPROVED_SCORECARD' };
        const s = (rep?.summary ?? {});
        const facts = {
            bureau_score: s.score, delinquencies_24m: s.delinquencies24m, max_delinquency_days: s.maxDelinquencyDays, utilisation_pct: s.utilisationPct, credit_history_months: s.creditHistoryMonths,
            inquiries_6m: s.inquiries6m, defaults: s.defaults, bankruptcies: s.bankruptcies, loan_amount_minor: (0, http_1.num)(app.amountMinor), term_periods: app.termPeriods, ...extraFacts,
        };
        const r = (0, engine_1.scoreCard)(facts, sc.card);
        const row = await this.prisma.creditAssessment.create({ data: { applicationId, modelId: sc.id, score: r.score, band: r.band, indicativePdPct: r.indicativePdPct, contributions: r.contributions, adverseReasons: r.adverseReasons, facts: facts } });
        return { assessment: row, result: r };
    }
};
exports.CreditService = CreditService;
exports.CreditService = CreditService = __decorate([
    (0, common_1.Injectable)(),
    __param(4, (0, common_1.Inject)(adapters_1.CREDIT_BUREAU)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, document_service_1.DocumentService, models_service_1.ModelsService, Object])
], CreditService);
//# sourceMappingURL=credit.service.js.map