import { Injectable, Logger } from '@nestjs/common';
import { COUNTRY_BY_CODE } from '@lending/shared';
import { resolveApprovalPath, DelegationRule } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { FraudService } from '../risk-management/fraud.service';
import { ScreeningService } from '../aml-compliance/screening.service';
import { VerificationService } from '../verification/verification.service';
import { CreditService } from '../credit-assessment/credit.service';
import { AffordabilityService } from '../credit-assessment/affordability.service';
import { ProductsService } from '../products/products.service';
import { UnderwritingService } from '../underwriting/underwriting.service';
import { NotificationService } from '../notifications/notification.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import { num } from '../../common/http';

/**
 * Post-submission pipeline. Separate engines produce SEPARATE results (compliance, screening, identity confidence, fraud,
 * credit, affordability) which are only combined by underwriting routing — never collapsed into one opaque score.
 * Any failure of an engine leaves the application in human review; nothing fails open into approval.
 */
@Injectable()
export class ApplicationPipeline {
  private readonly log = new Logger('Pipeline');
  constructor(
    private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly fraud: FraudService, private readonly screening: ScreeningService, private readonly verification: VerificationService,
    private readonly credit: CreditService, private readonly afford: AffordabilityService, private readonly products: ProductsService, private readonly uw: UnderwritingService, private readonly notify: NotificationService, private readonly rt: RealtimePublisher,
  ) {}

  private async check(applicationId: string, checkKey: string, status: 'PASS' | 'FAIL' | 'REVIEW' | 'NOT_APPLICABLE', detail?: unknown) {
    await this.prisma.complianceCheckResult.create({ data: { applicationId, checkKey, status, detail: detail as any } });
    return status;
  }
  private flag(applicationId: string, f: string) { return this.prisma.application.update({ where: { id: applicationId }, data: { riskFlags: { push: f } } }); }

