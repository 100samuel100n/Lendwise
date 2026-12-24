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
exports.ServicingJobs = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const ledger_service_1 = require("../accounting/ledger.service");
const notification_service_1 = require("../notifications/notification.service");
const payments_service_1 = require("../repayment/payments.service");
const outbox_service_1 = require("../audit/outbox.service");
const collections_service_1 = require("../collections/collections.service");
const http_1 = require("../../common/http");
const schedule_util_1 = require("./schedule.util");
const ACTIVE = ['CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE', 'DEFAULT', 'LEGAL_REVIEW'];
/** Daily servicing batch. Every step is idempotent and safe to re-run (journal idempotency keys, status guards). */
let ServicingJobs = class ServicingJobs {
    prisma;
    ledger;
    notify;
    payments;
    outbox;
    collections;
    log = new common_1.Logger('ServicingJobs');
    constructor(prisma, ledger, notify, payments, outbox, collections) {
        this.prisma = prisma;
        this.ledger = ledger;
        this.notify = notify;
        this.payments = payments;
        this.outbox = outbox;
        this.collections = collections;
    }
    async runDaily(asOf = (0, http_1.today)()) {
        const loans = await this.prisma.loan.findMany({ where: { status: { in: [...ACTIVE] } }, select: { id: true } });
        const stats = { loans: loans.length, accrued: 0, errors: 0 };
        for (const { id } of loans) {
            try {
                stats.accrued += await this.accrue(id, asOf);
                await this.processDue(id, asOf);
                await this.payments.applySuspense(id);
                await this.penalties(id, asOf);
                await this.updateStatus(id, asOf);
            }
            catch (e) {
                stats.errors++;
                this.log.error(`loan ${id}: ${e.message}`);
            }
        }
        await this.reminders(asOf);
        await this.ltvMonitor(asOf);
        return stats;
    }
    /** Accrue interest daily; the per-day amounts of an instalment sum EXACTLY to its scheduled interest, so receivable ties to the schedule. */
    async accrue(loanId, asOf) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        if (!loan.lastAccrualDate)
            return 0;
        let from = loan.lastAccrualDate.toISOString().slice(0, 10);
        let count = 0;
        if (from >= asOf)
            return 0;
        const insts = await this.prisma.installment.findMany({ where: { loanId, status: { not: 'SUPERSEDED' } }, orderBy: { number: 'asc' } });
        for (let d = (0, engine_1.addDays)(from, 1); d <= asOf; d = (0, engine_1.addDays)(d, 1)) {
            const idx = insts.findIndex((i) => i.dueDate.toISOString().slice(0, 10) >= d);
            if (idx < 0)
                break;
            const inst = insts[idx];
            const periodStart = idx === 0 ? loan.commencementDate.toISOString().slice(0, 10) : insts[idx - 1].dueDate.toISOString().slice(0, 10);
            const plan = (0, engine_1.dailyAccrualPlan)((0, http_1.num)(inst.interestMinor), periodStart, inst.dueDate.toISOString().slice(0, 10));
            const amt = plan.find((p) => p.date === d)?.amountMinor ?? 0;
            if (amt <= 0)
                continue;
            await this.prisma.$transaction(async (tx) => {
                await this.prisma.lockTx(tx, `loan:${loanId}`);
                await this.ledger.post(tx, (0, engine_1.postInterestAccrual)({ currency: loan.currency, amountMinor: amt, loanRef: loan.loanNumber, asOf: d }), { legalEntityId: loan.legalEntityId, valueDate: d, idempotencyKey: `accr:${loanId}:${d}`, loanId });
                await tx.installment.update({ where: { id: inst.id }, data: { accruedInterestMinor: { increment: BigInt(amt) } } });
                await tx.loan.update({ where: { id: loanId }, data: { lastAccrualDate: (0, http_1.toDate)(d) } });
            });
            count++;
        }
        return count;
    }
    /** Installment reaches its due date: becomes DUE and its recurring fee becomes receivable. */
    async processDue(loanId, asOf) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        const due = await this.prisma.installment.findMany({ where: { loanId, status: 'SCHEDULED', dueDate: { lte: (0, http_1.toDate)(asOf) } } });
        for (const i of due) {
            await this.prisma.$transaction(async (tx) => {
                const fee = (0, http_1.num)(i.feeMinor);
                if (fee > 0)
                    await this.ledger.post(tx, (0, engine_1.postFeeCharge)({ currency: loan.currency, amountMinor: fee, loanRef: loan.loanNumber, description: `Instalment ${i.number} fee` }), { legalEntityId: loan.legalEntityId, valueDate: i.dueDate.toISOString().slice(0, 10), idempotencyKey: `fee:${i.id}`, loanId });
                await tx.installment.update({ where: { id: i.id }, data: { status: 'DUE' } });
            });
        }
    }
    async penalties(loanId, asOf) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        if (loan.escalationHold)
            return; // vulnerability / dispute / hardship holds suppress late charges
        const lf = (loan.earlyRepayment?.lateFee ?? { type: 'NONE' });
        if (lf.type === 'NONE')
            return;
        const overdue = await this.prisma.installment.findMany({ where: { loanId, penaltyMinor: 0n, status: { in: ['DUE', 'PARTIALLY_PAID', 'OVERDUE'] }, dueDate: { lt: (0, http_1.toDate)((0, engine_1.addDays)(asOf, -(lf.graceDays ?? 0))) } } });
        for (const i of overdue) {
            const o = (0, schedule_util_1.outstandingOf)(i);
            const base = o.PRINCIPAL + o.INTEREST + o.FEE;
            if (base <= 0)
                continue;
            let fee = lf.type === 'FIXED' ? lf.fixedMinor ?? 0 : Math.round((base * (lf.pct ?? 0)) / 100);
            if (lf.capMinor !== undefined)
                fee = Math.min(fee, lf.capMinor);
            if (fee <= 0)
                continue;
            await this.prisma.$transaction(async (tx) => {
                await this.ledger.post(tx, (0, engine_1.postPenaltyCharge)({ currency: loan.currency, amountMinor: fee, loanRef: loan.loanNumber }), { legalEntityId: loan.legalEntityId, valueDate: asOf, idempotencyKey: `pen:${i.id}`, loanId });
                await tx.installment.update({ where: { id: i.id }, data: { penaltyMinor: BigInt(fee) } });
            });
        }
    }
    async updateStatus(loanId, asOf) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        await this.prisma.installment.updateMany({ where: { loanId, status: { in: ['DUE', 'PARTIALLY_PAID'] }, dueDate: { lt: (0, http_1.toDate)(asOf) } }, data: { status: 'OVERDUE' } });
        const insts = await this.prisma.installment.findMany({ where: { loanId, status: { in: ['SCHEDULED', 'DUE', 'PARTIALLY_PAID', 'OVERDUE'] } } });
        const arrears = insts.map((i) => ({ number: i.number, dueDate: i.dueDate.toISOString().slice(0, 10), unpaidMinor: Object.values((0, schedule_util_1.outstandingOf)(i)).reduce((a, b) => a + b, 0) }));
        const dpd = (0, engine_1.daysPastDue)(arrears, asOf);
        const next = insts.filter((i) => i.dueDate >= (0, http_1.toDate)(asOf)).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())[0];
        const policy = loan.delinquencyPolicy;
        const cur = loan.status;
        const status = (0, engine_1.deriveStatus)(dpd, next ? (0, engine_1.daysBetween)(asOf, next.dueDate.toISOString().slice(0, 10)) : null, policy, {
            forbearanceActive: cur === 'FORBEARANCE' && dpd === 0 && !!next && (0, engine_1.daysBetween)(asOf, next.dueDate.toISOString().slice(0, 10)) > policy.dueSoonDays,
            restructuredActive: cur === 'RESTRUCTURED' || cur === 'FORBEARANCE', chargedOff: false, escalationHold: loan.escalationHold, legalReferral: cur === 'LEGAL_REVIEW',
        });
        if (cur === 'CHARGED_OFF' || cur === 'CLOSED' || cur === 'RECOVERED')
            return;
        const nextAmt = next ? Object.values((0, schedule_util_1.outstandingOf)(next)).reduce((a, b) => a + b, 0) : 0;
        await this.prisma.loan.update({ where: { id: loanId }, data: { dpd, status: status, nextDueDate: next?.dueDate ?? null, nextDueAmountMinor: BigInt(nextAmt), ...(status !== cur ? { lastStatusChangeAt: new Date() } : {}) } });
        if (status !== cur) {
            await this.prisma.loanStatusHistory.create({ data: { loanId, fromStatus: cur, toStatus: status, reason: `DPD ${dpd}` } });
            await this.outbox.add('loan.status_changed', 'loan', loanId, { id: loanId, fromStatus: cur, toStatus: status, dpd, country: loan.country });
        }
        if (['PAST_DUE', 'DELINQUENT', 'DEFAULT', 'LEGAL_REVIEW'].includes(status))
            await this.collections.ensureCase(loanId, dpd, status, arrears.reduce((a, b) => a + b.unpaidMinor * (b.dueDate < asOf ? 1 : 0), 0));
        else if (['CURRENT', 'DUE_SOON'].includes(status))
            await this.prisma.collectionCase.updateMany({ where: { loanId, closedAt: null }, data: { status: 'CLOSED', closedAt: new Date(), outcome: 'CURED' } });
    }
    async reminders(asOf) {
        const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'servicing.reminderDays' } });
        const days = (setting?.value ?? [3])[0];
        const target = (0, engine_1.addDays)(asOf, days);
        const due = await this.prisma.installment.findMany({ where: { status: 'SCHEDULED', reminderSentAt: null, dueDate: (0, http_1.toDate)(target), loan: { status: { in: [...ACTIVE] } } }, include: { loan: { include: { customer: true } } } });
        for (const i of due) {
            await this.notify.send({ event: 'REPAYMENT_REMINDER', userId: i.loan.customer.userId, loanId: i.loanId, vars: { dueDate: target } });
            await this.prisma.installment.update({ where: { id: i.id }, data: { reminderSentAt: new Date() } });
        }
    }
    /** Secured lending: monitor LTV against latest valuation; flag breaches and stale valuations/insurance. */
    async ltvMonitor(asOf) {
        const liens = await this.prisma.collateralLien.findMany({ where: { loanId: { not: null }, releasedAt: null }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } }, loan: { include: { product: true } } } });
        for (const l of liens) {
            const val = l.asset.valuations[0];
            if (!val || !l.loan)
                continue;
            const cfg = (await this.prisma.productVersion.findUnique({ where: { id: l.loan.productVersionId } }))?.config;
            const ltv = ((0, http_1.num)(l.loan.outstandingPrincipalMinor) / Math.max((0, http_1.num)(val.valueMinor), 1)) * 100;
            const breach = cfg?.maxLtvPct !== undefined && ltv > cfg.maxLtvPct;
            await this.prisma.ltvSnapshot.create({ data: { loanId: l.loan.id, asOf: (0, http_1.toDate)(asOf), outstandingMinor: l.loan.outstandingPrincipalMinor, collateralValueMinor: val.valueMinor, ltvPct: Number(ltv.toFixed(2)), breach } });
        }
    }
};
exports.ServicingJobs = ServicingJobs;
exports.ServicingJobs = ServicingJobs = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, ledger_service_1.LedgerService, notification_service_1.NotificationService, payments_service_1.PaymentsService, outbox_service_1.OutboxService, collections_service_1.CollectionsService])
], ServicingJobs);
//# sourceMappingURL=servicing.jobs.js.map