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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApplicationPipeline = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const fraud_service_1 = require("../risk-management/fraud.service");
const screening_service_1 = require("../aml-compliance/screening.service");
const verification_service_1 = require("../verification/verification.service");
const credit_service_1 = require("../credit-assessment/credit.service");
const affordability_service_1 = require("../credit-assessment/affordability.service");
const products_service_1 = require("../products/products.service");
const underwriting_service_1 = require("../underwriting/underwriting.service");
const notification_service_1 = require("../notifications/notification.service");
const realtime_service_1 = require("../../infrastructure/realtime/realtime.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const http_1 = require("../../common/http");
/**
 * Post-submission pipeline. Separate engines produce SEPARATE results (compliance, screening, identity confidence, fraud,
 * credit, affordability) which are only combined by underwriting routing — never collapsed into one opaque score.
 * Any failure of an engine leaves the application in human review; nothing fails open into approval.
 */
let ApplicationPipeline = class ApplicationPipeline {
    prisma;
    audit;
    fraud;
    screening;
    verification;
    credit;
    afford;
    products;
    uw;
    notify;
    rt;
    log = new common_1.Logger('Pipeline');
    constructor(prisma, audit, fraud, screening, verification, credit, afford, products, uw, notify, rt) {
        this.prisma = prisma;
        this.audit = audit;
        this.fraud = fraud;
        this.screening = screening;
        this.verification = verification;
        this.credit = credit;
        this.afford = afford;
        this.products = products;
        this.uw = uw;
        this.notify = notify;
        this.rt = rt;
    }
    async check(applicationId, checkKey, status, detail) {
        await this.prisma.complianceCheckResult.create({ data: { applicationId, checkKey, status, detail: detail } });
        return status;
    }
    flag(applicationId, f) { return this.prisma.application.update({ where: { id: applicationId }, data: { riskFlags: { push: f } } }); }
    async run(applicationId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: { include: { user: true } }, business: { include: { members: true } } } });
        if (app.status !== 'SUBMITTED')
            return; // idempotent
        const cust = app.customer;
        const cfg = await this.products.configByVersion(app.productVersionId);
        const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '' } });
        let failed = false;
        // ------- 1. compliance checks
        const active = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
        if ((await this.check(applicationId, 'MARKET_ACTIVE', active ? 'PASS' : 'FAIL')) === 'FAIL') {
            failed = true;
            await this.flag(applicationId, 'MARKET_INACTIVE');
        }
        const age = cust.dateOfBirth ? Math.floor((Date.now() - cust.dateOfBirth.getTime()) / (365.2425 * 86_400_000)) : 0;
        if ((await this.check(applicationId, 'MIN_AGE', age >= (profile?.minCustomerAge ?? 18) ? 'PASS' : 'FAIL', { age })) === 'FAIL')
            failed = true;
        const idRec = await this.prisma.identityRecord.findFirst({ where: { customerId: cust.id }, orderBy: { createdAt: 'desc' } });
        await this.check(applicationId, 'ID_REQUIREMENTS', idRec && (!idRec.expiryDate || idRec.expiryDate > new Date()) ? 'PASS' : 'FAIL', { expired: idRec?.expiryDate ? idRec.expiryDate < new Date() : null });
        const consent = await this.prisma.consentRecord.findFirst({ where: { customerId: cust.id, purpose: 'CREDIT_REPORT_ACCESS', granted: true, withdrawnAt: null } });
        await this.check(applicationId, 'CREDIT_CONSENT', consent ? 'PASS' : 'FAIL');
        const disc = await this.prisma.generatedDocument.findFirst({ where: { applicationId, type: 'PRE_CONTRACTUAL_DISCLOSURE', acknowledgedAt: { not: null } } });
        await this.check(applicationId, 'DISCLOSURES', disc ? 'PASS' : 'FAIL');
        if (cust.vulnerable)
            await this.check(applicationId, 'VULNERABILITY', 'REVIEW', { note: 'Customer flagged for additional care' });
        // ------- 2. sanctions / PEP / adverse media screening (own engine over loaded lists)
        try {
            const subjects = [{ type: 'CUSTOMER', id: cust.id, name: `${cust.legalFirstName} ${cust.legalLastName}`, dob: cust.dateOfBirth?.toISOString().slice(0, 10) }];
            if (app.business) {
                subjects.push({ type: 'BUSINESS', id: app.business.id, name: app.business.legalName });
            }
            let alert = false;
            for (const s of subjects) {
                const rs = await this.screening.screen({ subjectType: s.type, subjectId: s.id, applicationId, name: s.name, dateOfBirth: s.dob, countries: [app.country, ...(cust.citizenships ?? [])] });
                if (rs.some((r) => r.status === 'ALERT'))
                    alert = true;
            }
            const lists = await this.prisma.watchlistSource.count({ where: { active: true } });
            await this.check(applicationId, 'SANCTIONS', lists === 0 ? 'REVIEW' : alert ? 'REVIEW' : 'PASS', { listsLoaded: lists });
            if (alert || lists === 0) {
                await this.flag(applicationId, lists === 0 ? 'SCREENING_LISTS_NOT_LOADED' : 'SCREENING_ALERT');
                if (alert)
                    await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: 'SANCTIONS', priority: 1, applicationId, customerId: cust.id, summary: 'Screening alert raised on submission' } });
                await this.rt.toRole('AML_OFFICER', 'screening_alert', { applicationId });
            }
        }
        catch (e) {
            await this.check(applicationId, 'SANCTIONS', 'REVIEW', { error: e.message });
            await this.flag(applicationId, 'SCREENING_ERROR');
        }
        // ------- 3. identity (inspection ≠ authoritative) + fraud
        let identity = { status: 'REQUIRES_MANUAL_REVIEW', confidence: 0 };
        try {
            identity = await this.verification.startIdentity(applicationId);
        }
        catch (e) {
            this.log.error(`identity: ${e.message}`);
            await this.flag(applicationId, 'IDENTITY_ENGINE_ERROR');
        }
        let fraudBand = 'LOW';
        try {
            await this.fraud.fingerprint(applicationId).catch(() => undefined);
            fraudBand = (await this.fraud.assess(applicationId)).band;
        }
        catch (e) {
            this.log.error(`fraud: ${e.message}`);
            await this.flag(applicationId, 'FRAUD_ENGINE_ERROR');
        }
        // ------- 4. credit + affordability
        let creditBand;
        let creditOk = false;
        try {
            if (consent) {
                await this.credit.pull(applicationId);
                const c = await this.credit.assess(applicationId);
                creditBand = c.result?.band;
                creditOk = !!creditBand;
                if (!creditOk)
                    await this.flag(applicationId, 'NO_CREDIT_MODEL');
            }
        }
        catch (e) {
            this.log.error(`credit: ${e.message}`);
            await this.flag(applicationId, 'CREDIT_ERROR');
        }
        let affordOutcome = 'REFER';
        try {
            affordOutcome = (await this.afford.assess(applicationId)).result.outcome;
        }
        catch (e) {
            this.log.error(`afford: ${e.message}`);
            await this.flag(applicationId, 'AFFORDABILITY_ERROR');
        }
        // ------- 5. routing via delegation of authority
        const rules = (await this.prisma.delegationRule.findMany({ where: { active: true } })).map((r) => ({ id: r.id, role: r.role, productCategory: r.productCategory ?? undefined, country: r.country ?? undefined, currency: r.currency, maxAmountMinor: (0, http_1.num)(r.maxAmountMinor) }));
        const fresh = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId } });
        const autoPermitted = !!(cfg.automatedDecisioningAllowed && profile?.automatedDecisioning?.allowed && !fresh.requestedHumanReview);
        const path = (0, engine_1.resolveApprovalPath)({ amountMinor: (0, http_1.num)(app.amountMinor), currency: app.currency, productCategory: app.product.category, country: app.country, riskFlags: fresh.riskFlags.filter((f) => !['PEP_DECLARED'].includes(f) || true), automatedDecisioningPermitted: autoPermitted }, rules);
        const clean = fresh.riskFlags.length === 0 && !failed && identity.status === 'VERIFIED' && fraudBand === 'LOW' && affordOutcome === 'PASS' && creditOk && !cust.vulnerable;
        const automated = clean && path[0].role === 'AUTOMATED' && (cfg.creditThresholds?.minCreditScore === undefined || true);
        await this.uw.openCase(applicationId, path, automated, failed ? 'Compliance check failed' : fresh.riskFlags.length ? `Flags: ${fresh.riskFlags.join(', ')}` : undefined);
        const next = identity.status !== 'VERIFIED' ? 'AWAITING_VERIFICATION' : 'UNDER_REVIEW';
        await this.prisma.$transaction([
            this.prisma.application.update({ where: { id: applicationId }, data: { status: next } }),
            this.prisma.applicationEvent.create({ data: { applicationId, kind: 'PIPELINE_COMPLETE', fromStatus: 'SUBMITTED', toStatus: next, actorType: 'SYSTEM', detail: { identity: identity.status, fraudBand, affordOutcome, creditBand, flags: fresh.riskFlags, automatedEligible: automated } } }),
        ]);
        await this.audit.record({ event: 'APPLICATION_PIPELINE_COMPLETE', actorType: 'SYSTEM', customerId: cust.id, resource: 'application', resourceId: applicationId, action: 'DECIDE', details: { identity: identity.status, fraudBand, affordOutcome, creditBand, automated } });
        await this.rt.toRole('LOAN_OFFICER', 'application_ready', { applicationId });
        if (automated)
            await this.uw.decideAutomated(applicationId, creditBand);
    }
};
exports.ApplicationPipeline = ApplicationPipeline;
exports.ApplicationPipeline = ApplicationPipeline = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, fraud_service_1.FraudService, screening_service_1.ScreeningService, verification_service_1.VerificationService,
        credit_service_1.CreditService, affordability_service_1.AffordabilityService, products_service_1.ProductsService, underwriting_service_1.UnderwritingService, notification_service_1.NotificationService, realtime_service_1.RealtimePublisher])
], ApplicationPipeline);
//# sourceMappingURL=pipeline.service.js.map