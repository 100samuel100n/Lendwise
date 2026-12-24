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
exports.ModelsService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const http_1 = require("../../common/http");
/**
 * Model governance: every scoring model/scorecard/rule-set is versioned, owned, validated by someone other than the author,
 * approved by someone other than the validator, monitored (PSI / Gini / KS / override rate) and retired when it drifts.
 * Only APPROVED versions can score live applications. Models produce explainable reason codes; ML models (if added) must
 * implement the same contract and are decision-SUPPORT only.
 */
let ModelsService = class ModelsService {
    prisma;
    audit;
    constructor(prisma, audit) {
        this.prisma = prisma;
        this.audit = audit;
    }
    async approved(kind, country, category) {
        const models = await this.prisma.riskModel.findMany({ where: { kind, status: 'APPROVED' }, orderBy: { createdAt: 'desc' } });
        return models.find((m) => { const s = m.scope; return (!s?.countries || s.countries.includes(country)) && (!s?.categories || s.categories.includes(category)); }) ?? null;
    }
    async fraudRules(country, category) {
        const m = await this.approved('FRAUD', country, category);
        return m ? { id: m.id, rules: m.config.rules } : { id: null, rules: engine_1.DEFAULT_FRAUD_RULES };
    }
    async scorecard(country, category) {
        const m = await this.approved('CREDIT', country, category);
        return m ? { id: m.id, card: m.config } : null;
    }
    list(q) {
        return this.prisma.riskModel.findMany({ where: { ...(q.kind ? { kind: q.kind } : {}), ...(q.status ? { status: q.status } : {}) }, orderBy: { createdAt: 'desc' }, include: { validations: true, performance: { orderBy: { periodEnd: 'desc' }, take: 3 } } });
    }
    async create(auth, meta, d) {
        const m = await this.prisma.riskModel.create({ data: { kind: d.kind, name: d.name, version: d.version, config: d.config, scope: d.scope, owner: d.owner, createdBy: auth.user.id } });
        await this.audit.record({ event: 'MODEL_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: m.id, action: 'CREATE', details: { kind: d.kind, name: d.name, version: d.version } });
        return m;
    }
    async validate(auth, meta, id, v) {
        const m = await this.prisma.riskModel.findUnique({ where: { id } });
        if (!m)
            throw (0, http_1.notFound)('Model');
        if (m.createdBy === auth.user.id)
            throw (0, http_1.forbidden)('The author cannot validate their own model', 'FOUR_EYES');
        await this.prisma.modelValidation.create({ data: { modelId: id, validator: auth.user.id, method: v.method, findings: v.findings, metrics: v.metrics, outcome: v.outcome } });
        await this.prisma.riskModel.update({ where: { id }, data: { status: v.outcome === 'FAILED' ? 'DRAFT' : 'IN_VALIDATION' } });
        await this.audit.record({ event: 'MODEL_VALIDATED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'REVIEW', details: { outcome: v.outcome } });
    }
    async approve(auth, meta, id) {
        const m = await this.prisma.riskModel.findUnique({ where: { id }, include: { validations: true } });
        if (!m)
            throw (0, http_1.notFound)('Model');
        const val = m.validations.find((x) => x.outcome !== 'FAILED');
        if (!val)
            throw new http_1.DomainError('VALIDATION_REQUIRED', 'An independent validation is required before approval', 422);
        if (val.validator === auth.user.id || m.createdBy === auth.user.id)
            throw (0, http_1.forbidden)('Approver must be independent of author and validator', 'FOUR_EYES');
        await this.prisma.riskModel.updateMany({ where: { kind: m.kind, name: m.name, status: 'APPROVED' }, data: { status: 'RETIRED' } });
        await this.prisma.riskModel.update({ where: { id }, data: { status: 'APPROVED', approvedBy: auth.user.id, approvedAt: new Date() } });
        await this.audit.record({ event: 'MODEL_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'DECIDE' });
    }
    async suspend(auth, meta, id, reason) {
        await this.prisma.riskModel.update({ where: { id }, data: { status: 'SUSPENDED' } });
        await this.audit.record({ event: 'MODEL_SUSPENDED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'UPDATE', reason });
    }
    /**
     * Monitoring: compares score distribution of the last period vs the development baseline (PSI) and, where outcomes exist,
     * Gini/KS. Breaches raise alerts for the model owner. Run monthly by the worker.
     */
    async snapshot(modelId, scores, baselineProportions, bins, outcomes) {
        const counts = new Array(bins.length + 1).fill(0);
        for (const s of scores) {
            let b = bins.findIndex((x) => s < x);
            if (b < 0)
                b = bins.length;
            counts[b]++;
        }
        const actual = counts.map((c) => c / Math.max(scores.length, 1));
        const p = (0, engine_1.psi)(baselineProportions, actual);
        const g = outcomes ? (0, engine_1.gini)(scores, outcomes) : null;
        const k = outcomes ? (0, engine_1.ks)(scores, outcomes) : null;
        const alerts = [];
        if (p > 0.25)
            alerts.push('PSI_MAJOR_DRIFT');
        else if (p > 0.1)
            alerts.push('PSI_MODERATE_DRIFT');
        if (g !== null && Number.isFinite(g) && g < 0.3)
            alerts.push('LOW_DISCRIMINATION');
        const end = new Date();
        const start = new Date(Date.now() - 30 * 86_400_000);
        return this.prisma.modelPerformanceSnapshot.create({ data: { modelId, periodStart: start, periodEnd: end, sampleSize: scores.length, psi: p, gini: g !== null && Number.isFinite(g) ? g : null, ks: k !== null && Number.isFinite(k) ? k : null, alerts } });
    }
    defaults() { return { fraudRules: engine_1.DEFAULT_FRAUD_RULES, identityConfig: engine_1.DEFAULT_IDENTITY_CONFIG }; }
};
exports.ModelsService = ModelsService;
exports.ModelsService = ModelsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService])
], ModelsService);
//# sourceMappingURL=models.service.js.map