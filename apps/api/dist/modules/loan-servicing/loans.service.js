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
exports.LoansService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const two_person_service_1 = require("../authorization/two-person.service");
const ledger_service_1 = require("../accounting/ledger.service");
const payments_service_1 = require("../repayment/payments.service");
const http_1 = require("../../common/http");
const schedule_util_1 = require("./schedule.util");
const envelope_1 = require("../../infrastructure/encryption/envelope");
let LoansService = class LoansService {
    prisma;
    audit;
    policy;
    twoPerson;
    ledger;
    payments;
    constructor(prisma, audit, policy, twoPerson, ledger, payments) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.twoPerson = twoPerson;
        this.ledger = ledger;
        this.payments = payments;
    }
    brief(l) {
        return { id: l.id, loanNumber: l.loanNumber, status: l.status, currency: l.currency, country: l.country, originalPrincipalMinor: (0, http_1.num)(l.originalPrincipalMinor), outstandingPrincipalMinor: (0, http_1.num)(l.outstandingPrincipalMinor), annualRatePct: (0, http_1.dec)(l.annualRatePct), aprPct: (0, http_1.dec)(l.aprPct), frequency: l.frequency, termPeriods: l.termPeriods, nextDueDate: l.nextDueDate?.toISOString().slice(0, 10) ?? null, nextDueAmountMinor: (0, http_1.num)(l.nextDueAmountMinor), maturityDate: l.maturityDate?.toISOString().slice(0, 10) ?? null, dpd: l.dpd, autopay: l.autopay, product: l.product?.name };
    }
    async myLoans(customerId) {
        const rows = await this.prisma.loan.findMany({ where: { customerId, status: { not: 'PENDING_ACTIVATION' } }, include: { product: { select: { name: true } } }, orderBy: { createdAt: 'desc' } });
        return rows.map((l) => this.brief(l));
    }
    async myLoan(customerId, id) {
        const l = await this.prisma.loan.findFirst({ where: { id, customerId }, include: { product: { select: { name: true, category: true } } } });
        if (!l)
            throw (0, http_1.notFound)('Loan');
        const [insts, payments, arrears] = await Promise.all([
            this.prisma.installment.findMany({ where: { loanId: id, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } }),
            this.prisma.paymentTransaction.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 50 }),
            this.prisma.installment.findMany({ where: { loanId: id, status: 'OVERDUE' } }),
        ]);
        const held = (await this.prisma.paymentAllocation.findMany({ where: { loanId: id, bucket: 'UNAPPLIED', reversed: false } })).reduce((a, x) => a + (0, http_1.num)(x.amountMinor), 0);
        const hardship = await this.prisma.hardshipRequest.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 5 });
        return {
            ...this.brief(l), category: l.product.category, rateType: l.rateType, aprConvention: l.aprConvention, commencementDate: l.commencementDate, arrearsMinor: arrears.reduce((a, i) => a + Object.values((0, schedule_util_1.outstandingOf)(i)).reduce((x, y) => x + y, 0), 0), unappliedFundsMinor: held,
            schedule: insts.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), principalMinor: (0, http_1.num)(i.principalMinor), interestMinor: (0, http_1.num)(i.interestMinor), feeMinor: (0, http_1.num)(i.feeMinor), penaltyMinor: (0, http_1.num)(i.penaltyMinor), totalMinor: (0, http_1.num)(i.principalMinor + i.interestMinor + i.feeMinor + i.taxMinor + i.penaltyMinor), paidMinor: (0, http_1.num)(i.paidPrincipalMinor + i.paidInterestMinor + i.paidFeeMinor + i.paidTaxMinor + i.paidPenaltyMinor), status: i.status })),
            payments: payments.map((p) => ({ id: p.id, reference: p.reference, amountMinor: (0, http_1.num)(p.amountMinor), status: p.status, method: p.method, intent: p.intent, createdAt: p.createdAt })),
            hardshipRequests: hardship.map((h) => ({ id: h.id, status: h.status, requestedRelief: h.requestedRelief, createdAt: h.createdAt })),
            earlyRepayment: l.earlyRepayment ? { allowed: l.earlyRepayment.allowed, feeType: l.earlyRepayment.feeType } : null,
        };
    }
    async statement(customerId, id, from, to) {
        const l = await this.prisma.loan.findFirst({ where: { id, customerId } });
        if (!l)
            throw (0, http_1.notFound)('Loan');
        const entries = await this.prisma.journalLine.findMany({ where: { loanId: id, entry: { valueDate: { gte: from ? (0, http_1.toDate)(from) : undefined, lte: to ? (0, http_1.toDate)(to) : undefined } }, account: { logicalCode: { in: ['LOAN_PRINCIPAL_RECEIVABLE', 'INTEREST_RECEIVABLE', 'FEES_RECEIVABLE', 'PENALTY_RECEIVABLE'] } } }, include: { entry: true, account: true }, orderBy: { entry: { seq: 'asc' } } });
        return { loanNumber: l.loanNumber, currency: l.currency, lines: entries.map((e) => ({ date: e.entry.valueDate.toISOString().slice(0, 10), kind: e.entry.kind, memo: e.entry.memo, account: e.account.logicalCode, debitMinor: (0, http_1.num)(e.debitMinor), creditMinor: (0, http_1.num)(e.creditMinor) })) };
    }
    async setAutopay(customerId, loanId, enabled, bankAccountId) {
        const loan = await this.prisma.loan.findFirst({ where: { id: loanId, customerId } });
        if (!loan)
            throw (0, http_1.notFound)('Loan');
        if (enabled) {
            const bank = await this.prisma.bankAccount.findFirst({ where: { id: bankAccountId ?? '', customerId, status: 'VERIFIED' } });
            if (!bank)
                throw new http_1.DomainError('BANK_REQUIRED', 'Choose a verified bank account', 422);
            await this.prisma.directDebitMandate.create({ data: { loanId, customerId, bankAccountId: bank.id, reference: (0, envelope_1.referenceCode)('MND') } });
        }
        else
            await this.prisma.directDebitMandate.updateMany({ where: { loanId, status: 'ACTIVE' }, data: { status: 'CANCELLED', cancelledAt: new Date() } });
        await this.prisma.loan.update({ where: { id: loanId }, data: { autopay: enabled } });
        await this.audit.record({ event: enabled ? 'AUTOPAY_ENABLED' : 'AUTOPAY_DISABLED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'UPDATE' });
    }
    // ------------------------------------------------------------------- staff
    async staffList(auth, q) {
        this.policy.assert(auth, 'loan:read');
        const scope = auth.staff?.countries.includes('*') ? {} : { country: { in: auth.staff?.countries ?? [] } };
        const rows = await this.prisma.loan.findMany({ where: { ...scope, ...(q.status ? { status: q.status } : {}), ...(q.country ? { country: q.country } : {}), ...(q.q ? { loanNumber: { contains: q.q, mode: 'insensitive' } } : {}) }, include: { product: { select: { name: true } }, customer: { select: { legalFirstName: true, legalLastName: true } } }, orderBy: { createdAt: 'desc' }, take: q.take, skip: q.skip });
        return rows.map((l) => ({ ...this.brief(l), customerId: l.customerId, customer: `${l.customer.legalFirstName ?? ''} ${l.customer.legalLastName ?? ''}`.trim() }));
    }
    async staffDetail(auth, meta, id) {
        const l = await this.prisma.loan.findUnique({ where: { id }, include: { customer: { select: { id: true, legalFirstName: true, legalLastName: true, vulnerable: true } }, product: true } });
        if (!l)
            throw (0, http_1.notFound)('Loan');
        this.policy.assert(auth, 'loan:read', { country: l.country });
        await this.audit.record({ event: 'LOAN_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: l.customerId, resource: 'loan', resourceId: id, action: 'VIEW' });
        const view = await this.myLoan(l.customerId, id);
        const [mods, terms, hist, recon, liens] = await Promise.all([this.prisma.loanModification.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' } }), this.prisma.loanTerms.findMany({ where: { loanId: id }, orderBy: { version: 'desc' } }), this.prisma.loanStatusHistory.findMany({ where: { loanId: id }, orderBy: { createdAt: 'desc' }, take: 30 }), this.ledger.reconcileLoan(id), this.prisma.collateralLien.findMany({ where: { loanId: id }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } } } })]);
        return { ...view, customer: l.customer, modifications: mods, terms, statusHistory: hist, ledgerReconciliation: recon, collateral: liens.map((x) => ({ id: x.id, type: x.asset.type, description: x.asset.description, valueMinor: (0, http_1.num)(x.asset.valuations[0]?.valueMinor), registeredAt: x.registeredAt })) };
    }
    /** Restructure / rate reset / term extension / hardship relief. Two-person approval + a new schedule version + immutable modification record. */
    async restructure(auth, meta, loanId, d) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        this.policy.assert(auth, d.kind === 'RATE_RESET' ? 'loan:modify_terms' : 'loan:restructure', { country: loan.country });
        const payload = { loanId, ...d };
        let approvalId;
        try {
            approvalId = await this.twoPerson.consume(auth.user.id, 'LOAN_TERMS_MODIFICATION', 'loan', loanId, payload);
        }
        catch (e) {
            if (e.code !== 'TWO_PERSON_REQUIRED')
                throw e;
            const r = await this.twoPerson.request(auth, { action: 'LOAN_TERMS_MODIFICATION', resourceType: 'loan', resourceId: loanId, payload });
            return { pendingApproval: true, approvalRequestId: r.id };
        }
        await this.policy.assertSegregation('loan', loanId, auth.user.id, 'TERMS_MODIFY');
        const before = { annualRatePct: (0, http_1.dec)(loan.annualRatePct), outstandingPrincipalMinor: (0, http_1.num)(loan.outstandingPrincipalMinor), maturityDate: loan.maturityDate?.toISOString().slice(0, 10) };
        await this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `loan:${loanId}`);
            const insts = await tx.installment.findMany({ where: { loanId, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } });
            const settled = insts.filter((i) => i.status === 'PAID');
            const open = insts.filter((i) => i.status !== 'PAID');
            const lastPaid = settled[settled.length - 1];
            let principal = (0, http_1.num)(loan.outstandingPrincipalMinor);
            if (d.capitalizeArrears) {
                const past = open.filter((i) => i.dueDate <= new Date());
                const it = past.reduce((a, i) => a + (0, http_1.num)(i.interestMinor - i.paidInterestMinor), 0), fe = past.reduce((a, i) => a + (0, http_1.num)(i.feeMinor - i.paidFeeMinor), 0), pe = past.reduce((a, i) => a + (0, http_1.num)(i.penaltyMinor - i.paidPenaltyMinor), 0);
                const add = it + fe + pe;
                if (add > 0) {
                    const j = { kind: 'CAPITALISATION', currency: loan.currency, memo: `Capitalise arrears ${loan.loanNumber}`, lines: [{ account: engine_1.ACCOUNTS.LOAN_PRINCIPAL, debitMinor: add, creditMinor: 0 }, ...(it ? [{ account: engine_1.ACCOUNTS.INTEREST_RECEIVABLE, debitMinor: 0, creditMinor: it }] : []), ...(fe ? [{ account: engine_1.ACCOUNTS.FEES_RECEIVABLE, debitMinor: 0, creditMinor: fe }] : []), ...(pe ? [{ account: engine_1.ACCOUNTS.PENALTY_RECEIVABLE, debitMinor: 0, creditMinor: pe }] : [])] };
                    await this.ledger.post(tx, j, { legalEntityId: loan.legalEntityId, valueDate: (0, http_1.today)(), idempotencyKey: `cap:${loanId}:${approvalId}`, loanId, createdBy: auth.user.id });
                    principal += add;
                }
            }
            const unpaidPast = open.filter((i) => i.dueDate <= new Date()).some((i) => (0, http_1.num)(i.interestMinor - i.paidInterestMinor) > 0) && !d.capitalizeArrears;
            if (unpaidPast)
                throw new http_1.DomainError('ARREARS_PRESENT', 'Arrears must be paid or capitalised before restructuring', 422);
            const remaining = (d.newRemainingPeriods ?? open.length) + (d.kind === 'PAYMENT_HOLIDAY' ? d.holidayPeriods ?? 0 : 0);
            const start = (lastPaid?.dueDate ?? loan.commencementDate).toISOString().slice(0, 10);
            const holiday = d.kind === 'PAYMENT_HOLIDAY' ? d.holidayPeriods ?? 0 : 0;
            const firstDue = (0, engine_1.addPeriods)(start, loan.frequency, 1 + holiday, new Date(start + 'T00:00:00Z').getUTCDate());
            const sched = (0, engine_1.generateSchedule)({ principalMinor: principal, currency: loan.currency, annualRatePct: d.newAnnualRatePct ?? loan.annualRatePct.toNumber(), termPeriods: remaining, frequency: loan.frequency, startDate: start, firstDueDate: firstDue, method: loan.interestMethod === 'FLAT_RATE' ? 'ANNUITY' : loan.interestMethod, dayCount: loan.dayCount, numberOffset: lastPaid?.number ?? 0 });
            await (0, schedule_util_1.persistSchedule)(tx, loanId, sched, d.kind, auth.user.id);
            const v = (await tx.loanTerms.findFirst({ where: { loanId }, orderBy: { version: 'desc' } }))?.version ?? 0;
            await tx.loanTerms.updateMany({ where: { loanId, supersededAt: null }, data: { supersededAt: new Date() } });
            await tx.loanTerms.create({ data: { loanId, version: v + 1, effectiveFrom: (0, http_1.toDate)((0, http_1.today)()), annualRatePct: d.newAnnualRatePct ?? loan.annualRatePct, remainingPeriods: remaining, frequency: loan.frequency, interestMethod: loan.interestMethod, reason: d.kind, approvedBy: auth.user.id, twoPersonRequestId: approvalId } });
            await tx.loan.update({ where: { id: loanId }, data: { annualRatePct: d.newAnnualRatePct ?? undefined, outstandingPrincipalMinor: BigInt(principal), maturityDate: (0, http_1.toDate)(sched.maturityDate), nextDueDate: (0, http_1.toDate)(sched.installments[0].dueDate), nextDueAmountMinor: BigInt(sched.installments[0].totalMinor), status: d.kind === 'PAYMENT_HOLIDAY' ? 'FORBEARANCE' : 'RESTRUCTURED', version: { increment: 1 }, escalationHold: false } });
            await tx.loanModification.create({ data: { loanId, kind: d.kind, requestedBy: auth.user.id, approvedBy: auth.user.id, twoPersonRequestId: approvalId, before: before, after: { annualRatePct: d.newAnnualRatePct ?? before.annualRatePct, remainingPeriods: remaining, maturityDate: sched.maturityDate, principal }, effectiveDate: (0, http_1.toDate)((0, http_1.today)()), reason: d.reason } });
            await tx.loanStatusHistory.create({ data: { loanId, fromStatus: loan.status, toStatus: d.kind === 'PAYMENT_HOLIDAY' ? 'FORBEARANCE' : 'RESTRUCTURED', reason: d.reason, actorId: auth.user.id } });
        }, { timeout: 30_000 });
        await this.audit.record({ event: 'DUTY_TERMS_MODIFY', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'TERMS_MODIFY', reason: d.reason, details: { kind: d.kind, approvalId } });
        return { pendingApproval: false };
    }
    /** Waivers/write-downs of interest, fees or penalties. Two-person. Posts a correcting entry — never edits history. */
    async waive(auth, meta, loanId, d) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        this.policy.assert(auth, 'loan:adjust_balance', { country: loan.country });
        const payload = { loanId, ...d };
        let approvalId;
        try {
            approvalId = await this.twoPerson.consume(auth.user.id, 'LOAN_BALANCE_ADJUSTMENT', 'loan', loanId, payload);
        }
        catch (e) {
            if (e.code !== 'TWO_PERSON_REQUIRED')
                throw e;
            const r = await this.twoPerson.request(auth, { action: 'LOAN_BALANCE_ADJUSTMENT', resourceType: 'loan', resourceId: loanId, payload });
            return { pendingApproval: true, approvalRequestId: r.id };
        }
        const col = { PENALTY: ['penaltyMinor', 'paidPenaltyMinor', engine_1.ACCOUNTS.PENALTY_INCOME, engine_1.ACCOUNTS.PENALTY_RECEIVABLE], FEE: ['feeMinor', 'paidFeeMinor', engine_1.ACCOUNTS.FEE_INCOME, engine_1.ACCOUNTS.FEES_RECEIVABLE], INTEREST: ['interestMinor', 'paidInterestMinor', engine_1.ACCOUNTS.INTEREST_INCOME, engine_1.ACCOUNTS.INTEREST_RECEIVABLE] }[d.bucket];
        await this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `loan:${loanId}`);
            const insts = await tx.installment.findMany({ where: { loanId, status: { in: ['DUE', 'PARTIALLY_PAID', 'OVERDUE'] } }, orderBy: { dueDate: 'asc' } });
            let left = d.amountMinor;
            for (const i of insts) {
                const open = (0, http_1.num)(i[col[0]] - i[col[1]]);
                const w = Math.min(open, left);
                if (w > 0) {
                    await tx.installment.update({ where: { id: i.id }, data: { [col[0]]: { decrement: BigInt(w) } } });
                    left -= w;
                }
                if (!left)
                    break;
            }
            if (left > 0)
                throw new http_1.DomainError('WAIVER_EXCEEDS_OUTSTANDING', 'Waiver exceeds outstanding amount', 422);
            await this.ledger.post(tx, { kind: 'WAIVER', currency: loan.currency, memo: `Waiver ${d.bucket} ${loan.loanNumber}`, lines: [{ account: col[2], debitMinor: d.amountMinor, creditMinor: 0 }, { account: col[3], debitMinor: 0, creditMinor: d.amountMinor }] }, { legalEntityId: loan.legalEntityId, valueDate: (0, http_1.today)(), idempotencyKey: `waive:${loanId}:${approvalId}`, loanId, createdBy: auth.user.id });
            await tx.loanModification.create({ data: { loanId, kind: 'WAIVER', requestedBy: auth.user.id, approvedBy: auth.user.id, twoPersonRequestId: approvalId, before: {}, after: d, effectiveDate: (0, http_1.toDate)((0, http_1.today)()), reason: d.reason } });
        });
        await this.audit.record({ event: 'LOAN_BALANCE_ADJUSTED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'ADJUST', reason: d.reason, details: { bucket: d.bucket, amountMinor: d.amountMinor, approvalId } });
        return { pendingApproval: false };
    }
    async chargeOff(auth, meta, loanId, reason) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        this.policy.assert(auth, 'collections:legal_refer', { country: loan.country });
        const pol = loan.delinquencyPolicy;
        if (!pol?.chargeOffFromDays || loan.dpd < pol.chargeOffFromDays)
            throw new http_1.DomainError('NOT_ELIGIBLE', `Charge-off requires ${pol?.chargeOffFromDays ?? 'a configured threshold of'}+ days past due`, 422);
        await this.prisma.$transaction(async (tx) => {
            await this.prisma.lockTx(tx, `loan:${loanId}`);
            const lines = await tx.journalLine.findMany({ where: { loanId }, include: { account: true } });
            const bal = (c) => Number(lines.filter((l) => l.account.logicalCode === c).reduce((a, l) => a + l.debitMinor - l.creditMinor, 0n));
            await this.ledger.post(tx, (0, engine_1.postChargeOff)({ currency: loan.currency, principalMinor: bal('LOAN_PRINCIPAL_RECEIVABLE'), interestMinor: bal('INTEREST_RECEIVABLE'), feesMinor: bal('FEES_RECEIVABLE'), penaltyMinor: bal('PENALTY_RECEIVABLE'), loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId, valueDate: (0, http_1.today)(), idempotencyKey: `chargeoff:${loanId}`, loanId, createdBy: auth.user.id });
            await tx.loan.update({ where: { id: loanId }, data: { status: 'CHARGED_OFF', lastStatusChangeAt: new Date() } });
            await tx.loanStatusHistory.create({ data: { loanId, fromStatus: loan.status, toStatus: 'CHARGED_OFF', reason, actorId: auth.user.id } });
        });
        await this.audit.record({ event: 'LOAN_CHARGED_OFF', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'CHARGE_OFF', reason });
    }
    async recordRecovery(auth, meta, loanId, amountMinor, source) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        this.policy.assert(auth, 'payment:post', { country: loan.country });
        if (loan.status !== 'CHARGED_OFF')
            throw new http_1.DomainError('NOT_CHARGED_OFF', 'Recoveries are recorded only on charged-off loans', 409);
        await this.prisma.$transaction(async (tx) => {
            await this.ledger.post(tx, (0, engine_1.postRecovery)({ currency: loan.currency, amountMinor, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId, valueDate: (0, http_1.today)(), idempotencyKey: `recovery:${loanId}:${Date.now()}`, loanId, createdBy: auth.user.id });
            await tx.recoveryRecord.create({ data: { loanId, amountMinor: BigInt(amountMinor), currency: loan.currency, source } });
        });
        await this.audit.record({ event: 'RECOVERY_RECORDED', ...this.audit.fromAuth(auth, meta), customerId: loan.customerId, resource: 'loan', resourceId: loanId, action: 'CREATE', details: { amountMinor, source } });
    }
};
exports.LoansService = LoansService;
exports.LoansService = LoansService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, two_person_service_1.TwoPersonService, ledger_service_1.LedgerService, payments_service_1.PaymentsService])
], LoansService);
//# sourceMappingURL=loans.service.js.map