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
exports.UnderwritingService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const outbox_service_1 = require("../audit/outbox.service");
const policy_service_1 = require("../authorization/policy.service");
const products_service_1 = require("../products/products.service");
const agreements_service_1 = require("../agreements/agreements.service");
const notification_service_1 = require("../notifications/notification.service");
const realtime_service_1 = require("../../infrastructure/realtime/realtime.service");
const http_1 = require("../../common/http");
const pricing_1 = require("../products/pricing");
const ROLE_RANK = { AUTOMATED: 0, LOAN_OFFICER: 1, UNDERWRITER: 2, SENIOR_UNDERWRITER: 3, RISK_MANAGER: 4, COMPLIANCE_OFFICER: 5 };
/** Customer-facing wording for reason codes. Codes without an entry fall back to generic, non-discriminatory text. */
const CUSTOMER_REASON_TEXT = {
    AFFORDABILITY: 'Based on the information provided, the repayments would not be affordable alongside your existing commitments.',
    CREDIT_HISTORY: 'Information on your credit file did not meet our lending criteria.',
    INSUFFICIENT_INCOME: 'Your stated income was not sufficient for the amount requested.',
    UNABLE_TO_VERIFY_IDENTITY: 'We were unable to verify your identity.',
    UNABLE_TO_VERIFY_INCOME: 'We were unable to verify your income.',
    EXISTING_DEBT_LEVEL: 'Your level of existing debt relative to income.',
    POLICY: 'The application did not meet our lending policy.',
    COLLATERAL: 'The security offered did not meet our requirements.',
    INCOMPLETE_INFORMATION: 'We did not receive all of the information needed.',
};
let UnderwritingService = class UnderwritingService {
    prisma;
    audit;
    outbox;
    policy;
    products;
    agreements;
    notify;
    rt;
    constructor(prisma, audit, outbox, policy, products, agreements, notify, rt) {
        this.prisma = prisma;
        this.audit = audit;
        this.outbox = outbox;
        this.policy = policy;
        this.products = products;
        this.agreements = agreements;
        this.notify = notify;
        this.rt = rt;
    }
    openCase(applicationId, path, automatedEligible, routingReason) {
        return this.prisma.underwritingCase.upsert({ where: { applicationId }, update: { approvalPath: path, automatedEligible, routingReason }, create: { applicationId, approvalPath: path, automatedEligible, routingReason } });
    }
    async queue(auth, q) {
        const cases = await this.prisma.underwritingCase.findMany({ where: { status: { in: q.status ? [q.status] : ['OPEN', 'IN_REVIEW', 'ESCALATED'] }, application: { status: { in: ['UNDER_REVIEW', 'AWAITING_VERIFICATION', 'REFERRED', 'AWAITING_DOCUMENTS'] }, ...(auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } }) }, ...(q.mine ? { assignedToId: auth.user.id } : {}) }, include: { application: { include: { product: { select: { name: true, category: true } }, customer: { select: { legalFirstName: true, legalLastName: true } } } } }, orderBy: { openedAt: 'asc' }, take: q.take, skip: q.skip });
        return cases.filter((c) => { const lvl = c.approvalPath[c.currentLevel]; return !lvl || auth.roles.some((r) => ROLE_RANK[r] >= ROLE_RANK[lvl.role]) || auth.roles.includes('LOAN_OFFICER'); }).map((c) => ({ applicationId: c.applicationId, reference: c.application.reference, status: c.application.status, caseStatus: c.status, country: c.application.country, product: c.application.product.name, category: c.application.product.category, amountMinor: (0, http_1.num)(c.application.amountMinor), currency: c.application.currency, applicant: `${c.application.customer.legalFirstName ?? ''} ${c.application.customer.legalLastName ?? ''}`.trim(), currentLevel: c.currentLevel, requiredRole: (c.approvalPath[c.currentLevel] ?? {}).role, assignedToId: c.assignedToId, flags: auth.permissions.has('aml:read') ? c.application.riskFlags : c.application.riskFlags.filter((f) => !f.startsWith('SCREENING') && f !== 'PEP_DECLARED'), submittedAt: c.application.submittedAt }));
    }
    /** Consolidated, ROLE-FILTERED underwriting view. AML/screening detail is visible only with aml:read. */
    async caseView(auth, meta, applicationId) {
        const app = await this.prisma.application.findUnique({ where: { id: applicationId }, include: { product: true, customer: { include: { addresses: { where: { isCurrent: true } } } }, answers: true, underwritingCase: { include: { decisions: { orderBy: { createdAt: 'asc' } } } }, events: { orderBy: { createdAt: 'asc' } }, notes: { orderBy: { createdAt: 'desc' } }, guarantors: true } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        this.policy.assert(auth, 'application:read', { country: app.country, productCategory: app.product.category });
        const [scores, credit, afford, checks, verification, docs, reports] = await Promise.all([
            this.prisma.scoreResult.findMany({ where: { applicationId }, orderBy: { createdAt: 'desc' } }), this.prisma.creditAssessment.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' } }), this.prisma.affordabilityAssessment.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' } }),
            this.prisma.complianceCheckResult.findMany({ where: { applicationId }, orderBy: { createdAt: 'desc' } }), this.prisma.verificationCase.findMany({ where: { applicationId }, orderBy: { createdAt: 'desc' } }),
            this.prisma.document.findMany({ where: { applicationId, deletedAt: null }, select: { id: true, kind: true, classification: true, status: true, createdAt: true } }), this.prisma.creditReport.findMany({ where: { applicationId }, select: { id: true, bureau: true, pulledAt: true, summary: true } }),
        ]);
        const canAml = auth.permissions.has('aml:read');
        const screening = canAml ? await this.prisma.screeningResult.findMany({ where: { applicationId }, orderBy: { createdAt: 'desc' } }) : [];
        const answers = Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data]));
        await this.audit.record({ event: 'APPLICATION_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: applicationId, action: 'VIEW' });
        return {
            id: app.id, reference: app.reference, status: app.status, country: app.country, region: app.region, currency: app.currency, amountMinor: (0, http_1.num)(app.amountMinor), termPeriods: app.termPeriods, frequency: app.frequency, purpose: app.purpose,
            product: { id: app.productId, name: app.product.name, category: app.product.category }, riskFlags: canAml ? app.riskFlags : app.riskFlags.filter((f) => !f.startsWith('SCREENING') && f !== 'PEP_DECLARED'),
            customer: { id: app.customerId, name: `${app.customer.legalFirstName ?? ''} ${app.customer.legalLastName ?? ''}`.trim(), dateOfBirth: app.customer.dateOfBirth, identityStatus: app.customer.identityStatus, addressStatus: app.customer.addressStatus, vulnerable: app.customer.vulnerable, addresses: app.customer.addresses },
            answers, scores: scores.map((s) => ({ ...s })), credit, affordability: afford, complianceChecks: checks, verification, documents: docs, creditReports: reports, screening,
            case: app.underwritingCase ? { ...app.underwritingCase, decisions: app.underwritingCase.decisions.map((d) => ({ ...d, approvedAmountMinor: (0, http_1.num)(d.approvedAmountMinor), approvedRatePct: d.approvedRatePct ? (0, http_1.dec)(d.approvedRatePct) : null })) } : null,
            events: app.events, notes: app.notes, guarantors: app.guarantors, assignedToId: app.assignedToId,
        };
    }
    async assign(auth, meta, applicationId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true } });
        this.policy.assert(auth, 'application:assign', { country: app.country });
        await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { assignedToId: auth.user.id } }), this.prisma.underwritingCase.update({ where: { applicationId }, data: { assignedToId: auth.user.id, status: 'IN_REVIEW' } })]);
        await this.audit.record({ event: 'APPLICATION_ASSIGNED', ...this.audit.fromAuth(auth, meta), resource: 'application', resourceId: applicationId, action: 'UPDATE' });
    }
    async addNote(auth, applicationId, body) {
        this.policy.assert(auth, 'application:note');
        return this.prisma.applicationNote.create({ data: { applicationId, authorId: auth.user.id, body: body.slice(0, 4000) } });
    }
    async requestInfo(auth, meta, applicationId, items, dueDays = 7) {
        this.policy.assert(auth, 'application:request_info');
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: true } });
        await this.prisma.informationRequest.create({ data: { applicationId, requestedBy: auth.user.id, items: items, dueDate: new Date(Date.now() + dueDays * 86_400_000) } });
        for (const i of items.filter((x) => x.type === 'DOCUMENT' && x.kind))
            await this.prisma.documentRequest.create({ data: { applicationId, kind: i.kind, reason: i.reason, requestedBy: auth.user.id } });
        await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status: 'AWAITING_DOCUMENTS' } }), this.prisma.applicationEvent.create({ data: { applicationId, kind: 'INFO_REQUESTED', fromStatus: app.status, toStatus: 'AWAITING_DOCUMENTS', actorType: 'STAFF', actorId: auth.user.id } })]);
        await this.notify.send({ event: 'MISSING_DOCUMENTS', userId: app.customer.userId, vars: { reference: app.reference } });
        await this.audit.record({ event: 'INFORMATION_REQUESTED', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: applicationId, action: 'UPDATE' });
    }
    // -------------------------------------------------------------- decisions
    async decide(auth, meta, applicationId, dto) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, underwritingCase: true } });
        const uc = app.underwritingCase;
        if (!uc || uc.status === 'DECIDED')
            throw new http_1.DomainError('NO_OPEN_CASE', 'There is no open underwriting case', 409);
        if (!['UNDER_REVIEW', 'REFERRED'].includes(app.status))
            throw new http_1.DomainError('NOT_DECIDABLE', `Application is ${app.status.toLowerCase().replace(/_/g, ' ')} and cannot be decided now`, 409);
        this.policy.assert(auth, 'underwriting:decide', { country: app.country, productCategory: app.product.category });
        const path = uc.approvalPath;
        const level = path[uc.currentLevel];
        if (!level)
            throw new http_1.DomainError('PATH_COMPLETE', 'Approval path already complete', 409);
        if (!auth.roles.some((r) => ROLE_RANK[r] >= ROLE_RANK[level.role]))
            throw (0, http_1.forbidden)(`This step requires ${level.role.replace(/_/g, ' ').toLowerCase()} authority`, 'INSUFFICIENT_AUTHORITY');
        if (level.role === 'COMPLIANCE_OFFICER' && !auth.roles.includes('COMPLIANCE_OFFICER'))
            throw (0, http_1.forbidden)('Compliance sign-off required', 'INSUFFICIENT_AUTHORITY');
        // delegated limit applies to the amount actually being approved
        const amount = dto.approvedAmountMinor ?? (0, http_1.num)(app.amountMinor);
        if (dto.decision === 'APPROVE' || dto.decision === 'CONDITIONAL_APPROVE') {
            if (amount > (0, http_1.num)(app.amountMinor))
                throw new http_1.DomainError('AMOUNT_ABOVE_REQUEST', 'Cannot approve more than requested', 422);
            await this.assertApprovable(auth, app, dto);
        }
        if (dto.decision === 'DECLINE' && dto.reasonCodes.length === 0)
            throw new http_1.DomainError('REASON_REQUIRED', 'Decline reasons are mandatory', 422);
        // segregation of duties
        await this.policy.assertSegregation('application', applicationId, auth.user.id, dto.decision === 'APPROVE' || dto.decision === 'CONDITIONAL_APPROVE' ? 'APPROVE' : 'TERMS_MODIFY');
        if (app.createdByStaffId === auth.user.id)
            throw (0, http_1.forbidden)('You created this application on the customer\'s behalf and cannot decide it', 'SEGREGATION_OF_DUTIES');
        const termsChanged = (dto.approvedAmountMinor && dto.approvedAmountMinor !== (0, http_1.num)(app.amountMinor)) || (dto.approvedTermPeriods && dto.approvedTermPeriods !== app.termPeriods) || dto.approvedRatePct !== undefined;
        if (dto.approvedRatePct !== undefined && !auth.permissions.has('underwriting:override'))
            throw (0, http_1.forbidden)('Only a rate override authority may set a manual rate', 'INSUFFICIENT_AUTHORITY');
        const customerExplanation = dto.decision === 'DECLINE' ? await this.explain(applicationId, dto.reasonCodes) : undefined;
        const isLast = uc.currentLevel >= path.length - 1;
        const decision = await this.prisma.$transaction(async (tx) => {
            const d = await tx.decision.create({ data: { caseId: uc.id, applicationId, level: uc.currentLevel, role: level.role, decision: dto.decision, decidedBy: auth.user.id, reasonCodes: dto.reasonCodes, rationale: dto.rationale, approvedAmountMinor: dto.approvedAmountMinor ? BigInt(dto.approvedAmountMinor) : null, approvedTermPeriods: dto.approvedTermPeriods, approvedRatePct: dto.approvedRatePct, conditions: dto.conditions, customerExplanation: customerExplanation } });
            await tx.approvalRecord.create({ data: { applicationId, decisionId: d.id, level: uc.currentLevel, role: level.role, approverId: auth.user.id, outcome: dto.decision } });
            if (dto.decision === 'REFER')
                await tx.underwritingCase.update({ where: { id: uc.id }, data: { currentLevel: Math.min(uc.currentLevel + 1, path.length - 1), status: 'ESCALATED', assignedToId: null } });
            else if (['APPROVE', 'CONDITIONAL_APPROVE'].includes(dto.decision) && !isLast)
                await tx.underwritingCase.update({ where: { id: uc.id }, data: { currentLevel: uc.currentLevel + 1, assignedToId: null } });
            else
                await tx.underwritingCase.update({ where: { id: uc.id }, data: { status: 'DECIDED', closedAt: new Date() } });
            return d;
        });
        await this.audit.record({ event: dto.decision === 'APPROVE' || dto.decision === 'CONDITIONAL_APPROVE' ? 'DUTY_APPROVE' : 'DUTY_DECISION', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: applicationId, action: dto.decision === 'APPROVE' || dto.decision === 'CONDITIONAL_APPROVE' ? 'APPROVE' : 'TERMS_MODIFY', reason: dto.rationale, details: { decision: dto.decision, level: uc.currentLevel, reasonCodes: dto.reasonCodes } });
        if (termsChanged)
            await this.audit.record({ event: 'DUTY_TERMS_MODIFY', ...this.audit.fromAuth(auth, meta), resource: 'application', resourceId: applicationId, action: 'TERMS_MODIFY', details: { approvedAmountMinor: dto.approvedAmountMinor, approvedTermPeriods: dto.approvedTermPeriods, approvedRatePct: dto.approvedRatePct } });
        return this.afterDecision(applicationId, decision.id, dto.decision, isLast);
    }
    async assertApprovable(auth, app, dto) {
        const blockers = [];
        const cust = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: app.customerId } });
        if (cust.identityStatus !== 'VERIFIED')
            blockers.push('Identity is not verified');
        const open = await this.prisma.screeningResult.count({ where: { applicationId: app.id, status: 'ALERT' } });
        if (open)
            blockers.push('Unresolved screening alert (compliance clearance required)');
        const fraud = await this.prisma.fraudAlert.count({ where: { applicationId: app.id, status: { in: ['OPEN', 'INVESTIGATING', 'CONFIRMED'] }, band: 'HIGH' } });
        if (fraud)
            blockers.push('High fraud-risk alert unresolved');
        const failed = await this.prisma.complianceCheckResult.findMany({ where: { applicationId: app.id, status: 'FAIL' } });
        for (const f of failed)
            blockers.push(`Compliance check failed: ${f.checkKey}`);
        const afford = await this.prisma.affordabilityAssessment.findFirst({ where: { applicationId: app.id }, orderBy: { createdAt: 'desc' } });
        if (!afford)
            blockers.push('No affordability assessment');
        else if (afford.outcome === 'FAIL' && !auth.permissions.has('underwriting:override'))
            blockers.push('Affordability assessment failed (override authority required)');
        if (app.riskFlags.includes('FRAUD_CONFIRMED'))
            blockers.push('Fraud confirmed');
        if (blockers.length)
            throw new http_1.DomainError('APPROVAL_BLOCKED', 'This application cannot be approved yet', 422, { blockers });
    }
    async explain(applicationId, codes) {
        const credit = await this.prisma.creditAssessment.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' } });
        const principal = codes.filter((c) => CUSTOMER_REASON_TEXT[c]).map((c) => ({ code: c, text: CUSTOMER_REASON_TEXT[c] }));
        const model = (credit?.adverseReasons ?? []).filter((r) => codes.includes('CREDIT_HISTORY')).slice(0, 4);
        return { reasons: principal.length ? principal : [{ code: 'POLICY', text: CUSTOMER_REASON_TEXT.POLICY }], creditFactors: model, rights: ['You can ask for the decision to be reviewed by a person.', 'You can ask which data we used.', 'You may complain to us or to the relevant authority.'] };
    }
    async afterDecision(applicationId, decisionId, decision, finalLevel) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: true } });
        const set = async (status, kind) => {
            await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status: status, decidedAt: ['DECLINED', 'APPROVED', 'CONDITIONALLY_APPROVED'].includes(status) ? new Date() : undefined } }), this.prisma.applicationEvent.create({ data: { applicationId, kind, fromStatus: app.status, toStatus: status, actorType: 'SYSTEM', detail: { decisionId } } })]);
            await this.outbox.add('application.decided', 'application', applicationId, { id: applicationId, status, country: app.country, outcome: decision });
            await this.rt.toUser(app.customer.userId, 'application_status', { applicationId, status });
        };
        if (decision === 'DECLINE') {
            await set('DECLINED', 'DECLINED');
            await this.notify.send({ event: 'LOAN_DECLINED', userId: app.customer.userId, vars: { reference: app.reference } });
            try {
                await this.agreements.generate({ type: 'ADVERSE_ACTION_NOTICE', scope: { country: app.country, region: app.region, language: app.customer.preferredLanguage, category: null }, customerId: app.customerId, applicationId, uploadedBy: 'system', title: 'Decision notice', vars: { reference: app.reference, country: app.country, reasons: (await this.prisma.decision.findUnique({ where: { id: decisionId } }))?.customerExplanation?.reasons ?? [] } });
            }
            catch { /* template may not be approved yet: decision still stands, compliance alerted via audit */
                await this.audit.record({ event: 'ADVERSE_ACTION_NOTICE_UNAVAILABLE', actorType: 'SYSTEM', resource: 'application', resourceId: applicationId, action: 'GENERATE', result: 'FAILURE' });
            }
        }
        else if (decision === 'REQUEST_INFO') {
            await set('AWAITING_DOCUMENTS', 'INFO_REQUESTED');
        }
        else if (decision === 'REFER') {
            await set('REFERRED', 'REFERRED');
        }
        else if (finalLevel) {
            await set(decision === 'CONDITIONAL_APPROVE' ? 'CONDITIONALLY_APPROVED' : 'APPROVED', decision);
            return this.issueOffer(applicationId, decisionId);
        }
        return { applicationId, status: (await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId } })).status };
    }
    /** Automated approvals only: declines/referrals are always routed to a human (no solely-automated adverse decisions). */
    async decideAutomated(applicationId, creditBand) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId } });
        const uc = await this.prisma.underwritingCase.findUniqueOrThrow({ where: { applicationId } });
        const cfg = await this.products.configByVersion(app.productVersionId);
        const { ratePct, source } = await this.products.rateFor(app.productId, cfg, creditBand, (0, http_1.num)(app.amountMinor), app.termPeriods);
        const d = await this.prisma.$transaction(async (tx) => {
            const dd = await tx.decision.create({ data: { caseId: uc.id, applicationId, level: 0, role: 'AUTOMATED', decision: 'APPROVE', automated: true, reasonCodes: ['AUTO_POLICY_PASS'], rationale: `Automated approval: all checks passed within delegated automated limit (rate ${ratePct}% from ${source})`, approvedAmountMinor: app.amountMinor, approvedTermPeriods: app.termPeriods, approvedRatePct: ratePct, modelVersions: { rateSource: source } } });
            await tx.underwritingCase.update({ where: { id: uc.id }, data: { status: 'DECIDED', closedAt: new Date() } });
            return dd;
        });
        await this.audit.record({ event: 'AUTOMATED_DECISION', actorType: 'SYSTEM', customerId: app.customerId, resource: 'application', resourceId: applicationId, action: 'DECIDE', details: { decision: 'APPROVE', ratePct } });
        return this.afterDecision(applicationId, d.id, 'APPROVE', true);
    }
    // -------------------------------------------------------------- offer
    async issueOffer(applicationId, decisionId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: true, product: true } });
        const dec = await this.prisma.decision.findUniqueOrThrow({ where: { id: decisionId } });
        const cfg = await this.products.configByVersion(app.productVersionId);
        const profile = await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId ?? '' } });
        const c = shared_1.COUNTRY_BY_CODE[app.country];
        const principal = (0, http_1.num)(dec.approvedAmountMinor ?? app.amountMinor);
        const term = dec.approvedTermPeriods ?? app.termPeriods;
        let rate = dec.approvedRatePct ? dec.approvedRatePct.toNumber() : (await this.products.rateFor(app.productId, cfg, undefined, principal, term)).ratePct;
        const { quote, fees } = (0, pricing_1.priceLoan)({ cfg, principalMinor: principal, termPeriods: term, frequency: app.frequency, annualRatePct: rate, startDate: (0, http_1.today)(), aprConvention: profile?.aprConvention ?? c.aprConvention, dayCount: profile?.dayCount ?? c.defaultDayCount });
        const prof = app.customer;
        const addr = await this.prisma.address.findFirst({ where: { customerId: app.customerId, isCurrent: true, kind: 'RESIDENTIAL' } });
        const vars = {
            country: app.country, reference: app.reference, borrowerName: `${prof.legalFirstName ?? ''} ${prof.legalLastName ?? ''}`.trim(), borrowerAddress: addr ? `${addr.line1}, ${addr.city} ${addr.postalCode}` : '', productName: app.product.name, currency: app.currency,
            principalMinor: principal, termPeriods: term, frequency: app.frequency, annualRatePct: rate, rateType: cfg.rateType, aprName: c.aprName, aprPct: quote.aprDisplay, regularInstallmentMinor: quote.schedule.regularInstallmentMinor,
            totalInterestMinor: quote.totalInterestMinor, totalCostOfBorrowingMinor: quote.totalCostOfBorrowingMinor, totalRepayableMinor: quote.totalRepayableMinor, fees: fees.lines, schedule: quote.schedule.installments.map((i) => ({ n: i.number, dueDate: i.dueDate, principalMinor: i.principalMinor, interestMinor: i.interestMinor, feeMinor: i.feeMinor, totalMinor: i.totalMinor, balanceMinor: i.closingPrincipalMinor })),
            earlyRepayment: cfg.earlyRepayment, lateFee: cfg.lateFee, coolingOffDays: cfg.coolingOffDays ?? 0, offerValidityDays: cfg.offerValidityDays, expiryDate: new Date(Date.now() + cfg.offerValidityDays * 86_400_000).toISOString().slice(0, 10), conditions: dec.conditions ?? [], secured: cfg.secured, maturityDate: quote.schedule.maturityDate,
        };
        const scope = { country: app.country, region: app.region, language: prof.preferredLanguage, category: app.product.category };
        const gen = async (type, title) => this.agreements.generate({ type, scope, vars, customerId: app.customerId, applicationId, uploadedBy: 'system', title });
        try {
            await gen('LOAN_OFFER_LETTER', 'Loan offer');
            await gen('APR_DISCLOSURE', 'Cost of credit disclosure');
            await gen('REPAYMENT_SCHEDULE', 'Repayment schedule');
            await gen('LOAN_AGREEMENT', 'Loan agreement');
        }
        catch (e) {
            // Cannot present unapproved legal text. The approval stands; ops/legal are alerted to approve templates.
            await this.audit.record({ event: 'OFFER_DOCUMENTS_UNAVAILABLE', actorType: 'SYSTEM', resource: 'application', resourceId: applicationId, action: 'GENERATE', result: 'FAILURE', details: { error: e.message } });
            await this.rt.toRole('LEGAL_OFFICER', 'template_missing', { applicationId, country: app.country });
            return { applicationId, status: 'APPROVED', offer: 'PENDING_TEMPLATES' };
        }
        await this.prisma.$transaction([
            this.prisma.application.update({ where: { id: applicationId }, data: { status: 'OFFER_ISSUED', expiresAt: new Date(Date.now() + cfg.offerValidityDays * 86_400_000) } }),
            this.prisma.applicationEvent.create({ data: { applicationId, kind: 'OFFER_ISSUED', fromStatus: app.status, toStatus: 'OFFER_ISSUED', actorType: 'SYSTEM', detail: { decisionId, aprPct: quote.aprDisplay } } }),
        ]);
        await this.notify.send({ event: 'LOAN_APPROVED', userId: app.customer.userId, vars: { reference: app.reference } });
        await this.rt.toUser(app.customer.userId, 'application_status', { applicationId, status: 'OFFER_ISSUED' });
        return { applicationId, status: 'OFFER_ISSUED' };
    }
};
exports.UnderwritingService = UnderwritingService;
exports.UnderwritingService = UnderwritingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, outbox_service_1.OutboxService, policy_service_1.PolicyService, products_service_1.ProductsService, agreements_service_1.AgreementsService, notification_service_1.NotificationService, realtime_service_1.RealtimePublisher])
], UnderwritingService);
//# sourceMappingURL=underwriting.service.js.map