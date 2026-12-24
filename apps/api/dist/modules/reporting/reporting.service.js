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
exports.ReportingService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const object_storage_service_1 = require("../../infrastructure/storage/object-storage.service");
const audit_service_1 = require("../audit/audit.service");
const document_service_1 = require("../documents/document.service");
const policy_service_1 = require("../authorization/policy.service");
const two_person_service_1 = require("../authorization/two-person.service");
const http_1 = require("../../common/http");
let ReportingService = class ReportingService {
    prisma;
    storage;
    audit;
    docs;
    policy;
    twoPerson;
    log = new common_1.Logger('Reporting');
    constructor(prisma, storage, audit, docs, policy, twoPerson) {
        this.prisma = prisma;
        this.storage = storage;
        this.audit = audit;
        this.docs = docs;
        this.policy = policy;
        this.twoPerson = twoPerson;
    }
    async fx(from, to) {
        if (from === to)
            return 1;
        const r = await this.prisma.exchangeRate.findFirst({ where: { base: from, quote: to }, orderBy: { asOf: 'desc' } });
        if (r)
            return r.rate.toNumber();
        const inv = await this.prisma.exchangeRate.findFirst({ where: { base: to, quote: from }, orderBy: { asOf: 'desc' } });
        return inv ? 1 / inv.rate.toNumber() : null;
    }
    async overview(auth, reportingCurrency = 'USD') {
        this.policy.assert(auth, 'report:read');
        const since = new Date(Date.now() - 30 * 86_400_000);
        const [funnel, decisions, loans, alerts, dsrOverdue, complaintsOverdue, pendingApprovals, stale] = await Promise.all([
            this.prisma.application.groupBy({ by: ['status'], _count: true }),
            this.prisma.decision.groupBy({ by: ['decision', 'automated'], where: { createdAt: { gt: since } }, _count: true }),
            this.prisma.loan.groupBy({ by: ['country', 'currency', 'status'], _sum: { outstandingPrincipalMinor: true }, _count: true }),
            Promise.all([this.prisma.fraudAlert.count({ where: { status: 'OPEN' } }), this.prisma.screeningResult.count({ where: { status: 'ALERT' } }), this.prisma.complianceCase.count({ where: { status: { not: 'CLOSED' } } }), this.prisma.verificationCase.count({ where: { status: 'REQUIRES_MANUAL_REVIEW' } })]),
            this.prisma.dataSubjectRequest.count({ where: { dueAt: { lt: new Date() }, status: { in: ['RECEIVED', 'IDENTITY_CHECK', 'IN_PROGRESS'] } } }),
            this.prisma.complaint.count({ where: { resolveDueAt: { lt: new Date() }, status: { notIn: ['RESOLVED', 'CLOSED'] } } }),
            this.prisma.twoPersonRequest.count({ where: { status: 'PENDING', expiresAt: { gt: new Date() } } }),
            this.prisma.watchlistSource.count({ where: { active: true, loadedAt: { lt: new Date(Date.now() - 2 * 86_400_000) } } }),
        ]);
        const exposure = {};
        let npl = 0;
        let total = 0;
        const unconverted = [];
        for (const l of loans) {
            if (['CLOSED', 'PENDING_ACTIVATION', 'REFINANCED', 'RECOVERED'].includes(l.status))
                continue;
            const rate = await this.fx(l.currency, reportingCurrency);
            if (rate === null) {
                unconverted.push(l.currency);
                continue;
            }
            const v = ((0, http_1.num)(l._sum.outstandingPrincipalMinor) / 100) * rate;
            exposure[l.country] = (exposure[l.country] ?? 0) + v;
            total += v;
            if (['DEFAULT', 'LEGAL_REVIEW', 'CHARGED_OFF'].includes(l.status) || l.status === 'DELINQUENT')
                npl += l.status === 'DELINQUENT' ? 0 : v;
        }
        const hhi = total ? Object.values(exposure).reduce((a, v) => a + (v / total) ** 2, 0) * 10_000 : 0;
        return { reportingCurrency, funnel: funnel.map((f) => ({ status: f.status, count: f._count })), decisions30d: decisions.map((d) => ({ decision: d.decision, automated: d.automated, count: d._count })), portfolio: { totalExposure: Math.round(total), exposureByCountry: exposure, nplExposure: Math.round(npl), nplRatioPct: total ? Number(((npl / total) * 100).toFixed(2)) : 0, countryHHI: Math.round(hhi), unconvertedCurrencies: [...new Set(unconverted)] }, loanStatus: loans.map((l) => ({ country: l.country, currency: l.currency, status: l.status, count: l._count, outstandingMinor: (0, http_1.num)(l._sum.outstandingPrincipalMinor) })),
            operations: { openFraudAlerts: alerts[0], openScreeningAlerts: alerts[1], openComplianceCases: alerts[2], manualVerifications: alerts[3], dsrOverdue, complaintsOverdue, pendingApprovals, staleWatchlists: stale } };
    }
    async portfolio(auth, q) {
        this.policy.assert(auth, 'report:read');
        const loans = await this.prisma.loan.findMany({ where: { status: { notIn: ['CLOSED', 'PENDING_ACTIVATION', 'REFINANCED'] }, ...(q.country ? { country: q.country } : {}) }, include: { product: { select: { category: true, name: true } } } });
        const buckets = {};
        const byCategory = {};
        for (const l of loans) {
            const b = (0, engine_1.dpdBucket)(l.dpd);
            (buckets[b] ??= { count: 0, exposureMinor: 0 });
            buckets[b].count++;
            buckets[b].exposureMinor += (0, http_1.num)(l.outstandingPrincipalMinor);
            byCategory[l.product.category] = (byCategory[l.product.category] ?? 0) + (0, http_1.num)(l.outstandingPrincipalMinor);
        }
        return { loans: loans.length, dpdBuckets: buckets, byCategory };
    }
    /**
     * Stress test. Re-runs affordability for each performing loan's origination assessment with shocks (rate, income, expenses) and
     * reports how much exposure becomes unaffordable. Expected-loss needs PD/LGD inputs from risk — none are invented here.
     */
    async stressTest(auth, meta, d) {
        this.policy.assert(auth, 'report:stress_test');
        const loans = await this.prisma.loan.findMany({ where: { status: { in: ['CURRENT', 'DUE_SOON', 'PAST_DUE', 'RESTRUCTURED'] } }, select: { id: true, applicationId: true, currency: true, outstandingPrincipalMinor: true, country: true } });
        let exposure = 0, atRisk = 0, atRiskCount = 0, assessed = 0;
        for (const l of loans) {
            const a = await this.prisma.affordabilityAssessment.findFirst({ where: { applicationId: l.applicationId }, orderBy: { createdAt: 'desc' } });
            if (!a)
                continue;
            const input = a.input;
            exposure += (0, http_1.num)(l.outstandingPrincipalMinor);
            assessed++;
            const r = (0, engine_1.assessAffordability)({ ...input, policy: { minDisposableAfterLoanMinor: 0, stressScenarios: [{ name: d.name, rateShockPctPoints: d.rateShockPctPoints, incomeShockPct: d.incomeShockPct, expenseShockPct: d.expenseShockPct }] } });
            if (r.stress[0]?.status === 'FAIL') {
                atRisk += (0, http_1.num)(l.outstandingPrincipalMinor);
                atRiskCount++;
            }
        }
        const el = d.basePdPct !== undefined && d.lgdPct !== undefined ? Math.round(exposure * (d.basePdPct / 100) * (d.pdMultiplier ?? 1) * (d.lgdPct / 100)) : null;
        const results = { loansAssessed: assessed, exposureMinorByNativeCurrency: 'summed in native minor units — convert before aggregating across currencies', exposureMinor: exposure, atRiskExposureMinor: atRisk, atRiskLoans: atRiskCount, atRiskPct: exposure ? Number(((atRisk / exposure) * 100).toFixed(2)) : 0, expectedLossMinor: el, note: el === null ? 'Provide basePdPct and lgdPct from the approved risk model to estimate expected loss' : undefined };
        const run = await this.prisma.stressTestRun.create({ data: { name: d.name, scenario: d, results: results, runBy: auth.user.id } });
        await this.audit.record({ event: 'STRESS_TEST_RUN', ...this.audit.fromAuth(auth, meta), resource: 'stress_test', resourceId: run.id, action: 'CREATE' });
        return { id: run.id, ...results };
    }
    stressRuns() { return this.prisma.stressTestRun.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }); }
    // ---------------- regulatory report registry (CSV) ----------------
    definitions() {
        return [
            { key: 'LOAN_BOOK', title: 'Loan book snapshot', description: 'One row per loan: country, product category, currency, status, principal, rate, APR, DPD' },
            { key: 'DELINQUENCY', title: 'Delinquency report', description: 'Loans with DPD > 0 by bucket' },
            { key: 'COMPLAINTS', title: 'Complaints register', description: 'Complaints with SLA status, root cause and redress' },
        ];
    }
    async generate(auth, meta, d) {
        this.policy.assert(auth, 'report:regulatory');
        let rows = [];
        let header = [];
        const csv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        if (d.key === 'LOAN_BOOK' || d.key === 'DELINQUENCY') {
            const loans = await this.prisma.loan.findMany({ where: { ...(d.country ? { country: d.country } : {}), ...(d.key === 'DELINQUENCY' ? { dpd: { gt: 0 } } : { status: { not: 'PENDING_ACTIVATION' } }) }, include: { product: { select: { category: true, code: true } } } });
            header = ['loan_number', 'country', 'region', 'category', 'product', 'currency', 'status', 'original_principal', 'outstanding_principal', 'rate_pct', 'apr_pct', 'dpd', 'dpd_bucket', 'commencement', 'maturity'];
            rows = loans.map((l) => [l.loanNumber, l.country, l.region ?? '', l.product.category, l.product.code, l.currency, l.status, (0, http_1.num)(l.originalPrincipalMinor), (0, http_1.num)(l.outstandingPrincipalMinor), l.annualRatePct.toString(), l.aprPct.toString(), l.dpd, (0, engine_1.dpdBucket)(l.dpd), l.commencementDate?.toISOString().slice(0, 10) ?? '', l.maturityDate?.toISOString().slice(0, 10) ?? '']);
        }
        else if (d.key === 'COMPLAINTS') {
            const cs = await this.prisma.complaint.findMany({ where: { ...(d.country ? { country: d.country } : {}), createdAt: { gte: new Date(d.periodStart), lte: new Date(d.periodEnd) } } });
            header = ['reference', 'country', 'category', 'status', 'received', 'ack_due', 'acknowledged', 'resolve_due', 'closed', 'root_cause', 'redress_minor', 'vulnerable', 'regulator_referred'];
            rows = cs.map((c) => [c.reference, c.country, c.category, c.status, c.createdAt.toISOString(), c.ackDueAt.toISOString(), c.acknowledgedAt?.toISOString() ?? '', c.resolveDueAt.toISOString(), c.closedAt?.toISOString() ?? '', c.rootCause ?? '', c.redressMinor ? (0, http_1.num)(c.redressMinor) : 0, c.vulnerable ? 1 : 0, c.regulatorReferred ? 1 : 0]);
        }
        else
            throw new http_1.DomainError('UNKNOWN_REPORT', 'Unknown report', 422);
        const body = [header.join(','), ...rows.map((r) => r.map(csv).join(','))].join('\n');
        const docId = await this.docs.storeGenerated({ ownerCustomerId: undefined, kind: 'OTHER', title: `${d.key} ${d.periodStart}..${d.periodEnd}`, content: Buffer.from(body), mime: 'text/csv', country: d.country ?? 'XX', uploadedBy: auth.user.id }).catch(() => undefined);
        const run = await this.prisma.regulatoryReportRun.create({ data: { definitionKey: d.key, country: d.country, periodStart: new Date(d.periodStart), periodEnd: new Date(d.periodEnd), rowCount: rows.length, documentId: docId, generatedBy: auth.user.id } });
        await this.audit.record({ event: 'REGULATORY_REPORT_GENERATED', ...this.audit.fromAuth(auth, meta), resource: 'regulatory_report', resourceId: run.id, action: 'CREATE', details: { key: d.key, rows: rows.length } });
        return { id: run.id, rowCount: rows.length, csv: body };
    }
    runs() { return this.prisma.regulatoryReportRun.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }); }
    // ---------------- outbox relay → warehouse landing zone (pseudonymised events only) ----------------
    async relayOutbox(batch = 500) {
        const rows = await this.prisma.outboxEvent.findMany({ where: { publishedAt: null }, orderBy: { seq: 'asc' }, take: batch });
        if (!rows.length)
            return { published: 0 };
        const day = new Date().toISOString().slice(0, 10);
        const body = rows.map((r) => JSON.stringify({ seq: r.seq.toString(), topic: r.topic, aggregateType: r.aggregateType, aggregateId: r.aggregateId, at: r.createdAt, payload: r.payload })).join('\n');
        await this.storage.put(`warehouse/${day}/${rows[0].seq}-${rows[rows.length - 1].seq}.jsonl`, Buffer.from(body), { contentType: 'application/x-ndjson' });
        await this.prisma.outboxEvent.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { publishedAt: new Date(), attempts: { increment: 1 } } });
        return { published: rows.length };
    }
};
exports.ReportingService = ReportingService;
exports.ReportingService = ReportingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, object_storage_service_1.ObjectStorage, audit_service_1.AuditService, document_service_1.DocumentService, policy_service_1.PolicyService, two_person_service_1.TwoPersonService])
], ReportingService);
//# sourceMappingURL=reporting.service.js.map