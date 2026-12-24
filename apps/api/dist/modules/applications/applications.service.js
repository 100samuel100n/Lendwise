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
exports.ApplicationsService = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const outbox_service_1 = require("../audit/outbox.service");
const compliance_service_1 = require("../regulatory-config/compliance.service");
const products_service_1 = require("../products/products.service");
const customers_service_1 = require("../customers/customers.service");
const agreements_service_1 = require("../agreements/agreements.service");
const notification_service_1 = require("../notifications/notification.service");
const queue_service_1 = require("../../infrastructure/queue/queue.service");
const fraud_service_1 = require("../risk-management/fraud.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const requirements_1 = require("./requirements");
const ORDER = shared_1.APPLICATION_STEPS.map((s) => s.key);
let ApplicationsService = class ApplicationsService {
    prisma;
    audit;
    outbox;
    compliance;
    products;
    customers;
    agreements;
    notify;
    queue;
    fraud;
    constructor(prisma, audit, outbox, compliance, products, customers, agreements, notify, queue, fraud) {
        this.prisma = prisma;
        this.audit = audit;
        this.outbox = outbox;
        this.compliance = compliance;
        this.products = products;
        this.customers = customers;
        this.agreements = agreements;
        this.notify = notify;
        this.queue = queue;
        this.fraud = fraud;
    }
    async own(auth, id) {
        const app = await this.prisma.application.findFirst({ where: { id, customerId: auth.customerId }, include: { answers: true, product: true } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        return app;
    }
    // ---------------------------------------------------------------- create (step 1)
    async create(auth, meta, d) {
        const { versionId, cfg, product } = await this.products.activeConfig(d.productId);
        if (!cfg.countries.includes(d.country))
            throw new http_1.DomainError('NOT_AVAILABLE', 'This loan is not available in your country', 422);
        const profile = await this.compliance.activeProfile(d.country, d.region ?? null, product.category);
        if (!profile)
            throw new http_1.DomainError('MARKET_UNAVAILABLE', 'We are not currently accepting applications for this loan in your area', 422);
        if (d.currency !== cfg.currency)
            throw new http_1.DomainError('CURRENCY_MISMATCH', 'Currency does not match the product', 422);
        if (d.amountMinor < cfg.minAmountMinor || d.amountMinor > cfg.maxAmountMinor)
            throw new http_1.DomainError('AMOUNT_OUT_OF_RANGE', 'Amount is outside the range for this product', 422);
        if (d.termPeriods < cfg.minTermPeriods || d.termPeriods > cfg.maxTermPeriods)
            throw new http_1.DomainError('TERM_OUT_OF_RANGE', 'Term is outside the range for this product', 422);
        if (!cfg.allowedFrequencies.includes(d.frequency))
            throw new http_1.DomainError('FREQUENCY_NOT_ALLOWED', 'Repayment frequency not available', 422);
        if (d.applicantType === 'BUSINESS') {
            if (!d.businessId)
                throw new http_1.DomainError('BUSINESS_REQUIRED', 'Select the business applying', 422);
            const m = await this.prisma.businessMember.findFirst({ where: { businessId: d.businessId, customerId: auth.customerId, role: 'AUTHORISED_REPRESENTATIVE' } });
            if (!m)
                throw (0, http_1.forbidden)('You are not an authorised representative of this business');
        }
        const app = await this.prisma.application.create({
            data: { reference: (0, envelope_1.referenceCode)('APP'), customerId: auth.customerId, businessId: d.businessId, productId: product.id, productVersionId: versionId, complianceProfileId: profile.id, country: d.country, region: d.region, currency: d.currency, amountMinor: BigInt(d.amountMinor), termPeriods: d.termPeriods, frequency: d.frequency, purpose: d.purpose, repeatBorrower: !!d.repeatBorrower, refinancesLoanId: d.refinancesLoanId, completedSteps: ['LOAN_SELECTION'], currentStep: 2, deviceHash: meta.deviceHash, ip: meta.ip, expiresAt: new Date(Date.now() + 30 * 86_400_000),
                answers: { create: { stepKey: 'LOAN_SELECTION', data: d } }, events: { create: { kind: 'CREATED', actorType: 'CUSTOMER', actorId: auth.user.id, toStatus: 'DRAFT' } } },
        });
        await this.audit.record({ event: 'APPLICATION_CREATED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: app.id, action: 'CREATE', details: { country: d.country, category: product.category } });
        return this.view(auth, app.id);
    }
    // ---------------------------------------------------------------- read
    async list(auth) {
        const rows = await this.prisma.application.findMany({ where: { customerId: auth.customerId }, orderBy: { createdAt: 'desc' }, include: { product: { select: { name: true, category: true } } }, take: 50 });
        return rows.map((a) => ({ id: a.id, reference: a.reference, status: a.status, customerStatus: this.customerStatus(a.status), product: a.product.name, category: a.product.category, amountMinor: (0, http_1.num)(a.amountMinor), currency: a.currency, termPeriods: a.termPeriods, currentStep: a.currentStep, completedSteps: a.completedSteps, submittedAt: a.submittedAt, expiresAt: a.expiresAt }));
    }
    /** Customers never see internal risk/compliance state. Neutral wording avoids tipping-off. */
    customerStatus(s) {
        const m = { DRAFT: 'In progress', SUBMITTED: 'Received', AWAITING_DOCUMENTS: 'We need more from you', AWAITING_VERIFICATION: 'Under review', UNDER_REVIEW: 'Under review', REFERRED: 'Under review', CONDITIONALLY_APPROVED: 'Approved subject to conditions', APPROVED: 'Approved', DECLINED: 'Decision made', WITHDRAWN: 'Withdrawn', OFFER_ISSUED: 'Offer ready', OFFER_ACCEPTED: 'Offer accepted', CONDITIONS_PENDING: 'Final checks', READY_FOR_DISBURSEMENT: 'Preparing payout', DISBURSED: 'Paid out', EXPIRED: 'Expired' };
        return m[s] ?? s;
    }
    async view(auth, id) {
        const app = await this.own(auth, id);
        const answers = Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data]));
        const req = await this.requirements(auth, id);
        const docs = await this.prisma.document.findMany({ where: { applicationId: id, deletedAt: null }, select: { id: true, kind: true, status: true } });
        const infoReq = await this.prisma.informationRequest.findMany({ where: { applicationId: id, status: 'OPEN' } });
        const decision = ['DECLINED', 'APPROVED', 'CONDITIONALLY_APPROVED', 'OFFER_ISSUED', 'OFFER_ACCEPTED'].includes(app.status) ? await this.prisma.decision.findFirst({ where: { applicationId: id }, orderBy: { createdAt: 'desc' }, select: { decision: true, customerExplanation: true, approvedAmountMinor: true, approvedTermPeriods: true, approvedRatePct: true, conditions: true } }) : null;
        return { id: app.id, reference: app.reference, status: app.status, customerStatus: this.customerStatus(app.status), country: app.country, region: app.region, currency: app.currency, productName: app.product.name, category: app.product.category, amountMinor: (0, http_1.num)(app.amountMinor), termPeriods: app.termPeriods, frequency: app.frequency, currentStep: app.currentStep, completedSteps: app.completedSteps, answers, requirements: req, documents: docs, openInformationRequests: infoReq, decision: decision ? { ...decision, approvedAmountMinor: (0, http_1.num)(decision.approvedAmountMinor), approvedRatePct: decision.approvedRatePct ? Number(decision.approvedRatePct) : null } : null, steps: shared_1.APPLICATION_STEPS };
    }
    async requirements(auth, id) {
        const app = await this.own(auth, id);
        const cfg = await this.products.configByVersion(app.productVersionId);
        const profile = app.complianceProfileId ? await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId } }) : null;
        const answers = Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data]));
        const emp = answers.EMPLOYMENT ?? {};
        const facts = { employment: { status: emp.status, selfEmployed: ['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(emp.status) }, amountMinor: (0, http_1.num)(app.amountMinor), country: app.country, region: app.region, category: app.product.category, applicantType: answers.LOAN_SELECTION?.applicantType ?? 'INDIVIDUAL' };
        const idRules = (profile?.identificationRules ?? {});
        const c = shared_1.COUNTRY_BY_CODE[app.country];
        const consents = ['IDENTITY_VERIFICATION', 'CREDIT_REPORT_ACCESS', ...(idRules.requireSelfie ? ['BIOMETRIC_LIVENESS'] : []), ...((profile?.automatedDecisioning?.allowed) ? ['AUTOMATED_DECISIONING'] : []), 'ELECTRONIC_COMMUNICATIONS'];
        return {
            documents: (0, requirements_1.documentRequirements)(cfg, facts, idRules), acceptedIdDocuments: c.idDocuments,
            identifiers: c.identifiers.filter((i) => i.collectAt === 'IDENTITY_STEP' && (!i.restrictedPurpose || (idRules.permittedRestrictedIdentifiers ?? []).includes(i.type))).map((i) => ({ type: i.type, label: i.label, note: i.note })),
            consents, minAge: profile?.minCustomerAge ?? 18, regionLabel: c.regionLabel, regions: c.regions, aprName: c.aprName,
            automatedDecisioning: profile?.automatedDecisioning ?? null, humanReviewRight: !!(profile?.automatedDecisioning?.humanReviewRight),
        };
    }
    // ---------------------------------------------------------------- save a step
    async saveStep(auth, meta, id, stepKey, body) {
        const app = await this.own(auth, id);
        if (app.status !== 'DRAFT')
            throw new http_1.DomainError('NOT_EDITABLE', 'This application can no longer be edited', 409);
        const idx = ORDER.indexOf(stepKey);
        if (idx < 1)
            throw new http_1.DomainError('UNKNOWN_STEP', 'Unknown step', 422);
        for (const prior of ORDER.slice(0, idx))
            if (!app.completedSteps.includes(prior) && prior !== 'LOAN_SELECTION') {
                if (['AGREEMENT', 'SUBMISSION'].includes(stepKey))
                    break;
                throw new http_1.DomainError('STEP_ORDER', `Please complete "${shared_1.APPLICATION_STEPS.find((s) => s.key === prior).title}" first`, 422);
            }
        const schema = shared_1.STEP_SCHEMAS[stepKey];
        if (!schema)
            throw new http_1.DomainError('NOT_A_DATA_STEP', 'This step has no form data', 422);
        const parsed = schema.safeParse(body);
        if (!parsed.success)
            throw new http_1.DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
        const d = parsed.data;
        const cid = auth.customerId;
        let stored = d;
        switch (stepKey) {
            case 'PERSONAL_PROFILE': {
                const profile = app.complianceProfileId ? await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId } }) : null;
                const minAge = profile?.minCustomerAge ?? 18;
                const age = Math.floor((Date.now() - new Date(d.dateOfBirth + 'T00:00:00Z').getTime()) / (365.2425 * 86_400_000));
                if (age < minAge)
                    throw new http_1.DomainError('UNDER_MINIMUM_AGE', `You must be at least ${minAge} to apply for this loan`, 422);
                if (d.countryOfResidence !== app.country)
                    throw new http_1.DomainError('RESIDENCE_MISMATCH', 'Your country of residence must match the country of the loan', 422);
                await this.customers.updateProfile(auth, meta, cid, d);
                if (d.mailingAddress)
                    await this.customers.setAddress(this.prisma, cid, 'MAILING', d.mailingAddress);
                break;
            }
            case 'RESIDENCY': {
                await this.customers.setAddress(this.prisma, cid, 'RESIDENTIAL', d.address, { residentSince: d.residentSince, tenure: d.tenure });
                if (d.previousAddress)
                    await this.customers.setAddress(this.prisma, cid, 'PREVIOUS', d.previousAddress);
                break;
            }
            case 'IDENTITY': {
                const r = await this.customers.recordIdentity(auth, meta, { customerId: cid, applicationId: id, country: app.country, region: app.region, category: app.product.category, documentType: d.documentType, documentNumber: d.documentNumber, issuingCountry: d.documentIssuingCountry, expiryDate: d.documentExpiry, issueDate: d.documentIssueDate, nationalIdentifier: d.nationalIdentifier });
                await this.fraud.fingerprint(id, r.identifierBlindIndex).catch(() => undefined);
                stored = { documentType: d.documentType, documentIssuingCountry: d.documentIssuingCountry, documentExpiry: d.documentExpiry, frontDocumentId: d.frontDocumentId, backDocumentId: d.backDocumentId, selfieDocumentId: d.selfieDocumentId, mrzLines: d.mrzLines, identityRecordId: r.record.id, documentNumberMask: r.record.documentNumberMask, identifierType: r.record.identifierType, identifierMask: r.record.identifierMask, biometricConsentId: d.biometricConsentId };
                break;
            }
            case 'EMPLOYMENT': {
                await this.prisma.employmentRecord.updateMany({ where: { customerId: cid, applicationId: id }, data: { isCurrent: false } });
                await this.prisma.employmentRecord.create({ data: { customerId: cid, applicationId: id, status: d.status, employmentType: d.employmentType, employerName: d.employerName, jobTitle: d.jobTitle, occupation: d.occupation, industry: d.industry, startDate: d.startDate ? (0, http_1.toDate)(d.startDate) : null, contractType: d.contractType, currency: app.currency, grossAnnualIncomeMinor: d.grossAnnualIncomeMinor !== undefined ? BigInt(d.grossAnnualIncomeMinor) : null, netMonthlyIncomeMinor: d.netMonthlyIncomeMinor !== undefined ? BigInt(d.netMonthlyIncomeMinor) : null, salaryFrequency: d.salaryFrequency, additionalIncomeMinor: d.additionalIncomeMinor !== undefined ? BigInt(d.additionalIncomeMinor) : null, selfEmployed: d.selfEmployed } });
                break;
            }
            case 'FINANCIAL_PROFILE': {
                const cur = d.currency;
                if (cur !== app.currency)
                    throw new http_1.DomainError('CURRENCY_MISMATCH', 'Provide figures in the loan currency', 422);
                const ex = d.expenses;
                await this.prisma.$transaction([
                    this.prisma.incomeRecord.deleteMany({ where: { applicationId: id } }), this.prisma.expenseRecord.deleteMany({ where: { applicationId: id } }),
                    this.prisma.liabilityRecord.deleteMany({ where: { applicationId: id } }), this.prisma.assetRecord.deleteMany({ where: { applicationId: id } }),
                    this.prisma.incomeRecord.createMany({ data: d.income.map((i) => ({ customerId: cid, applicationId: id, source: i.source, monthlyMinor: BigInt(i.monthlyMinor), currency: cur })) }),
                    this.prisma.expenseRecord.createMany({ data: Object.entries(ex).filter(([, v]) => v !== undefined).map(([k, v]) => ({ customerId: cid, applicationId: id, category: k.replace(/Minor$/, ''), monthlyMinor: BigInt(v), currency: cur })) }),
                    this.prisma.liabilityRecord.createMany({ data: d.liabilities.map((l) => ({ customerId: cid, applicationId: id, kind: l.kind, lender: l.lender, outstandingMinor: BigInt(l.outstandingMinor), monthlyPaymentMinor: BigInt(l.monthlyPaymentMinor), limitMinor: l.limitMinor !== undefined ? BigInt(l.limitMinor) : null, currency: cur })) }),
                    this.prisma.assetRecord.createMany({ data: d.assets.map((x) => ({ customerId: cid, applicationId: id, kind: x.kind, description: x.description, valueMinor: BigInt(x.valueMinor), currency: cur })) }),
                ]);
                if (d.bank) {
                    const b = await this.customers.addBankAccount(auth, meta, cid, { holderName: d.bank.holderName, country: d.bank.country, currency: cur, accountIdentifier: d.bank.accountIdentifier, routing: d.bank.routing, bankName: d.bank.bankName });
                    stored = { ...d, bank: { bankAccountId: b.id, last4: b.last4, holderName: b.holderName } };
                }
                break;
            }
            case 'CREDIT_AUTHORIZATION': {
                const consents = await this.prisma.consentRecord.findMany({ where: { id: { in: d.consentIds }, customerId: cid, granted: true, withdrawnAt: null } });
                const req = await this.requirements(auth, id);
                const have = new Set(consents.map((c) => c.purpose));
                const missing = req.consents.filter((p) => !have.has(p) && p !== 'AUTOMATED_DECISIONING' && p !== 'BIOMETRIC_LIVENESS');
                if (missing.length)
                    throw new http_1.DomainError('CONSENT_MISSING', 'Required permissions are missing', 422, { missing });
                const disc = await this.prisma.generatedDocument.findFirst({ where: { id: d.disclosureVersionId, customerId: cid, applicationId: id, acknowledgedAt: { not: null } } });
                if (!disc)
                    throw new http_1.DomainError('DISCLOSURE_NOT_ACKNOWLEDGED', 'Please read the required disclosures first', 422);
                stored = { consentIds: d.consentIds, disclosureId: disc.id, acknowledgedAt: d.acknowledgedAt };
                break;
            }
            case 'COMPLIANCE_CHECKS': {
                if (!d.actingOnOwnBehalf)
                    throw new http_1.DomainError('THIRD_PARTY_APPLICATION', 'Applications on behalf of someone else cannot be accepted online', 422);
                if (d.pepDeclaration !== 'NO')
                    await this.prisma.application.update({ where: { id }, data: { riskFlags: { push: 'PEP_DECLARED' } } });
                break;
            }
            case 'REVIEW': {
                const required = ORDER.slice(0, ORDER.indexOf('REVIEW')).filter((k) => k !== 'DOCUMENTS');
                const miss = required.filter((k) => !app.completedSteps.includes(k) && k !== 'LOAN_SELECTION');
                if (miss.length)
                    throw new http_1.DomainError('STEPS_INCOMPLETE', 'Some steps are not complete', 422, { missing: miss });
                break;
            }
        }
        await this.prisma.$transaction([
            this.prisma.applicationAnswer.upsert({ where: { applicationId_stepKey: { applicationId: id, stepKey } }, update: { data: stored, version: { increment: 1 } }, create: { applicationId: id, stepKey, data: stored } }),
            this.prisma.application.update({ where: { id }, data: { completedSteps: [...new Set([...app.completedSteps, stepKey])], currentStep: Math.max(app.currentStep, idx + 2) } }),
        ]);
        await this.audit.record({ event: 'APPLICATION_STEP_SAVED', ...this.audit.fromAuth(auth, meta), customerId: cid, resource: 'application', resourceId: id, action: 'UPDATE', details: { step: stepKey } });
        return this.view(auth, id);
    }
    /** Step 7: documents are uploaded via /me/documents; this marks the step complete only when all mandatory documents exist and are clean. */
    async completeDocuments(auth, id) {
        const app = await this.own(auth, id);
        const req = await this.requirements(auth, id);
        const docs = await this.prisma.document.findMany({ where: { applicationId: id, deletedAt: null, status: { not: 'REJECTED' } }, select: { kind: true } });
        const have = new Set(docs.map((d) => d.kind));
        const missing = req.documents.filter((r) => !r.optional && !have.has(r.kind)).map((r) => r.kind);
        if (missing.length)
            throw new http_1.DomainError('DOCUMENTS_MISSING', 'Some required documents are missing', 422, { missing });
        await this.prisma.application.update({ where: { id }, data: { completedSteps: [...new Set([...app.completedSteps, 'DOCUMENTS'])], currentStep: Math.max(app.currentStep, 8) } });
        return this.view(auth, id);
    }
    // ---------------------------------------------------------------- disclosure + agreement (steps 8, 11)
    async presentDisclosure(auth, id, type) {
        const app = await this.own(auth, id);
        const prof = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: auth.customerId } });
        const cfg = await this.products.configByVersion(app.productVersionId);
        const { generated, markdown } = await this.agreements.generate({ type, scope: { country: app.country, region: app.region, language: prof.preferredLanguage, category: app.product.category }, customerId: auth.customerId, applicationId: id, uploadedBy: auth.user.id, title: type.replace(/_/g, ' ').toLowerCase(),
            vars: { country: app.country, applicantName: `${prof.legalFirstName ?? ''} ${prof.legalLastName ?? ''}`.trim(), amountMinor: (0, http_1.num)(app.amountMinor), currency: app.currency, termPeriods: app.termPeriods, frequency: app.frequency, productName: app.product.name, rateType: cfg.rateType, purpose: app.purpose ?? '', reference: app.reference } });
        return { id: generated.id, type, markdown };
    }
    // ---------------------------------------------------------------- submit (step 12)
    async submit(auth, meta, id, signatureId) {
        const app = await this.own(auth, id);
        if (app.status !== 'DRAFT')
            throw new http_1.DomainError('NOT_EDITABLE', 'This application has already been submitted', 409);
        const need = ORDER.filter((k) => !['SUBMISSION', 'AGREEMENT'].includes(k));
        const miss = need.filter((k) => !app.completedSteps.includes(k));
        if (miss.length)
            throw new http_1.DomainError('STEPS_INCOMPLETE', 'Some steps are not complete', 422, { missing: miss });
        const sig = await this.prisma.agreementSignature.findFirst({ where: { id: signatureId, signerUserId: auth.user.id, document: { applicationId: id, customerId: auth.customerId } }, include: { document: true } });
        if (!sig)
            throw new http_1.DomainError('AGREEMENT_NOT_SIGNED', 'Please sign the application agreement', 422);
        if (app.expiresAt && app.expiresAt < new Date())
            throw new http_1.DomainError('EXPIRED', 'This application has expired. Please start a new one.', 410);
        const data = { answers: Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data])), productVersionId: app.productVersionId, signatureId };
        const sha256 = (0, node_crypto_1.createHash)('sha256').update(JSON.stringify(data)).digest('hex');
        const last = await this.prisma.applicationSnapshot.findFirst({ where: { applicationId: id }, orderBy: { version: 'desc' } });
        await this.prisma.$transaction([
            this.prisma.applicationSnapshot.create({ data: { applicationId: id, version: (last?.version ?? 0) + 1, data: data, sha256 } }),
            this.prisma.application.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), snapshotHash: sha256, completedSteps: { set: [...new Set([...app.completedSteps, 'AGREEMENT', 'SUBMISSION'])] }, currentStep: 12 } }),
            this.prisma.applicationEvent.create({ data: { applicationId: id, kind: 'SUBMITTED', fromStatus: 'DRAFT', toStatus: 'SUBMITTED', actorType: 'CUSTOMER', actorId: auth.user.id } }),
        ]);
        await this.audit.record({ event: 'APPLICATION_SUBMITTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'SUBMIT', details: { snapshot: sha256 } });
        await this.outbox.add('application.submitted', 'application', id, { id, country: app.country, category: app.product.category, amountMinor: (0, http_1.num)(app.amountMinor), currency: app.currency, termPeriods: app.termPeriods });
        await this.notify.send({ event: 'APPLICATION_SUBMITTED', userId: auth.user.id, vars: { reference: app.reference } });
        await this.queue.add(queue_service_1.QUEUES.COMPLIANCE, 'application.pipeline', { applicationId: id }, { jobId: `pipeline:${id}` });
        return { reference: app.reference, status: 'SUBMITTED' };
    }
    async withdraw(auth, meta, id, reason) {
        const app = await this.own(auth, id);
        if (['DISBURSED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'].includes(app.status))
            throw new http_1.DomainError('NOT_WITHDRAWABLE', 'This application cannot be withdrawn', 409);
        await this.prisma.$transaction([
            this.prisma.application.update({ where: { id }, data: { status: 'WITHDRAWN', withdrawnReason: reason } }),
            this.prisma.applicationEvent.create({ data: { applicationId: id, kind: 'WITHDRAWN', fromStatus: app.status, toStatus: 'WITHDRAWN', actorType: 'CUSTOMER', actorId: auth.user.id } }),
        ]);
        await this.audit.record({ event: 'APPLICATION_WITHDRAWN', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'UPDATE' });
        return { ok: true };
    }
    async respondToInformationRequest(auth, id, requestId) {
        await this.own(auth, id);
        const r = await this.prisma.informationRequest.update({ where: { id: requestId }, data: { status: 'RESPONDED', respondedAt: new Date() } });
        await this.prisma.application.update({ where: { id }, data: { status: 'UNDER_REVIEW' } });
        return r;
    }
};
exports.ApplicationsService = ApplicationsService;
exports.ApplicationsService = ApplicationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, outbox_service_1.OutboxService, compliance_service_1.ComplianceService,
        products_service_1.ProductsService, customers_service_1.CustomersService, agreements_service_1.AgreementsService, notification_service_1.NotificationService,
        queue_service_1.QueueService, fraud_service_1.FraudService])
], ApplicationsService);
//# sourceMappingURL=applications.service.js.map