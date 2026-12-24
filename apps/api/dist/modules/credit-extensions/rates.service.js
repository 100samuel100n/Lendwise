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
exports.RatesService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const loans_service_1 = require("../loan-servicing/loans.service");
const http_1 = require("../../common/http");
const ACTIVE = ['CURRENT', 'DUE_SOON', 'PAST_DUE', 'DELINQUENT', 'RESTRUCTURED', 'FORBEARANCE'];
const round6 = (n) => Math.round(n * 1e6) / 1e6;
/**
 * Variable-rate management.
 *  1. Staff (or a feed adapter) record published reference-rate observations (SONIA, SOFR, EURIBOR, …).
 *  2. The daily job finds variable-rate loans whose product references that rate, computes  reference + spread  (within floor/cap),
 *     and — if it differs from the loan's current rate — creates a RateReset effective after the contractual notice period and
 *     notifies the customer.
 *  3. On/after the effective date a person with `loan:modify_terms` applies it. Applying goes through LoansService.restructure
 *     (two-person approval, new schedule version, immutable modification record) — rates never change silently.
 */
let RatesService = class RatesService {
    prisma;
    audit;
    policy;
    notify;
    loans;
    log = new common_1.Logger('RateResets');
    constructor(prisma, audit, policy, notify, loans) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
        this.loans = loans;
    }
    async record(auth, meta, d) {
        this.policy.assert(auth, 'rates:manage');
        if (!(d.ratePct > -5 && d.ratePct < 100))
            throw new http_1.DomainError('IMPLAUSIBLE_RATE', 'Rate looks implausible — check the value (percent, e.g. 4.25)', 422);
        const name = d.name.trim().toUpperCase();
        const existing = await this.prisma.referenceRateValue.findUnique({ where: { name_effectiveDate: { name, effectiveDate: (0, http_1.toDate)(d.effectiveDate) } } });
        if (existing)
            throw new http_1.DomainError('ALREADY_RECORDED', 'A value for this rate and date already exists; published observations are not overwritten', 409);
        const r = await this.prisma.referenceRateValue.create({ data: { name, effectiveDate: (0, http_1.toDate)(d.effectiveDate), ratePct: d.ratePct, source: d.source, enteredBy: auth.user.id } });
        await this.audit.record({ event: 'REFERENCE_RATE_RECORDED', ...this.audit.fromAuth(auth, meta), resource: 'reference_rate', resourceId: r.id, action: 'CREATE', details: { name, ratePct: d.ratePct } });
        return { id: r.id };
    }
    async list(auth, name) {
        this.policy.assert(auth, 'rates:manage');
        return (await this.prisma.referenceRateValue.findMany({ where: name ? { name: name.toUpperCase() } : {}, orderBy: [{ effectiveDate: 'desc' }], take: 200 })).map((r) => ({ id: r.id, name: r.name, effectiveDate: r.effectiveDate.toISOString().slice(0, 10), ratePct: (0, http_1.dec)(r.ratePct), source: r.source }));
    }
    /** Daily job. Idempotent: at most one open reset per loan. */
    async planResets(asOf = (0, http_1.today)()) {
        const loans = await this.prisma.loan.findMany({ where: { rateType: 'VARIABLE', status: { in: [...ACTIVE] } }, include: { rateResets: { where: { appliedAt: null } } } });
        let created = 0;
        for (const loan of loans) {
            try {
                if (loan.rateResets.length)
                    continue;
                const pv = await this.prisma.productVersion.findUnique({ where: { id: loan.productVersionId } });
                const c = (pv?.config ?? {});
                if (!c.referenceRate)
                    continue;
                const ref = await this.prisma.referenceRateValue.findFirst({ where: { name: c.referenceRate.toUpperCase(), effectiveDate: { lte: (0, http_1.toDate)(asOf) } }, orderBy: { effectiveDate: 'desc' } });
                if (!ref)
                    continue;
                let next = (0, http_1.dec)(ref.ratePct) + (c.rateSpreadPct ?? 0);
                if (c.rateFloorPct !== undefined)
                    next = Math.max(next, c.rateFloorPct);
                if (c.rateCapPct !== undefined)
                    next = Math.min(next, c.rateCapPct);
                next = round6(next);
                if (Math.abs(next - (0, http_1.dec)(loan.annualRatePct)) < 0.0001)
                    continue;
                const eff = (0, engine_1.addDays)(asOf, c.rateChangeNoticeDays ?? 30);
                await this.prisma.rateReset.create({ data: { loanId: loan.id, effectiveDate: (0, http_1.toDate)(eff), referenceRate: ref.ratePct, newRatePct: next, noticeSentAt: new Date() } });
                await this.prisma.customerProfile.findUnique({ where: { id: loan.customerId }, select: { userId: true } }).then((cp) => cp && this.notify.send({ event: 'RATE_CHANGE_NOTICE', userId: cp.userId, loanId: loan.id, vars: { reference: loan.loanNumber, effective: eff } }));
                created++;
            }
            catch (e) {
                this.log.error(`rate reset planning ${loan.id}: ${e.message}`);
            }
        }
        return { checked: loans.length, created };
    }
    async pending(auth) {
        this.policy.assert(auth, 'loan:read');
        const scope = auth.staff?.countries.includes('*') ? {} : { loan: { country: { in: auth.staff?.countries ?? [] } } };
        const rows = await this.prisma.rateReset.findMany({ where: { appliedAt: null, ...scope }, include: { loan: { select: { loanNumber: true, annualRatePct: true, country: true } } }, orderBy: { effectiveDate: 'asc' }, take: 200 });
        return rows.map((r) => ({ id: r.id, loanId: r.loanId, loanNumber: r.loan.loanNumber, currentRatePct: (0, http_1.dec)(r.loan.annualRatePct), newRatePct: (0, http_1.dec)(r.newRatePct), referenceRatePct: r.referenceRate === null ? null : (0, http_1.dec)(r.referenceRate), effectiveDate: r.effectiveDate.toISOString().slice(0, 10), due: r.effectiveDate <= new Date() }));
    }
    async apply(auth, meta, id) {
        const r = await this.prisma.rateReset.findUnique({ where: { id }, include: { loan: true } });
        if (!r)
            throw (0, http_1.notFound)('Rate reset');
        if (r.appliedAt)
            return { ok: true };
        if (r.effectiveDate > new Date())
            throw new http_1.DomainError('NOT_YET_EFFECTIVE', 'The notice period has not elapsed', 422);
        const res = await this.loans.restructure(auth, meta, r.loanId, { kind: 'RATE_RESET', newAnnualRatePct: (0, http_1.dec)(r.newRatePct), reason: `Reference-rate reset (${(0, http_1.dec)(r.referenceRate ?? 0)}% + spread)` });
        if (res?.pendingApproval)
            return res; // second person must approve, then call again
        await this.prisma.rateReset.update({ where: { id }, data: { appliedAt: new Date() } });
        await this.audit.record({ event: 'RATE_RESET_APPLIED', ...this.audit.fromAuth(auth, meta), resource: 'loan', resourceId: r.loanId, action: 'UPDATE', details: { newRatePct: (0, http_1.dec)(r.newRatePct) } });
        return { ok: true };
    }
};
exports.RatesService = RatesService;
exports.RatesService = RatesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService, loans_service_1.LoansService])
], RatesService);
//# sourceMappingURL=rates.service.js.map