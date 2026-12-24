"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OriginationService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const outbox_service_1 = require("../audit/outbox.service");
const policy_service_1 = require("../authorization/policy.service");
const two_person_service_1 = require("../authorization/two-person.service");
const ledger_service_1 = require("../accounting/ledger.service");
const treasury_service_1 = require("../treasury/treasury.service");
const products_service_1 = require("../products/products.service");
const notification_service_1 = require("../notifications/notification.service");
const realtime_service_1 = require("../../infrastructure/realtime/realtime.service");
const customers_service_1 = require("../customers/customers.service");
const adapters_1 = require("../../integrations/adapters");
const pricing_1 = require("../products/pricing");
const schedule_util_1 = require("../loan-servicing/schedule.util");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const engine_2 = require("@lending/engine");
const common_2 = require("@nestjs/common");
let OriginationService = class OriginationService {
    prisma;
    audit;
    outbox;
    policy;
    twoPerson;
    ledger;
    treasury;
    products;
    notify;
    rt;
    customers;
    rail;
    constructor(prisma, audit, outbox, policy, twoPerson, ledger, treasury, products, notify, rt, customers, rail) {
        this.prisma = prisma;
        this.audit = audit;
        this.outbox = outbox;
        this.policy = policy;
        this.twoPerson = twoPerson;
        this.ledger = ledger;
        this.treasury = treasury;
        this.products = products;
        this.notify = notify;
        this.rt = rt;
        this.customers = customers;
        this.rail = rail;
    }
    // ------------------------------------------------------------------ customer accepts the offer
    async acceptOffer(auth, meta, applicationId, signatureId) {
        const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId: auth.customerId } });
        if (!app)
            throw (0, http_1.notFound)('Application');
        if (app.status !== 'OFFER_ISSUED')
            throw new http_1.DomainError('NO_OPEN_OFFER', 'There is no open offer', 409);
        if (app.expiresAt && app.expiresAt < new Date()) {
            await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'EXPIRED' } });
            throw new http_1.DomainError('OFFER_EXPIRED', 'This offer has expired', 410);
        }
        const sig = await this.prisma.agreementSignature.findFirst({ where: { id: signatureId, signerUserId: auth.user.id, document: { applicationId, type: 'LOAN_AGREEMENT', customerId: auth.customerId } } });
        if (!sig)
            throw new http_1.DomainError('AGREEMENT_NOT_SIGNED', 'Please sign the loan agreement to accept', 422);
        await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status: 'OFFER_ACCEPTED' } }), this.prisma.applicationEvent.create({ data: { applicationId, kind: 'OFFER_ACCEPTED', fromStatus: 'OFFER_ISSUED', toStatus: 'OFFER_ACCEPTED', actorType: 'CUSTOMER', actorId: auth.user.id, detail: { signatureId } } })]);
        await this.audit.record({ event: 'OFFER_ACCEPTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: applicationId, action: 'ACCEPT', details: { signatureId } });
        return this.checkReadiness(applicationId);
    }
    async declineOffer(auth, meta, applicationId) {
        const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId: auth.customerId, status: 'OFFER_ISSUED' } });
        if (!app)
            throw (0, http_1.notFound)('Offer');
        await this.prisma.application.update({ where: { id: applicationId }, data: { status: 'WITHDRAWN', withdrawnReason: 'OFFER_DECLINED' } });
        await this.audit.record({ event: 'OFFER_DECLINED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: applicationId, action: 'UPDATE' });
    }
    // ------------------------------------------------------------------ readiness gate (conditions, KYC, bank, security, guarantors)
    async checkReadiness(applicationId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: true } });
        if (!['OFFER_ACCEPTED', 'CONDITIONS_PENDING'].includes(app.status))
            return { ready: false, blockers: ['Application is not awaiting disbursement'], status: app.status };
        const blockers = [];
        const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
        const conds = (dec?.conditions ?? []).filter((c) => !c.satisfiedAt);
        conds.forEach((c) => blockers.push(`Condition outstanding: ${c.description}`));
        if (app.customer.identityStatus !== 'VERIFIED')
            blockers.push('Identity not verified');
        const answer = await this.prisma.applicationAnswer.findUnique({ where: { applicationId_stepKey: { applicationId, stepKey: 'FINANCIAL_PROFILE' } } });
        const bankId = answer?.data?.bank?.bankAccountId;
        const bank = bankId ? await this.prisma.bankAccount.findFirst({ where: { id: bankId, customerId: app.customerId } }) : await this.prisma.bankAccount.findFirst({ where: { customerId: app.customerId, status: 'VERIFIED' }, orderBy: { createdAt: 'desc' } });
        if (!bank)
            blockers.push('No payout bank account');
        else {
            if (bank.status !== 'VERIFIED')
                blockers.push('Payout bank account not verified');
            if (bank.cooldownUntil && bank.cooldownUntil > new Date())
                blockers.push(`Payout account cooling-off until ${bank.cooldownUntil.toISOString().slice(0, 16)}`);
        }
        const cfg = await this.products.configByVersion(app.productVersionId);
        if (cfg.secured) {
            const liens = await this.prisma.collateralLien.count({ where: { applicationId, registeredAt: { not: null } } });
            if (!liens)
                blockers.push('Security not yet registered');
        }
        const gs = await this.prisma.guarantor.count({ where: { applicationId, status: { notIn: ['VERIFIED'] } } });
        if (gs)
            blockers.push('Guarantor not yet verified');
        const status = blockers.length ? 'CONDITIONS_PENDING' : 'READY_FOR_DISBURSEMENT';
        if (status !== app.status) {
            await this.prisma.$transaction([this.prisma.application.update({ where: { id: applicationId }, data: { status } }), this.prisma.applicationEvent.create({ data: { applicationId, kind: status, fromStatus: app.status, toStatus: status, actorType: 'SYSTEM' } })]);
            await this.rt.toUser(app.customer.userId, 'application_status', { applicationId, status });
        }
        if (!blockers.length)
            await this.createDisbursementPlan(applicationId, bank.id);
        return { ready: !blockers.length, blockers, status };
    }
    async satisfyCondition(auth, meta, applicationId, code) {
        this.policy.assert(auth, 'application:conditional_offer');
        const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
        if (!dec)
            throw (0, http_1.notFound)('Decision');
        const conds = (dec.conditions ?? []).map((c) => (c.code === code ? { ...c, satisfiedAt: new Date().toISOString(), satisfiedBy: auth.user.id } : c));
        // decisions are append-only: record satisfaction as an event rather than mutating the decision row
        await this.prisma.applicationEvent.create({ data: { applicationId, kind: 'CONDITION_SATISFIED', actorType: 'STAFF', actorId: auth.user.id, detail: { code } } });
        await this.audit.record({ event: 'CONDITION_SATISFIED', ...this.audit.fromAuth(auth, meta), resource: 'application', resourceId: applicationId, action: 'UPDATE', details: { code } });
        void conds;
        return this.checkReadiness(applicationId);
    }
    // ------------------------------------------------------------------ plan: loan (pending activation) + disbursement
    async createDisbursementPlan(applicationId, bankAccountId) {
        const existing = await this.prisma.loan.findUnique({ where: { applicationId } });
        if (existing)
            return existing;
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: true } });
        const cfg = await this.products.configByVersion(app.productVersionId);
        const dec = await this.prisma.decision.findFirst({ where: { applicationId, decision: { in: ['APPROVE', 'CONDITIONAL_APPROVE'] } }, orderBy: { createdAt: 'desc' } });
        if (!dec)
            throw new http_1.DomainError('NO_DECISION', 'No approval on record', 409);
        const profile = await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId ?? '' } });
        const c = shared_1.COUNTRY_BY_CODE[app.country];
        const principal = (0, http_1.num)(dec.approvedAmountMinor ?? app.amountMinor);
        const term = dec.approvedTermPeriods ?? app.termPeriods;
        const rate = dec.approvedRatePct ? dec.approvedRatePct.toNumber() : (await this.products.rateFor(app.productId, cfg, undefined, principal, term)).ratePct;
        const { quote, fees } = (0, pricing_1.priceLoan)({ cfg, principalMinor: principal, termPeriods: term, frequency: app.frequency, annualRatePct: rate, startDate: (0, http_1.today)(), aprConvention: profile?.aprConvention ?? c.aprConvention, dayCount: profile?.dayCount ?? c.defaultDayCount });
        const entity = await this.ledger.defaultEntity(app.country);
        const bank = await this.prisma.bankAccount.findUniqueOrThrow({ where: { id: bankAccountId } });
        const loanPrincipal = principal + fees.financedMinor;
        return this.prisma.$transaction(async (tx) => {
            const loanId = crypto.randomUUID();
            const src = await this.treasury.reserve(tx, { loanId, amountMinor: principal - fees.upfrontDeductedMinor, currency: app.currency, country: app.country, category: app.product.category });
            const loan = await tx.loan.create({ data: { id: loanId, loanNumber: (0, envelope_1.referenceCode)('LN'), customerId: app.customerId, businessId: app.businessId, applicationId, productId: app.productId, productVersionId: app.productVersionId, legalEntityId: entity.id, fundingSourceId: src.id, country: app.country, region: app.region, currency: app.currency, originalPrincipalMinor: BigInt(loanPrincipal), outstandingPrincipalMinor: 0n, annualRatePct: rate, rateType: cfg.rateType, aprPct: quote.aprDisplay, aprConvention: profile?.aprConvention ?? c.aprConvention, interestMethod: cfg.interestMethod, dayCount: profile?.dayCount ?? c.defaultDayCount, frequency: app.frequency, termPeriods: term, allocationPolicy: { order: cfg.allocationOrder, allowPrepayment: cfg.earlyRepayment.allowed, overpayment: 'UNAPPLIED', prepaymentEffect: 'REDUCE_INSTALLMENT' }, delinquencyPolicy: cfg.delinquencyPolicy, earlyRepayment: { ...cfg.earlyRepayment, lateFee: cfg.lateFee, taxRatePct: cfg.taxRatePct ?? 0, fees: cfg.fees } } });
            const d = await tx.disbursement.create({ data: { reference: (0, envelope_1.referenceCode)('DSB'), loanId, applicationId, beneficiaryAccountId: bankAccountId, amountMinor: BigInt(principal), netAmountMinor: BigInt(principal - fees.upfrontDeductedMinor), currency: app.currency, settlementCurrency: bank.currency, fundingSourceId: src.id, status: 'PENDING_CHECKS', loanApprovedAt: dec.createdAt, agreementAcceptedAt: new Date() } });
            await tx.loan.update({ where: { id: loanId }, data: { disbursementId: d.id } });
            await this.audit.record({ event: 'DISBURSEMENT_PLANNED', actorType: 'SYSTEM', customerId: app.customerId, resource: 'disbursement', resourceId: d.id, action: 'CREATE', details: { loanId, principal } }, tx);
            return loan;
        });
    }
    // ------------------------------------------------------------------ finance workflow: checks → authorize → execute → settle
    queue(status) {
        return this.prisma.disbursement.findMany({ where: status ? { status: status } : { status: { in: ['PENDING_CHECKS', 'PENDING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED'] } }, orderBy: { createdAt: 'asc' }, include: { beneficiary: { select: { holderName: true, accountLast4: true, bankName: true, status: true, cooldownUntil: true, currency: true } } }, take: 200 })
            .then((rows) => rows.map((d) => ({ ...d, amountMinor: (0, http_1.num)(d.amountMinor), netAmountMinor: (0, http_1.num)(d.netAmountMinor), fxRate: d.fxRate?.toString() ?? null })));
    }
    /** Re-evaluates gate steps 1–4 from source data (never trusts earlier timestamps). */
    async runChecks(auth, meta, id) {
        const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id }, include: { beneficiary: true } });
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId } });
        const sig = await this.prisma.agreementSignature.findFirst({ where: { document: { applicationId: d.applicationId, type: 'LOAN_AGREEMENT' } } });
        const customer = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: app.customerId } });
        const problems = [];
        if (!['READY_FOR_DISBURSEMENT'].includes(app.status))
            problems.push('Application is not ready for disbursement');
        if (!sig)
            problems.push('Signed agreement missing');
        if (d.beneficiary.status !== 'VERIFIED')
            problems.push('Beneficiary account not verified');
        if (d.beneficiary.cooldownUntil && d.beneficiary.cooldownUntil > new Date())
            problems.push('Beneficiary account in cooling-off period');
        if (customer.identityStatus !== 'VERIFIED')
            problems.push('Customer identity not verified');
        const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
        if (!profile)
            problems.push('Market is not active (kill switch or expired permission)');
        const openAlert = await this.prisma.screeningResult.count({ where: { applicationId: d.applicationId, status: 'ALERT' } });
        if (openAlert)
            problems.push('Unresolved screening alert');
        const ok = problems.length === 0;
        await this.prisma.disbursement.update({ where: { id }, data: { status: ok ? 'PENDING_AUTHORIZATION' : 'PENDING_CHECKS', conditionsSatisfiedAt: ok ? new Date() : null, beneficiaryVerifiedAt: ok ? new Date() : null, agreementAcceptedAt: sig ? sig.signedAt : null } });
        await this.audit.record({ event: 'DISBURSEMENT_CHECKS_RUN', ...this.audit.fromAuth(auth, meta), resource: 'disbursement', resourceId: id, action: 'VERIFY', details: { ok, problems } });
        return { ok, problems };
    }
    async highValueThreshold(currency) {
        const s = await this.prisma.systemSetting.findUnique({ where: { key: 'disbursement.highValueThresholds' } });
        const v = s?.value?.[currency];
        return v ?? null;
    }
    async authorize(auth, meta, id) {
        const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
        if (d.status !== 'PENDING_AUTHORIZATION')
            throw new http_1.DomainError('INVALID_STATE', 'Disbursement is not awaiting authorization', 409);
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId }, include: { product: true } });
        this.policy.assert(auth, 'disbursement:authorize', { country: app.country });
        await this.policy.assertSegregation('application', d.applicationId, auth.user.id, 'DISBURSE_AUTHORIZE');
        const threshold = await this.highValueThreshold(d.currency);
        let twoPersonId;
        if (threshold !== null && (0, http_1.num)(d.amountMinor) >= threshold) {
            this.policy.assert(auth, 'disbursement:high_value_authorize');
            const payload = { disbursementId: id, amountMinor: (0, http_1.num)(d.amountMinor), currency: d.currency };
            try {
                twoPersonId = await this.twoPerson.consume(auth.user.id, 'HIGH_VALUE_DISBURSEMENT', 'disbursement', id, payload);
            }
            catch (e) {
                if (e.code !== 'TWO_PERSON_REQUIRED')
                    throw e;
                const r = await this.twoPerson.request(auth, { action: 'HIGH_VALUE_DISBURSEMENT', resourceType: 'disbursement', resourceId: id, payload });
                return { pendingApproval: true, approvalRequestId: r.id };
            }
        }
        const beneficiary = await this.customers.decryptBank(d.beneficiaryAccountId);
        const instructionHash = (0, envelope_1.sha256Hex)(JSON.stringify({ ref: d.reference, amt: (0, http_1.num)(d.netAmountMinor), cur: d.settlementCurrency, to: (0, envelope_1.sha256Hex)(beneficiary.account) }));
        await this.prisma.disbursement.update({ where: { id }, data: { status: 'AUTHORIZED', authorizedAt: new Date(), authorizedBy: auth.user.id, twoPersonRequestId: twoPersonId, instructionRecordedAt: new Date(), instructionHash } });
        await this.audit.record({ event: 'DUTY_DISBURSE_AUTHORIZE', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: d.applicationId, action: 'DISBURSE_AUTHORIZE', details: { disbursementId: id, instructionHash, highValue: !!twoPersonId } });
        return { pendingApproval: false };
    }
    /** The executor must be a DIFFERENT person from the authorizer. Payee details are decrypted only here, in memory. */
    async execute(auth, meta, id) {
        const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id }, include: { beneficiary: true } });
        if (d.status !== 'AUTHORIZED')
            throw new http_1.DomainError('INVALID_STATE', 'Disbursement is not authorized', 409);
        this.policy.assert(auth, 'disbursement:execute');
        if (d.authorizedBy === auth.user.id)
            throw (0, http_1.forbidden)('The person who authorized cannot execute the payout', 'SEGREGATION_OF_DUTIES');
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId } });
        const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
        if (!profile)
            throw new http_1.DomainError('MARKET_INACTIVE', 'Market is not active', 409);
        const rails = adapters_1.RAILS_BY_COUNTRY[app.country] ?? [];
        const allowed = profile.allowedDisbursementRails.length ? profile.allowedDisbursementRails : rails;
        const rail = allowed[0];
        if (!rail)
            throw new http_1.DomainError('NO_RAIL', 'No payment rail configured for this market', 422);
        const acct = await this.customers.decryptBank(d.beneficiaryAccountId);
        const r = await this.rail.submitCredit({ reference: d.reference, amountMinor: (0, http_1.num)(d.netAmountMinor), currency: d.settlementCurrency, rail, beneficiary: { name: d.beneficiary.holderName, account: acct.account, routing: acct.routing, country: d.beneficiary.country }, idempotencyKey: d.id });
        if (r.status === 'REJECTED') {
            await this.prisma.disbursement.update({ where: { id }, data: { status: 'FAILED', failureReason: r.reason ?? 'rail rejected' } });
            throw new http_1.DomainError('RAIL_REJECTED', 'The payment rail rejected the instruction', 422);
        }
        await this.prisma.disbursement.update({ where: { id }, data: { status: 'SUBMITTED', executedBy: auth.user.id, rail, railReference: r.railReference } });
        await this.audit.record({ event: 'DISBURSEMENT_SUBMITTED', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'disbursement', resourceId: id, action: 'DISBURSE_EXECUTE', details: { rail, railReference: r.railReference, simulated: r.simulated } });
        return { status: 'SUBMITTED', railReference: r.railReference, simulated: r.simulated };
    }
    /** Called on rail confirmation (webhook or finance after statement match). Activates the loan: schedule, ledger, funding, notifications. */
    async settle(actorId, id, opts = {}) {
        const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
        if (d.status === 'SETTLED')
            return { already: true };
        if (!['SUBMITTED', 'AUTHORIZED'].includes(d.status))
            throw new http_1.DomainError('INVALID_STATE', 'Disbursement is not in flight', 409);
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: d.loanId }, include: { product: true } });
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: d.applicationId }, include: { customer: true } });
        const cfg = await this.products.configByVersion(loan.productVersionId);
        const commence = (0, http_1.today)();
        const fees = (await Promise.resolve().then(() => __importStar(require('../products/pricing')))).computeFees(cfg, (0, http_1.num)(d.amountMinor));
        const principalWithFinanced = (0, http_1.num)(loan.originalPrincipalMinor);
        const sched = (0, engine_1.generateSchedule)({ principalMinor: principalWithFinanced, currency: loan.currency, annualRatePct: loan.annualRatePct.toNumber(), termPeriods: loan.termPeriods, frequency: loan.frequency, startDate: commence, method: loan.interestMethod, dayCount: loan.dayCount, recurringFeeMinor: fees.recurringPerInstallmentMinor });
        await this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `loan:${loan.id}`);
            const entity = loan.legalEntityId;
            // Fees settled through the loan (deducted from proceeds or financed) are recognised first, then the disbursement credits cash for the NET amount only.
            const viaLoan = fees.upfrontDeductedMinor + fees.financedMinor;
            const totalUp = viaLoan + fees.upfrontPaidMinor;
            const tax = totalUp ? Math.round((fees.taxOnUpfrontMinor * viaLoan) / totalUp) : 0;
            if (viaLoan > 0)
                await this.ledger.post(tx, (0, engine_2.postFeeCharge)({ currency: loan.currency, amountMinor: viaLoan - tax, taxMinor: tax, loanRef: loan.loanNumber, description: 'Origination fees' }), { legalEntityId: entity, valueDate: commence, idempotencyKey: `origfee:${d.id}`, loanId: loan.id });
            const draft = (0, engine_2.postDisbursement)({ currency: loan.currency, principalMinor: principalWithFinanced, feesDeductedFromProceedsMinor: viaLoan, loanRef: loan.loanNumber });
            const entry = await this.ledger.post(tx, draft, { legalEntityId: entity, valueDate: commence, idempotencyKey: `disb:${d.id}`, loanId: loan.id, disbursementId: d.id, createdBy: actorId ?? undefined });
            if (d.settlementCurrency !== loan.currency && opts.fxRate && opts.fundingRate) {
                const gain = Math.round((0, http_1.num)(d.netAmountMinor) * (opts.fundingRate - opts.fxRate));
                await tx.fxRealization.create({ data: { loanId: loan.id, disbursementId: d.id, fundingCurrency: loan.currency, settlementCurrency: d.settlementCurrency, loanCurrency: loan.currency, rateUsed: opts.fxRate, fundingRate: opts.fundingRate, gainLossMinor: BigInt(gain) } });
                if (gain !== 0)
                    await this.ledger.post(tx, (0, engine_2.postFxRealization)({ currency: loan.currency, gainMinor: gain, loanRef: loan.loanNumber }), { legalEntityId: entity, valueDate: commence, idempotencyKey: `fx:${d.id}`, loanId: loan.id });
            }
            await (0, schedule_util_1.persistSchedule)(tx, loan.id, sched, 'ORIGINATION', actorId ?? undefined);
            await tx.loanTerms.create({ data: { loanId: loan.id, version: 1, effectiveFrom: (0, http_1.toDate)(commence), annualRatePct: loan.annualRatePct, remainingPeriods: loan.termPeriods, frequency: loan.frequency, interestMethod: loan.interestMethod, reason: 'ORIGINATION', approvedBy: actorId } });
            const first = sched.installments[0];
            await tx.loan.update({ where: { id: loan.id }, data: { status: 'CURRENT', outstandingPrincipalMinor: BigInt(principalWithFinanced), commencementDate: (0, http_1.toDate)(commence), firstDueDate: (0, http_1.toDate)(first.dueDate), maturityDate: (0, http_1.toDate)(sched.maturityDate), nextDueDate: (0, http_1.toDate)(first.dueDate), nextDueAmountMinor: BigInt(first.totalMinor), interestPaidThrough: (0, http_1.toDate)(commence), lastAccrualDate: (0, http_1.toDate)(commence), lastStatusChangeAt: new Date() } });
            await tx.loanStatusHistory.create({ data: { loanId: loan.id, fromStatus: 'PENDING_ACTIVATION', toStatus: 'CURRENT', reason: 'Disbursed', actorId } });
            await tx.disbursement.update({ where: { id }, data: { status: 'SETTLED', journalEntryId: entry.id } });
            await tx.application.update({ where: { id: app.id }, data: { status: 'DISBURSED' } });
            await tx.applicationEvent.create({ data: { applicationId: app.id, kind: 'DISBURSED', fromStatus: 'READY_FOR_DISBURSEMENT', toStatus: 'DISBURSED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId } });
            await this.outbox.add('loan.activated', 'loan', loan.id, { id: loan.id, country: loan.country, currency: loan.currency, amountMinor: principalWithFinanced, termPeriods: loan.termPeriods, category: loan.product.category }, tx);
        }, { timeout: 30_000 });
        await this.audit.record({ event: 'LOAN_ACTIVATED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId, customerId: loan.customerId, resource: 'loan', resourceId: loan.id, action: 'CREATE', details: { disbursementId: d.id, principal: principalWithFinanced } });
        await this.notify.send({ event: 'DISBURSEMENT_STATUS', userId: app.customer.userId, loanId: loan.id });
        await this.rt.toUser(app.customer.userId, 'loan_activated', { loanId: loan.id });
        return { loanId: loan.id, status: 'CURRENT' };
    }
    async fail(auth, meta, id, reason) {
        const d = await this.prisma.disbursement.findUniqueOrThrow({ where: { id } });
        await this.prisma.$transaction(async (tx) => { await tx.disbursement.update({ where: { id }, data: { status: 'FAILED', failureReason: reason } }); await this.treasury.release(tx, d.loanId); await tx.loan.update({ where: { id: d.loanId }, data: { status: 'CLOSED', closureReason: 'DISBURSEMENT_FAILED', closedAt: new Date() } }); });
        await this.audit.record({ event: 'DISBURSEMENT_FAILED', ...this.audit.fromAuth(auth, meta), resource: 'disbursement', resourceId: id, action: 'UPDATE', reason });
    }
};
exports.OriginationService = OriginationService;
exports.OriginationService = OriginationService = __decorate([
    (0, common_1.Injectable)(),
    __param(11, (0, common_2.Inject)(adapters_1.PAYMENT_RAIL)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, outbox_service_1.OutboxService, policy_service_1.PolicyService, two_person_service_1.TwoPersonService,
        ledger_service_1.LedgerService, treasury_service_1.TreasuryService, products_service_1.ProductsService, notification_service_1.NotificationService, realtime_service_1.RealtimePublisher,
        customers_service_1.CustomersService, Object])
], OriginationService);
//# sourceMappingURL=origination.service.js.map