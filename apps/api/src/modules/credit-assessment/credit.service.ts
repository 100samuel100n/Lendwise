import { Inject, Injectable } from '@nestjs/common';
import { Scorecard, scoreCard } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DocumentService } from '../documents/document.service';
import { ModelsService } from '../risk-management/models.service';
import { CREDIT_BUREAU, CreditBureauPort } from '../../integrations/adapters';
import { DomainError, num } from '../../common/http';

/**
 * Credit assessment: (1) consent-gated bureau pull via the CreditBureauPort, (2) scorecard from an APPROVED model with
 * reason codes. Credit score is one input — it is never the whole decision (affordability is assessed separately).
 */
@Injectable()
export class CreditService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly docs: DocumentService, private readonly models: ModelsService, @Inject(CREDIT_BUREAU) private readonly bureau: CreditBureauPort) {}

  async pull(applicationId: string, actorId?: string) {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: true, product: true } });
    const consent = await this.prisma.consentRecord.findFirst({ where: { customerId: app.customerId, purpose: 'CREDIT_REPORT_ACCESS', granted: true, withdrawnAt: null }, orderBy: { grantedAt: 'desc' } });
    if (!consent) throw new DomainError('CONSENT_REQUIRED', 'Customer authorisation for credit report access is missing or withdrawn', 422);
    const idRec = await this.prisma.identityRecord.findFirst({ where: { customerId: app.customerId, identifierToken: { not: null } }, orderBy: { createdAt: 'desc' } });
    const addr = await this.prisma.address.findFirst({ where: { customerId: app.customerId, isCurrent: true, kind: 'RESIDENTIAL' } });
    const summary = await this.bureau.pull({ country: app.country, applicationId, consentId: consent.id, identifierToken: idRec?.identifierToken ?? undefined, subject: { firstName: app.customer.legalFirstName ?? '', lastName: app.customer.legalLastName ?? '', dateOfBirth: app.customer.dateOfBirth?.toISOString().slice(0, 10) ?? '', postalCode: addr?.postalCode } });
    const rep = await this.prisma.creditReport.create({ data: { customerId: app.customerId, applicationId, bureau: summary.bureau, reportRef: summary.reportRef, consentId: consent.id, summary: summary as any, pulledBy: actorId, expiresAt: new Date(Date.now() + 30 * 86_400_000) } });
    await this.audit.record({ event: 'CREDIT_REPORT_PULLED', actorType: actorId ? 'STAFF' : 'SYSTEM', actorId, customerId: app.customerId, resource: 'credit_report', resourceId: rep.id, action: 'CREATE', details: { bureau: summary.bureau, simulated: summary.simulated, consentId: consent.id } });
    return { report: rep, summary };
  }

  async assess(applicationId: string, extraFacts: Record<string, unknown> = {}) {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true } });
    const rep = await this.prisma.creditReport.findFirst({ where: { applicationId }, orderBy: { pulledAt: 'desc' } });
    const sc = await this.models.scorecard(app.country, app.product.category);
    if (!sc) return { assessment: null, reason: 'NO_APPROVED_SCORECARD' as const };
    const s = (rep?.summary ?? {}) as any;
    const facts: Record<string, unknown> = {
      bureau_score: s.score, delinquencies_24m: s.delinquencies24m, max_delinquency_days: s.maxDelinquencyDays, utilisation_pct: s.utilisationPct, credit_history_months: s.creditHistoryMonths,
      inquiries_6m: s.inquiries6m, defaults: s.defaults, bankruptcies: s.bankruptcies, loan_amount_minor: num(app.amountMinor), term_periods: app.termPeriods, ...extraFacts,
    };
    const r = scoreCard(facts, sc.card as Scorecard);
    const row = await this.prisma.creditAssessment.create({ data: { applicationId, modelId: sc.id, score: r.score, band: r.band, indicativePdPct: r.indicativePdPct, contributions: r.contributions as any, adverseReasons: r.adverseReasons as any, facts: facts as any } });
    return { assessment: row, result: r };
  }
}