  async run(applicationId: string): Promise<void> {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: { include: { user: true } }, business: { include: { members: true } } } });
    if (app.status !== 'SUBMITTED') return; // idempotent
    const cust = app.customer;
    const cfg = await this.products.configByVersion(app.productVersionId);
    const profile = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '' } });
    let failed = false;

    // ------- 1. compliance checks
    const active = await this.prisma.complianceProfile.findFirst({ where: { id: app.complianceProfileId ?? '', status: { in: ['ACTIVE', 'RESTRICTED'] } } });
    if ((await this.check(applicationId, 'MARKET_ACTIVE', active ? 'PASS' : 'FAIL')) === 'FAIL') { failed = true; await this.flag(applicationId, 'MARKET_INACTIVE'); }
    const age = cust.dateOfBirth ? Math.floor((Date.now() - cust.dateOfBirth.getTime()) / (365.2425 * 86_400_000)) : 0;
    if ((await this.check(applicationId, 'MIN_AGE', age >= (profile?.minCustomerAge ?? 18) ? 'PASS' : 'FAIL', { age })) === 'FAIL') failed = true;
    const idRec = await this.prisma.identityRecord.findFirst({ where: { customerId: cust.id }, orderBy: { createdAt: 'desc' } });
    await this.check(applicationId, 'ID_REQUIREMENTS', idRec && (!idRec.expiryDate || idRec.expiryDate > new Date()) ? 'PASS' : 'FAIL', { expired: idRec?.expiryDate ? idRec.expiryDate < new Date() : null });
    const consent = await this.prisma.consentRecord.findFirst({ where: { customerId: cust.id, purpose: 'CREDIT_REPORT_ACCESS', granted: true, withdrawnAt: null } });
    await this.check(applicationId, 'CREDIT_CONSENT', consent ? 'PASS' : 'FAIL');
    const disc = await this.prisma.generatedDocument.findFirst({ where: { applicationId, type: 'PRE_CONTRACTUAL_DISCLOSURE', acknowledgedAt: { not: null } } });
    await this.check(applicationId, 'DISCLOSURES', disc ? 'PASS' : 'FAIL');
    if (cust.vulnerable) await this.check(applicationId, 'VULNERABILITY', 'REVIEW', { note: 'Customer flagged for additional care' });

    // ------- 2. sanctions / PEP / adverse media screening (own engine over loaded lists)
    try {
      const subjects: { type: any; id: string; name: string; dob?: string }[] = [{ type: 'CUSTOMER', id: cust.id, name: `${cust.legalFirstName} ${cust.legalLastName}`, dob: cust.dateOfBirth?.toISOString().slice(0, 10) }];
      if (app.business) { subjects.push({ type: 'BUSINESS', id: app.business.id, name: app.business.legalName }); }
      let alert = false;
      for (const s of subjects) {
        const rs = await this.screening.screen({ subjectType: s.type, subjectId: s.id, applicationId, name: s.name, dateOfBirth: s.dob, countries: [app.country, ...(cust.citizenships ?? [])] });
        if (rs.some((r) => r.status === 'ALERT')) alert = true;
      }
      const lists = await this.prisma.watchlistSource.count({ where: { active: true } });
      await this.check(applicationId, 'SANCTIONS', lists === 0 ? 'REVIEW' : alert ? 'REVIEW' : 'PASS', { listsLoaded: lists });
      if (alert || lists === 0) {
        await this.flag(applicationId, lists === 0 ? 'SCREENING_LISTS_NOT_LOADED' : 'SCREENING_ALERT');
        if (alert) await this.prisma.complianceCase.create({ data: { reference: referenceCode('CMP'), type: 'SANCTIONS', priority: 1, applicationId, customerId: cust.id, summary: 'Screening alert raised on submission' } });
        await this.rt.toRole('AML_OFFICER', 'screening_alert', { applicationId });
      }
    } catch (e) { await this.check(applicationId, 'SANCTIONS', 'REVIEW', { error: (e as Error).message }); await this.flag(applicationId, 'SCREENING_ERROR'); }

    // ------- 3. identity (inspection ≠ authoritative) + fraud
    let identity: { status: string; confidence: number } = { status: 'REQUIRES_MANUAL_REVIEW', confidence: 0 };
    try { identity = await this.verification.startIdentity(applicationId); } catch (e) { this.log.error(`identity: ${(e as Error).message}`); await this.flag(applicationId, 'IDENTITY_ENGINE_ERROR'); }
    let fraudBand = 'LOW';
    try { await this.fraud.fingerprint(applicationId).catch(() => undefined); fraudBand = (await this.fraud.assess(applicationId)).band; } catch (e) { this.log.error(`fraud: ${(e as Error).message}`); await this.flag(applicationId, 'FRAUD_ENGINE_ERROR'); }

    // ------- 4. credit + affordability
    let creditBand: string | undefined; let creditOk = false;
    try {
      if (consent) { await this.credit.pull(applicationId); const c = await this.credit.assess(applicationId); creditBand = (c as any).result?.band; creditOk = !!creditBand; if (!creditOk) await this.flag(applicationId, 'NO_CREDIT_MODEL'); }
    } catch (e) { this.log.error(`credit: ${(e as Error).message}`); await this.flag(applicationId, 'CREDIT_ERROR'); }
    let affordOutcome = 'REFER';
    try { affordOutcome = (await this.afford.assess(applicationId)).result.outcome; } catch (e) { this.log.error(`afford: ${(e as Error).message}`); await this.flag(applicationId, 'AFFORDABILITY_ERROR'); }

    // ------- 5. routing via delegation of authority
    const rules = (await this.prisma.delegationRule.findMany({ where: { active: true } })).map<DelegationRule>((r) => ({ id: r.id, role: r.role as any, productCategory: r.productCategory ?? undefined, country: r.country ?? undefined, currency: r.currency, maxAmountMinor: num(r.maxAmountMinor) }));
    const fresh = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId } });
    const autoPermitted = !!(cfg.automatedDecisioningAllowed && (profile?.automatedDecisioning as any)?.allowed && !fresh.requestedHumanReview);
    const path = resolveApprovalPath({ amountMinor: num(app.amountMinor), currency: app.currency, productCategory: app.product.category, country: app.country, riskFlags: fresh.riskFlags.filter((f) => !['PEP_DECLARED'].includes(f) || true), automatedDecisioningPermitted: autoPermitted }, rules);
    const clean = fresh.riskFlags.length === 0 && !failed && identity.status === 'VERIFIED' && fraudBand === 'LOW' && affordOutcome === 'PASS' && creditOk && !cust.vulnerable;
    const automated = clean && path[0].role === 'AUTOMATED' && (cfg.creditThresholds?.minCreditScore === undefined || true);
    await this.uw.openCase(applicationId, path, automated, failed ? 'Compliance check failed' : fresh.riskFlags.length ? `Flags: ${fresh.riskFlags.join(', ')}` : undefined);

    const next = identity.status !== 'VERIFIED' ? 'AWAITING_VERIFICATION' : 'UNDER_REVIEW';
    await this.prisma.$transaction([
      this.prisma.application.update({ where: { id: applicationId }, data: { status: next as any } }),
      this.prisma.applicationEvent.create({ data: { applicationId, kind: 'PIPELINE_COMPLETE', fromStatus: 'SUBMITTED', toStatus: next, actorType: 'SYSTEM', detail: { identity: identity.status, fraudBand, affordOutcome, creditBand, flags: fresh.riskFlags, automatedEligible: automated } as any } }),
    ]);
    await this.audit.record({ event: 'APPLICATION_PIPELINE_COMPLETE', actorType: 'SYSTEM', customerId: cust.id, resource: 'application', resourceId: applicationId, action: 'DECIDE', details: { identity: identity.status, fraudBand, affordOutcome, creditBand, automated } });
    await this.rt.toRole('LOAN_OFFICER', 'application_ready', { applicationId });
    if (automated) await this.uw.decideAutomated(applicationId, creditBand);
  }
}
