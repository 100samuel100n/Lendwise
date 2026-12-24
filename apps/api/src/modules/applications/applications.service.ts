import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { APPLICATION_STEPS, COLLATERAL_TYPES, COUNTRY_BY_CODE, STEP_SCHEMAS, ProductConfig, collateralRequirement } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { OutboxService } from '../audit/outbox.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { ProductsService } from '../products/products.service';
import { CustomersService } from '../customers/customers.service';
import { AgreementsService } from '../agreements/agreements.service';
import { NotificationService } from '../notifications/notification.service';
import { QueueService, QUEUES } from '../../infrastructure/queue/queue.service';
import { FraudService } from '../risk-management/fraud.service';
import { DomainError, forbidden, notFound, num, toDate } from '../../common/http';
import { referenceCode } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';
import { documentRequirements } from './requirements';

const ORDER = APPLICATION_STEPS.map((s) => s.key) as string[];
const ID_PRIMARY_TYPES = ['NATIONAL_ID_CARD', 'STATE_ID', 'PROVINCIAL_ID', 'RESIDENCE_PERMIT'] as const;
const ID_SECOND_TYPES = ['DRIVING_LICENCE', 'PASSPORT'] as const;

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly outbox: OutboxService, private readonly compliance: ComplianceService,
    private readonly products: ProductsService, private readonly customers: CustomersService, private readonly agreements: AgreementsService, private readonly notify: NotificationService,
    private readonly queue: QueueService, private readonly fraud: FraudService,
  ) {}

  private async own(auth: AuthContext, id: string) {
    const app = await this.prisma.application.findFirst({ where: { id, customerId: auth.customerId }, include: { answers: true, product: true } });
    if (!app) throw notFound('Application');
    return app;
  }

  // ---------------------------------------------------------------- create (step 1)
  async create(auth: AuthContext, meta: RequestMeta, d: any) {
    const { versionId, cfg, product } = await this.products.activeConfig(d.productId);
    if (!cfg.countries.includes(d.country)) throw new DomainError('NOT_AVAILABLE', 'This loan is not available in your country', 422);
    // loans are sold country-wide: a state-specific compliance profile wins if there is one, otherwise any open market for the category in the country is enough
    const profile = (await this.compliance.activeProfile(d.country, d.region ?? null, product.category)) ?? (await this.compliance.anyActiveProfile(d.country, product.category));
    if (!profile) throw new DomainError('MARKET_UNAVAILABLE', 'We are not currently accepting applications for this loan in your area', 422);
    if (d.currency !== cfg.currency) throw new DomainError('CURRENCY_MISMATCH', 'Currency does not match the product', 422);
    if (d.amountMinor < cfg.minAmountMinor || d.amountMinor > cfg.maxAmountMinor) throw new DomainError('AMOUNT_OUT_OF_RANGE', 'Amount is outside the range for this product', 422);
    if (d.termPeriods < cfg.minTermPeriods || d.termPeriods > cfg.maxTermPeriods) throw new DomainError('TERM_OUT_OF_RANGE', 'Term is outside the range for this product', 422);
    if (!cfg.allowedFrequencies.includes(d.frequency)) throw new DomainError('FREQUENCY_NOT_ALLOWED', 'Repayment frequency not available', 422);
    if (d.applicantType === 'BUSINESS') {
      if (!d.businessId) throw new DomainError('BUSINESS_REQUIRED', 'Select the business applying', 422);
      const m = await this.prisma.businessMember.findFirst({ where: { businessId: d.businessId, customerId: auth.customerId, role: 'AUTHORISED_REPRESENTATIVE' } });
      if (!m) throw forbidden('You are not an authorised representative of this business');
    }
    const app = await this.prisma.application.create({
      data: { reference: referenceCode('APP'), customerId: auth.customerId!, businessId: d.businessId, productId: product.id, productVersionId: versionId, complianceProfileId: profile.id, country: d.country, region: d.region, currency: d.currency, amountMinor: BigInt(d.amountMinor), termPeriods: d.termPeriods, frequency: d.frequency, purpose: d.purpose, repeatBorrower: !!d.repeatBorrower, refinancesLoanId: d.refinancesLoanId, completedSteps: ['LOAN_SELECTION'], currentStep: 2, deviceHash: meta.deviceHash, ip: meta.ip, expiresAt: new Date(Date.now() + 30 * 86_400_000),
        answers: { create: { stepKey: 'LOAN_SELECTION', data: d } }, events: { create: { kind: 'CREATED', actorType: 'CUSTOMER', actorId: auth.user.id, toStatus: 'DRAFT' } } },
    });
    await this.audit.record({ event: 'APPLICATION_CREATED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: app.id, action: 'CREATE', details: { country: d.country, category: product.category } });
    return this.view(auth, app.id);
  }

  // ---------------------------------------------------------------- read
  async list(auth: AuthContext) {
    const rows = await this.prisma.application.findMany({ where: { customerId: auth.customerId }, orderBy: { createdAt: 'desc' }, include: { product: { select: { name: true, category: true } } }, take: 50 });
    return rows.map((a) => ({ id: a.id, reference: a.reference, status: a.status, customerStatus: this.customerStatus(a.status), product: a.product.name, category: a.product.category, amountMinor: num(a.amountMinor), currency: a.currency, termPeriods: a.termPeriods, currentStep: a.currentStep, completedSteps: a.completedSteps, submittedAt: a.submittedAt, expiresAt: a.expiresAt }));
  }

  /** Customers never see internal risk/compliance state. Neutral wording avoids tipping-off. */
  customerStatus(s: string) {
    const m: Record<string, string> = { DRAFT: 'In progress', SUBMITTED: 'Received', AWAITING_DOCUMENTS: 'We need more from you', AWAITING_VERIFICATION: 'Under review', UNDER_REVIEW: 'Under review', REFERRED: 'Under review', CONDITIONALLY_APPROVED: 'Approved subject to conditions', APPROVED: 'Approved', DECLINED: 'Decision made', WITHDRAWN: 'Withdrawn', OFFER_ISSUED: 'Offer ready', OFFER_ACCEPTED: 'Offer accepted', CONDITIONS_PENDING: 'Final checks', READY_FOR_DISBURSEMENT: 'Preparing payout', DISBURSED: 'Paid out', EXPIRED: 'Expired' };
    return m[s] ?? s;
  }

  async view(auth: AuthContext, id: string) {
    const app = await this.own(auth, id);
    const answers = Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data]));
    const req = await this.requirements(auth, id);
    const docs = await this.prisma.document.findMany({ where: { applicationId: id, deletedAt: null }, select: { id: true, kind: true, status: true } });
    const infoReq = await this.prisma.informationRequest.findMany({ where: { applicationId: id, status: 'OPEN' } });
    const decision = ['DECLINED', 'APPROVED', 'CONDITIONALLY_APPROVED', 'OFFER_ISSUED', 'OFFER_ACCEPTED'].includes(app.status) ? await this.prisma.decision.findFirst({ where: { applicationId: id }, orderBy: { createdAt: 'desc' }, select: { decision: true, customerExplanation: true, approvedAmountMinor: true, approvedTermPeriods: true, approvedRatePct: true, conditions: true } }) : null;
    return { id: app.id, reference: app.reference, status: app.status, customerStatus: this.customerStatus(app.status), country: app.country, region: app.region, currency: app.currency, productName: app.product.name, category: app.product.category, amountMinor: num(app.amountMinor), termPeriods: app.termPeriods, frequency: app.frequency, currentStep: app.currentStep, completedSteps: app.completedSteps, answers, requirements: req, documents: docs, openInformationRequests: infoReq, decision: decision ? { ...decision, approvedAmountMinor: num(decision.approvedAmountMinor), approvedRatePct: decision.approvedRatePct ? Number(decision.approvedRatePct) : null } : null, steps: APPLICATION_STEPS };
  }

  async requirements(auth: AuthContext, id: string) {
    const app = await this.own(auth, id);
    const cfg = await this.products.configByVersion(app.productVersionId);
    const profile = app.complianceProfileId ? await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId } }) : null;
    const answers = Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data as any]));
    const emp = answers.EMPLOYMENT ?? {};
    const facts = { employment: { status: emp.status, selfEmployed: ['SELF_EMPLOYED', 'BUSINESS_OWNER'].includes(emp.status) }, amountMinor: num(app.amountMinor), country: app.country, region: app.region, category: app.product.category, applicantType: answers.LOAN_SELECTION?.applicantType ?? 'INDIVIDUAL' };
    const idRules = ((profile?.identificationRules ?? {}) as any);
    const c = COUNTRY_BY_CODE[app.country];
    const consents = ['IDENTITY_VERIFICATION', 'CREDIT_REPORT_ACCESS', 'BIOMETRIC_LIVENESS', ...(((profile?.automatedDecisioning as any)?.allowed) ? ['AUTOMATED_DECISIONING'] : []), 'ELECTRONIC_COMMUNICATIONS'];
    return {
      documents: documentRequirements(cfg, facts, idRules), acceptedIdDocuments: c.idDocuments,
      identifiers: c.identifiers.filter((i) => i.collectAt === 'IDENTITY_STEP' && (!i.restrictedPurpose || (idRules.permittedRestrictedIdentifiers ?? []).includes(i.type))).map((i) => ({ type: i.type, label: i.label, note: i.note })),
      idPairRule: { primary: ID_PRIMARY_TYPES.filter((t) => (c.idDocuments as string[]).includes(t)), second: ID_SECOND_TYPES.filter((t) => (c.idDocuments as string[]).includes(t)) }, identityWaiver: (app.answers.find((x) => x.stepKey === 'IDENTITY_WAIVER')?.data as any) ?? null,
      collateral: { ...collateralRequirement(cfg, num(app.amountMinor)), types: [...COLLATERAL_TYPES] as string[], preferredTypes: (cfg.collateralTypes ?? []) as string[], maxLtvPct: cfg.maxLtvPct ?? null, thresholdMinor: cfg.collateralThresholdMinor ?? null },
      consents, minAge: profile?.minCustomerAge ?? 18, regionLabel: c.regionLabel, regions: c.regions, aprName: c.aprName,
      automatedDecisioning: (profile?.automatedDecisioning as any) ?? null, humanReviewRight: !!((profile?.automatedDecisioning as any)?.humanReviewRight),
    };
  }

  // ---------------------------------------------------------------- save a step
  async saveStep(auth: AuthContext, meta: RequestMeta, id: string, stepKey: string, body: unknown) {
    const app = await this.own(auth, id);
    if (app.status !== 'DRAFT') throw new DomainError('NOT_EDITABLE', 'This application can no longer be edited', 409);
    const idx = ORDER.indexOf(stepKey);
    if (idx < 1) throw new DomainError('UNKNOWN_STEP', 'Unknown step', 422);
    const cfg = await this.products.configByVersion(app.productVersionId);
    const coll = collateralRequirement(cfg, num(app.amountMinor)); // the asset step only exists for secured loans / loans above the product's threshold
    const applicable = (k: string) => k !== 'COLLATERAL' || coll.required;
    for (const prior of ORDER.slice(0, idx).filter(applicable)) if (!app.completedSteps.includes(prior) && prior !== 'LOAN_SELECTION') {
      if (['AGREEMENT', 'SUBMISSION'].includes(stepKey)) break;
      throw new DomainError('STEP_ORDER', `Please complete "${APPLICATION_STEPS.find((s) => s.key === prior)!.title}" first`, 422);
    }
    const schema = (STEP_SCHEMAS as any)[stepKey];
    if (!schema) throw new DomainError('NOT_A_DATA_STEP', 'This step has no form data', 422);
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new DomainError('VALIDATION_FAILED', 'Some fields are invalid', 422, { fields: parsed.error.issues.map((i: any) => ({ path: i.path.join('.'), message: i.message })) });
    const d = parsed.data;
    const cid = auth.customerId!;
    let stored: any = d;

    switch (stepKey) {
      case 'PERSONAL_PROFILE': {
        const profile = app.complianceProfileId ? await this.prisma.complianceProfile.findUnique({ where: { id: app.complianceProfileId } }) : null;
        const minAge = profile?.minCustomerAge ?? 18;
        const age = Math.floor((Date.now() - new Date(d.dateOfBirth + 'T00:00:00Z').getTime()) / (365.2425 * 86_400_000));
        if (age < minAge) throw new DomainError('UNDER_MINIMUM_AGE', `You must be at least ${minAge} to apply for this loan`, 422);
        if (d.countryOfResidence !== app.country) throw new DomainError('RESIDENCE_MISMATCH', 'Your country of residence must match the country of the loan', 422);
        await this.customers.updateProfile(auth, meta, cid, d);
        if (d.mailingAddress) await this.customers.setAddress(this.prisma, cid, 'MAILING', d.mailingAddress);
        break;
      }
      case 'RESIDENCY': {
        await this.customers.setAddress(this.prisma, cid, 'RESIDENTIAL', d.address, { residentSince: d.residentSince, tenure: d.tenure });
        if (d.previousAddress) await this.customers.setAddress(this.prisma, cid, 'PREVIOUS', d.previousAddress);
        break;
      }
      case 'IDENTITY': {
        // 1) the facial check is mandatory and only valid after explicit biometric consent
        const consent = await this.prisma.consentRecord.findFirst({ where: { id: d.biometricConsentId, customerId: cid, purpose: 'BIOMETRIC_LIVENESS', granted: true, withdrawnAt: null } });
        if (!consent) throw new DomainError('BIOMETRIC_CONSENT_REQUIRED', 'Please consent to the facial check before continuing. It cannot be skipped.', 422);
        const selfie = await this.prisma.document.findFirst({ where: { id: d.selfieDocumentId, ownerCustomerId: cid, kind: 'SELFIE_LIVENESS', deletedAt: null } });
        if (!selfie) throw new DomainError('FACE_CHECK_REQUIRED', 'Please complete the facial check before continuing. It cannot be skipped.', 422);
        const extraFace = [d.livenessVideoDocumentId, ...(d.livenessFrameDocumentIds ?? [])].filter(Boolean) as string[];
        if (extraFace.length && (await this.prisma.document.count({ where: { id: { in: extraFace }, ownerCustomerId: cid, kind: { in: ['SELFIE_LIVENESS', 'SELFIE_LIVENESS_VIDEO'] }, deletedAt: null } })) !== extraFace.length) throw new DomainError('FACE_CHECK_REQUIRED', 'The facial check recording could not be found. Please redo the check.', 422);
        // 2) two documents: ID + (driving licence | passport) — unless an admin has allowed this application to proceed with one
        const waiver = app.answers.find((x) => x.stepKey === 'IDENTITY_WAIVER')?.data as { status?: string } | undefined;
        const waived = waiver?.status === 'GRANTED';
        if (d.secondDocument) {
          const pair = this.checkDocumentPair(app.country, d.documentType, d.secondDocument.documentType);
          if (pair) throw new DomainError('DOCUMENT_PAIR_INVALID', pair, 422);
        } else if (!waived) throw new DomainError('SECOND_DOCUMENT_REQUIRED', 'Please provide a second identity document (ID plus driving licence, or ID plus passport). If you cannot, tell us and an administrator can let you continue with what you have.', 422);
        const owned = await this.prisma.document.count({ where: { id: { in: [d.frontDocumentId, d.backDocumentId, d.secondDocument?.frontDocumentId, d.secondDocument?.backDocumentId].filter(Boolean) as string[] }, ownerCustomerId: cid, deletedAt: null } });
        if (owned !== [d.frontDocumentId, d.backDocumentId, d.secondDocument?.frontDocumentId, d.secondDocument?.backDocumentId].filter(Boolean).length) throw new DomainError('DOCUMENT_NOT_FOUND', 'One of the document images could not be found. Please scan it again.', 422);
        // Resume support: when the customer comes back to this draft and changes nothing, the document number and national identifier saved the
        // first time are reused. They are never asked for again (and never re-tokenised into the vault) unless the customer chooses to replace them.
        const priorId = app.answers.find((x) => x.stepKey === 'IDENTITY')?.data as any;
        const keep = !!d.keepExisting && !!priorId?.identityRecordId && priorId.documentType === d.documentType;
        if (d.keepExisting && !keep) throw new DomainError('NOTHING_TO_KEEP', 'There are no saved identity details to reuse for this document. Please enter them again.', 422);
        let r: { record: any; identifierBlindIndex: string | null };
        if (keep) {
          const rec = await this.prisma.identityRecord.findFirst({ where: { id: priorId.identityRecordId, customerId: cid } });
          if (!rec) throw new DomainError('NOTHING_TO_KEEP', 'The saved identity details could not be found. Please enter them again.', 422);
          r = { record: rec, identifierBlindIndex: null };
        } else {
          r = await this.customers.recordIdentity(auth, meta, { customerId: cid, applicationId: id, country: app.country, region: app.region, category: app.product.category, documentType: d.documentType, documentNumber: d.documentNumber!, issuingCountry: d.documentIssuingCountry!, expiryDate: d.documentExpiry!, issueDate: d.documentIssueDate, nationalIdentifier: d.nationalIdentifier });
          await this.fraud.fingerprint(id, r.identifierBlindIndex).catch(() => undefined);
        }
        let second: any = null;
        if (d.secondDocument) {
          const keep2 = !!d.secondDocument.keepExisting && !!priorId?.secondDocument?.identityRecordId && priorId.secondDocument.documentType === d.secondDocument.documentType;
          if (d.secondDocument.keepExisting && !keep2) throw new DomainError('NOTHING_TO_KEEP', 'There are no saved details for the second document. Please enter them again.', 422);
          if (keep2) second = { ...priorId.secondDocument, frontDocumentId: d.secondDocument.frontDocumentId, backDocumentId: d.secondDocument.backDocumentId };
          else {
            const r2 = await this.customers.recordIdentity(auth, meta, { customerId: cid, applicationId: id, country: app.country, region: app.region, category: app.product.category, documentType: d.secondDocument.documentType, documentNumber: d.secondDocument.documentNumber!, issuingCountry: d.secondDocument.documentIssuingCountry!, expiryDate: d.secondDocument.documentExpiry!, issueDate: d.secondDocument.documentIssueDate, secondary: true });
            second = { documentType: d.secondDocument.documentType, documentIssuingCountry: d.secondDocument.documentIssuingCountry, documentExpiry: d.secondDocument.documentExpiry, frontDocumentId: d.secondDocument.frontDocumentId, backDocumentId: d.secondDocument.backDocumentId, identityRecordId: r2.record.id, documentNumberMask: r2.record.documentNumberMask };
          }
        }
        stored = { documentType: d.documentType, documentIssuingCountry: keep ? priorId.documentIssuingCountry : d.documentIssuingCountry, documentExpiry: keep ? priorId.documentExpiry : d.documentExpiry, frontDocumentId: d.frontDocumentId, backDocumentId: d.backDocumentId, selfieDocumentId: d.selfieDocumentId, mrzLines: d.mrzLines ?? (keep ? priorId.mrzLines : undefined), identityRecordId: r.record.id, documentNumberMask: r.record.documentNumberMask, identifierType: r.record.identifierType, identifierMask: r.record.identifierMask, biometricConsentId: d.biometricConsentId, livenessVideoDocumentId: d.livenessVideoDocumentId, livenessFrameDocumentIds: d.livenessFrameDocumentIds, secondDocument: second, singleDocumentWaived: !second && waived };
        break;
      }
      case 'EMPLOYMENT': {
        await this.prisma.employmentRecord.updateMany({ where: { customerId: cid, applicationId: id }, data: { isCurrent: false } });
        await this.prisma.employmentRecord.create({ data: { customerId: cid, applicationId: id, status: d.status, employmentType: d.employmentType, employerName: d.employerName, jobTitle: d.jobTitle, occupation: d.occupation, industry: d.industry, startDate: d.startDate ? toDate(d.startDate) : null, contractType: d.contractType, currency: app.currency, grossAnnualIncomeMinor: d.grossAnnualIncomeMinor !== undefined ? BigInt(d.grossAnnualIncomeMinor) : null, netMonthlyIncomeMinor: d.netMonthlyIncomeMinor !== undefined ? BigInt(d.netMonthlyIncomeMinor) : null, salaryFrequency: d.salaryFrequency, additionalIncomeMinor: d.additionalIncomeMinor !== undefined ? BigInt(d.additionalIncomeMinor) : null, selfEmployed: d.selfEmployed as any } });
        break;
      }
      case 'FINANCIAL_PROFILE': {
        const cur = d.currency;
        if (cur !== app.currency) throw new DomainError('CURRENCY_MISMATCH', 'Provide figures in the loan currency', 422);
        const ex = d.expenses;
        await this.prisma.$transaction([
          this.prisma.incomeRecord.deleteMany({ where: { applicationId: id } }), this.prisma.expenseRecord.deleteMany({ where: { applicationId: id } }),
          this.prisma.liabilityRecord.deleteMany({ where: { applicationId: id } }), this.prisma.assetRecord.deleteMany({ where: { applicationId: id } }),
          this.prisma.incomeRecord.createMany({ data: d.income.map((i: any) => ({ customerId: cid, applicationId: id, source: i.source, monthlyMinor: BigInt(i.monthlyMinor), currency: cur })) }),
          this.prisma.expenseRecord.createMany({ data: Object.entries(ex).filter(([, v]) => v !== undefined).map(([k, v]) => ({ customerId: cid, applicationId: id, category: k.replace(/Minor$/, ''), monthlyMinor: BigInt(v as number), currency: cur })) }),
          this.prisma.liabilityRecord.createMany({ data: d.liabilities.map((l: any) => ({ customerId: cid, applicationId: id, kind: l.kind, lender: l.lender, outstandingMinor: BigInt(l.outstandingMinor), monthlyPaymentMinor: BigInt(l.monthlyPaymentMinor), limitMinor: l.limitMinor !== undefined ? BigInt(l.limitMinor) : null, currency: cur })) }),
          this.prisma.assetRecord.createMany({ data: d.assets.map((x: any) => ({ customerId: cid, applicationId: id, kind: x.kind, description: x.description, valueMinor: BigInt(x.valueMinor), currency: cur })) }),
        ]);
        if (d.bank) {
          const b = await this.customers.addBankAccount(auth, meta, cid, { holderName: d.bank.holderName, country: d.bank.country, currency: cur, accountIdentifier: d.bank.accountIdentifier, routing: d.bank.routing, bankName: d.bank.bankName });
          stored = { ...d, bank: { bankAccountId: b.id, last4: b.last4, holderName: b.holderName } };
        } else {
          const prevBank = (app.answers.find((x) => x.stepKey === 'FINANCIAL_PROFILE')?.data as any)?.bank;
          if (prevBank) stored = { ...d, bank: prevBank }; // keep the account chosen earlier
        }
        break;
      }
      case 'CREDIT_AUTHORIZATION': {
        const consents = await this.prisma.consentRecord.findMany({ where: { id: { in: d.consentIds }, customerId: cid, granted: true, withdrawnAt: null } });
        const req = await this.requirements(auth, id);
        const have = new Set(consents.map((c) => c.purpose));
        const missing = req.consents.filter((p) => !have.has(p) && p !== 'AUTOMATED_DECISIONING' && p !== 'BIOMETRIC_LIVENESS');
        if (missing.length) throw new DomainError('CONSENT_MISSING', 'Required permissions are missing', 422, { missing });
        const disc = await this.prisma.generatedDocument.findFirst({ where: { id: d.disclosureVersionId, customerId: cid, applicationId: id, acknowledgedAt: { not: null } } });
        if (!disc) throw new DomainError('DISCLOSURE_NOT_ACKNOWLEDGED', 'Please read the required disclosures first', 422);
        stored = { consentIds: d.consentIds, disclosureId: disc.id, acknowledgedAt: d.acknowledgedAt };
        break;
      }
      case 'COLLATERAL': {
        if (!coll.required) throw new DomainError('NOT_REQUIRED', 'This loan does not need an asset', 422);
        const ids = [...new Set<string>(d.assetIds)];
        const rows = await this.prisma.collateralAsset.findMany({ where: { id: { in: ids }, ownerCustomerId: cid, status: { in: ['PENDING', 'ACTIVE'] } }, select: { id: true, type: true } });
        if (rows.length !== ids.length) throw new DomainError('ASSET_NOT_FOUND', 'One of the selected assets could not be found. Please declare it again.', 422);
        // The product's own types are the PRIMARY security. Any other type can be pledged as ADDITIONAL security, but at least one primary asset is required.
        const preferred = (cfg.collateralTypes ?? []) as string[];
        if (preferred.length && !rows.some((r) => preferred.includes(r.type))) throw new DomainError('PRIMARY_ASSET_REQUIRED', `Include at least one ${preferred.map((t) => t.replace(/_/g, ' ').toLowerCase()).join(' or ')} — that is the main security this loan is written against. Other assets can be added alongside it.`, 422);
        stored = { assetIds: ids, primaryAssetIds: rows.filter((r) => !preferred.length || preferred.includes(r.type)).map((r) => r.id) };
        break;
      }
      case 'COMPLIANCE_CHECKS': {
        if (!d.actingOnOwnBehalf) throw new DomainError('THIRD_PARTY_APPLICATION', 'Applications on behalf of someone else cannot be accepted online', 422);
        if (d.pepDeclaration !== 'NO') await this.prisma.application.update({ where: { id }, data: { riskFlags: { push: 'PEP_DECLARED' } } });
        break;
      }
      case 'REVIEW': {
        const required = ORDER.slice(0, ORDER.indexOf('REVIEW')).filter((k) => k !== 'DOCUMENTS' && applicable(k));
        const miss = required.filter((k) => !app.completedSteps.includes(k) && k !== 'LOAN_SELECTION');
        if (miss.length) throw new DomainError('STEPS_INCOMPLETE', 'Some steps are not complete', 422, { missing: miss });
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

  /** ID + (driving licence | passport). Where a country accepts no ID-type document at all (e.g. UK), passport + driving licence is accepted. Returns a message when the pair is not acceptable. */
  private checkDocumentPair(country: string, first: string, second: string): string | null {
    if (first === second) return 'Please provide two DIFFERENT documents.';
    const accepted = (COUNTRY_BY_CODE[country]?.idDocuments ?? []) as string[];
    if (!accepted.includes(second)) return 'That second document type is not accepted in this country.';
    const hasIdType = ID_PRIMARY_TYPES.some((t) => accepted.includes(t));
    const ok = hasIdType ? ID_PRIMARY_TYPES.includes(first as any) && ID_SECOND_TYPES.includes(second as any) : ID_SECOND_TYPES.includes(first as any) && ID_SECOND_TYPES.includes(second as any);
    return ok ? null : hasIdType ? 'Use your ID card as the main document, plus a driving licence or a passport as the second.' : 'Use a passport and a driving licence.';
  }

  /** The customer says they cannot provide a second document. Opens a secure message to the team and flags the application for an administrator. */
  async requestIdentityWaiver(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    const app = await this.own(auth, id);
    if (app.status !== 'DRAFT') throw new DomainError('NOT_EDITABLE', 'This application can no longer be edited', 409);
    const text = (reason ?? '').trim();
    if (text.length < 10) throw new DomainError('REASON_REQUIRED', 'Please tell us briefly why you cannot provide a second document', 422);
    const existing = app.answers.find((x) => x.stepKey === 'IDENTITY_WAIVER')?.data as { status?: string } | undefined;
    if (existing?.status === 'GRANTED') return { status: 'GRANTED' };
    const thread = await this.prisma.messageThread.create({ data: { customerId: auth.customerId!, applicationId: id, subject: `Identity: unable to provide a second document (${app.reference})`, messages: { create: { senderType: 'CUSTOMER', senderId: auth.user.id, body: text.slice(0, 2000) } } } });
    const data = { status: 'REQUESTED', reason: text.slice(0, 500), requestedAt: new Date().toISOString(), threadId: thread.id };
    await this.prisma.applicationAnswer.upsert({ where: { applicationId_stepKey: { applicationId: id, stepKey: 'IDENTITY_WAIVER' } }, update: { data, version: { increment: 1 } }, create: { applicationId: id, stepKey: 'IDENTITY_WAIVER', data } });
    await this.audit.record({ event: 'IDENTITY_WAIVER_REQUESTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'UPDATE' });
    return { status: 'REQUESTED', threadId: thread.id };
  }

  /** Admin decision: let the customer continue with a single identity document (still with the mandatory facial check). */
  async decideIdentityWaiver(auth: AuthContext, meta: RequestMeta, id: string, grant: boolean, note?: string) {
    const app = await this.prisma.application.findUnique({ where: { id }, include: { answers: true } });
    if (!app) throw notFound('Application');
    const prev = (app.answers.find((x) => x.stepKey === 'IDENTITY_WAIVER')?.data ?? {}) as Record<string, any>;
    const data = { ...prev, status: grant ? 'GRANTED' : 'DECLINED', decidedBy: auth.user.id, decidedAt: new Date().toISOString(), note: note?.slice(0, 300) };
    await this.prisma.applicationAnswer.upsert({ where: { applicationId_stepKey: { applicationId: id, stepKey: 'IDENTITY_WAIVER' } }, update: { data, version: { increment: 1 } }, create: { applicationId: id, stepKey: 'IDENTITY_WAIVER', data } });
    const body = grant ? 'Thank you for letting us know. You can now continue your application with the identity document you have. The facial check is still required.' : 'We could not waive the second identity document. Please provide a driving licence or passport alongside your ID, or reply here if you need help.';
    if (prev.threadId) await this.prisma.message.create({ data: { threadId: prev.threadId, senderType: 'STAFF', senderId: auth.user.id, body } });
    const cust = await this.prisma.customerProfile.findUnique({ where: { id: app.customerId } });
    if (cust) await this.notify.send({ event: 'SECURE_MESSAGE', userId: cust.userId }).catch(() => undefined);
    await this.audit.record({ event: grant ? 'IDENTITY_WAIVER_GRANTED' : 'IDENTITY_WAIVER_DECLINED', ...this.audit.fromAuth(auth, meta), customerId: app.customerId, resource: 'application', resourceId: id, action: 'DECIDE', details: { note } });
    return { status: data.status };
  }

  /** Step 7: documents are uploaded via /me/documents; this marks the step complete only when all mandatory documents exist and are clean. */
  async completeDocuments(auth: AuthContext, id: string) {
    const app = await this.own(auth, id);
    const req = await this.requirements(auth, id);
    const docs = await this.prisma.document.findMany({ where: { applicationId: id, deletedAt: null, status: { not: 'REJECTED' } }, select: { kind: true } });
    const have = new Set(docs.map((d) => d.kind));
    const missing = req.documents.filter((r) => !r.optional && !have.has(r.kind)).map((r) => r.kind);
    if (missing.length) throw new DomainError('DOCUMENTS_MISSING', 'Some required documents are missing', 422, { missing });
    await this.prisma.application.update({ where: { id }, data: { completedSteps: [...new Set([...app.completedSteps, 'DOCUMENTS'])], currentStep: Math.max(app.currentStep, 8) } });
    return this.view(auth, id);
  }

  // ---------------------------------------------------------------- disclosure + agreement (steps 8, 11)
  async presentDisclosure(auth: AuthContext, id: string, type: 'PRE_CONTRACTUAL_DISCLOSURE' | 'CONSENT_RECORD' | 'PRIVACY_NOTICE') {
    const app = await this.own(auth, id);
    const prof = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: auth.customerId! } });
    const cfg = await this.products.configByVersion(app.productVersionId);
    const { generated, markdown } = await this.agreements.generate({ type, scope: { country: app.country, region: app.region, language: prof.preferredLanguage, category: app.product.category }, customerId: auth.customerId!, applicationId: id, uploadedBy: auth.user.id, title: type.replace(/_/g, ' ').toLowerCase(),
      vars: { country: app.country, applicantName: `${prof.legalFirstName ?? ''} ${prof.legalLastName ?? ''}`.trim(), amountMinor: num(app.amountMinor), currency: app.currency, termPeriods: app.termPeriods, frequency: app.frequency, productName: app.product.name, rateType: cfg.rateType, purpose: app.purpose ?? '', reference: app.reference } });
    return { id: generated.id, type, markdown };
  }

  // ---------------------------------------------------------------- submit (step 12)
  async submit(auth: AuthContext, meta: RequestMeta, id: string, signatureId?: string) {
    // the customer may have signed earlier (and come back to this draft in a new tab/session): fall back to their latest signature on THIS application
    if (!signatureId) signatureId = (await this.prisma.agreementSignature.findFirst({ where: { signerUserId: auth.user.id, document: { applicationId: id, customerId: auth.customerId } }, orderBy: { signedAt: 'desc' }, select: { id: true } }))?.id ?? '';
    const app = await this.own(auth, id);
    if (app.status !== 'DRAFT') throw new DomainError('NOT_EDITABLE', 'This application has already been submitted', 409);
    const needColl = collateralRequirement(await this.products.configByVersion(app.productVersionId), num(app.amountMinor)).required;
    const need = ORDER.filter((k) => !['SUBMISSION', 'AGREEMENT'].includes(k) && (k !== 'COLLATERAL' || needColl));
    const miss = need.filter((k) => !app.completedSteps.includes(k));
    if (miss.length) throw new DomainError('STEPS_INCOMPLETE', 'Some steps are not complete', 422, { missing: miss });
    const sig = await this.prisma.agreementSignature.findFirst({ where: { id: signatureId, signerUserId: auth.user.id, document: { applicationId: id, customerId: auth.customerId } }, include: { document: true } });
    if (!sig) throw new DomainError('AGREEMENT_NOT_SIGNED', 'Please sign the application agreement', 422);
    if (app.expiresAt && app.expiresAt < new Date()) throw new DomainError('EXPIRED', 'This application has expired. Please start a new one.', 410);
    const data = { answers: Object.fromEntries(app.answers.map((a) => [a.stepKey, a.data])), productVersionId: app.productVersionId, signatureId };
    const sha256 = createHash('sha256').update(JSON.stringify(data)).digest('hex');
    const last = await this.prisma.applicationSnapshot.findFirst({ where: { applicationId: id }, orderBy: { version: 'desc' } });
    await this.prisma.$transaction([
      this.prisma.applicationSnapshot.create({ data: { applicationId: id, version: (last?.version ?? 0) + 1, data: data as any, sha256 } }),
      this.prisma.application.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date(), snapshotHash: sha256, completedSteps: { set: [...new Set([...app.completedSteps, 'AGREEMENT', 'SUBMISSION'])] }, currentStep: 12 } }),
      this.prisma.applicationEvent.create({ data: { applicationId: id, kind: 'SUBMITTED', fromStatus: 'DRAFT', toStatus: 'SUBMITTED', actorType: 'CUSTOMER', actorId: auth.user.id } }),
    ]);
    await this.audit.record({ event: 'APPLICATION_SUBMITTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'SUBMIT', details: { snapshot: sha256 } });
    await this.outbox.add('application.submitted', 'application', id, { id, country: app.country, category: app.product.category, amountMinor: num(app.amountMinor), currency: app.currency, termPeriods: app.termPeriods });
    await this.notify.send({ event: 'APPLICATION_SUBMITTED', userId: auth.user.id, vars: { reference: app.reference } });
    await this.queue.add(QUEUES.COMPLIANCE, 'application.pipeline', { applicationId: id }, { jobId: `pipeline:${id}` });
    return { reference: app.reference, status: 'SUBMITTED' };
  }

  async withdraw(auth: AuthContext, meta: RequestMeta, id: string, reason?: string) {
    const app = await this.own(auth, id);
    if (['DISBURSED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'].includes(app.status)) throw new DomainError('NOT_WITHDRAWABLE', 'This application cannot be withdrawn', 409);
    await this.prisma.$transaction([
      this.prisma.application.update({ where: { id }, data: { status: 'WITHDRAWN', withdrawnReason: reason } }),
      this.prisma.applicationEvent.create({ data: { applicationId: id, kind: 'WITHDRAWN', fromStatus: app.status, toStatus: 'WITHDRAWN', actorType: 'CUSTOMER', actorId: auth.user.id } }),
    ]);
    await this.audit.record({ event: 'APPLICATION_WITHDRAWN', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }

  async respondToInformationRequest(auth: AuthContext, id: string, requestId: string) {
    await this.own(auth, id);
    const r = await this.prisma.informationRequest.update({ where: { id: requestId }, data: { status: 'RESPONDED', respondedAt: new Date() } });
    await this.prisma.application.update({ where: { id }, data: { status: 'UNDER_REVIEW' } });
    return r;
  }

  /** Open staff requests to link a bank. The customer's "Connect your bank" page is empty unless this returns something. */
  async bankLinkRequests(auth: AuthContext) {
    const rows = await this.prisma.informationRequest.findMany({
      where: { status: 'OPEN', application: { customerId: auth.customerId!, status: { notIn: ['DECLINED', 'WITHDRAWN', 'EXPIRED', 'DISBURSED'] } } },
      include: { application: { select: { id: true, reference: true, country: true, product: { select: { name: true } } } } },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((r) => {
      const item = (r.items as any[]).find((i) => i.type === 'BANK_LINK');
      return item ? [{ requestId: r.id, applicationId: r.application.id, reference: r.application.reference, country: r.application.country, productName: r.application.product.name, text: item.text, reason: item.reason, dueDate: r.dueDate }] : [];
    });
  }

  /** Accepts bank-link metadata only against an open request for this customer's own application. */
  async completeBankLink(auth: AuthContext, meta: RequestMeta, id: string, requestId: string, data: Record<string, unknown>) {
    await this.own(auth, id);
    const open = (await this.bankLinkRequests(auth)).find((r) => r.requestId === requestId && r.applicationId === id);
    if (!open) throw new DomainError('NOT_REQUESTED', 'There is no open bank connection request for this application', 409);
    const stored = { ...data, requestId, linkedAt: new Date().toISOString() } as any;
    await this.prisma.$transaction(async (tx) => {
      await tx.applicationAnswer.upsert({ where: { applicationId_stepKey: { applicationId: id, stepKey: 'BANK_LINK' } }, update: { data: stored, version: { increment: 1 } }, create: { applicationId: id, stepKey: 'BANK_LINK', data: stored } });
      await tx.informationRequest.update({ where: { id: requestId }, data: { status: 'RESPONDED', respondedAt: new Date() } });
      // Only hand the application back to the team once nothing else is outstanding.
      if ((await tx.informationRequest.count({ where: { applicationId: id, status: 'OPEN' } })) === 0) {
        await tx.application.updateMany({ where: { id, status: 'AWAITING_DOCUMENTS' }, data: { status: 'UNDER_REVIEW' } });
      }
    });
    await this.audit.record({ event: 'BANK_LINKED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'application', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }
}
