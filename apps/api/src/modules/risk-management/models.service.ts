import { Injectable } from '@nestjs/common';
import { DEFAULT_FRAUD_RULES, DEFAULT_IDENTITY_CONFIG, FraudRuleDef, Scorecard, auc, gini, ks, psi } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainError, forbidden, notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

/**
 * Model governance: every scoring model/scorecard/rule-set is versioned, owned, validated by someone other than the author,
 * approved by someone other than the validator, monitored (PSI / Gini / KS / override rate) and retired when it drifts.
 * Only APPROVED versions can score live applications. Models produce explainable reason codes; ML models (if added) must
 * implement the same contract and are decision-SUPPORT only.
 */
@Injectable()
export class ModelsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async approved(kind: 'CREDIT' | 'FRAUD' | 'IDENTITY', country: string, category: string) {
    const models = await this.prisma.riskModel.findMany({ where: { kind, status: 'APPROVED' }, orderBy: { createdAt: 'desc' } });
    return models.find((m) => { const s = m.scope as { countries?: string[]; categories?: string[] } | null; return (!s?.countries || s.countries.includes(country)) && (!s?.categories || s.categories.includes(category)); }) ?? null;
  }
  async fraudRules(country: string, category: string): Promise<{ id: string | null; rules: FraudRuleDef[] }> {
    const m = await this.approved('FRAUD', country, category);
    return m ? { id: m.id, rules: (m.config as any).rules as FraudRuleDef[] } : { id: null, rules: DEFAULT_FRAUD_RULES };
  }
  async scorecard(country: string, category: string): Promise<{ id: string; card: Scorecard } | null> {
    const m = await this.approved('CREDIT', country, category);
    return m ? { id: m.id, card: m.config as unknown as Scorecard } : null;
  }

  list(q: { kind?: string; status?: string }) {
    return this.prisma.riskModel.findMany({ where: { ...(q.kind ? { kind: q.kind as any } : {}), ...(q.status ? { status: q.status as any } : {}) }, orderBy: { createdAt: 'desc' }, include: { validations: true, performance: { orderBy: { periodEnd: 'desc' }, take: 3 } } });
  }
  async create(auth: AuthContext, meta: RequestMeta, d: { kind: string; name: string; version: string; config: any; scope?: any; owner?: string }) {
    const m = await this.prisma.riskModel.create({ data: { kind: d.kind as any, name: d.name, version: d.version, config: d.config, scope: d.scope, owner: d.owner, createdBy: auth.user.id } });
    await this.audit.record({ event: 'MODEL_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: m.id, action: 'CREATE', details: { kind: d.kind, name: d.name, version: d.version } });
    return m;
  }
  async validate(auth: AuthContext, meta: RequestMeta, id: string, v: { method: string; findings: string; metrics?: any; outcome: 'PASSED' | 'PASSED_WITH_CONDITIONS' | 'FAILED' }) {
    const m = await this.prisma.riskModel.findUnique({ where: { id } });
    if (!m) throw notFound('Model');
    if (m.createdBy === auth.user.id) throw forbidden('The author cannot validate their own model', 'FOUR_EYES');
    await this.prisma.modelValidation.create({ data: { modelId: id, validator: auth.user.id, method: v.method, findings: v.findings, metrics: v.metrics, outcome: v.outcome } });
    await this.prisma.riskModel.update({ where: { id }, data: { status: v.outcome === 'FAILED' ? 'DRAFT' : 'IN_VALIDATION' } });
    await this.audit.record({ event: 'MODEL_VALIDATED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'REVIEW', details: { outcome: v.outcome } });
  }
  async approve(auth: AuthContext, meta: RequestMeta, id: string) {
    const m = await this.prisma.riskModel.findUnique({ where: { id }, include: { validations: true } });
    if (!m) throw notFound('Model');
    const val = m.validations.find((x) => x.outcome !== 'FAILED');
    if (!val) throw new DomainError('VALIDATION_REQUIRED', 'An independent validation is required before approval', 422);
    if (val.validator === auth.user.id || m.createdBy === auth.user.id) throw forbidden('Approver must be independent of author and validator', 'FOUR_EYES');
    await this.prisma.riskModel.updateMany({ where: { kind: m.kind, name: m.name, status: 'APPROVED' }, data: { status: 'RETIRED' } });
    await this.prisma.riskModel.update({ where: { id }, data: { status: 'APPROVED', approvedBy: auth.user.id, approvedAt: new Date() } });
    await this.audit.record({ event: 'MODEL_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'DECIDE' });
  }
  async suspend(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    await this.prisma.riskModel.update({ where: { id }, data: { status: 'SUSPENDED' } });
    await this.audit.record({ event: 'MODEL_SUSPENDED', ...this.audit.fromAuth(auth, meta), resource: 'risk_model', resourceId: id, action: 'UPDATE', reason });
  }

  /**
   * Monitoring: compares score distribution of the last period vs the development baseline (PSI) and, where outcomes exist,
   * Gini/KS. Breaches raise alerts for the model owner. Run monthly by the worker.
   */
  async snapshot(modelId: string, scores: number[], baselineProportions: number[], bins: number[], outcomes?: (0 | 1)[]) {
    const counts = new Array(bins.length + 1).fill(0);
    for (const s of scores) { let b = bins.findIndex((x) => s < x); if (b < 0) b = bins.length; counts[b]++; }
    const actual = counts.map((c) => c / Math.max(scores.length, 1));
    const p = psi(baselineProportions, actual);
    const g = outcomes ? gini(scores, outcomes) : null;
    const k = outcomes ? ks(scores, outcomes) : null;
    const alerts: string[] = [];
    if (p > 0.25) alerts.push('PSI_MAJOR_DRIFT'); else if (p > 0.1) alerts.push('PSI_MODERATE_DRIFT');
    if (g !== null && Number.isFinite(g) && g < 0.3) alerts.push('LOW_DISCRIMINATION');
    const end = new Date(); const start = new Date(Date.now() - 30 * 86_400_000);
    return this.prisma.modelPerformanceSnapshot.create({ data: { modelId, periodStart: start, periodEnd: end, sampleSize: scores.length, psi: p, gini: g !== null && Number.isFinite(g) ? g : null, ks: k !== null && Number.isFinite(k) ? k : null, alerts } });
  }

  defaults() { return { fraudRules: DEFAULT_FRAUD_RULES, identityConfig: DEFAULT_IDENTITY_CONFIG }; }
}
