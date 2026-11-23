import { Inject, Injectable } from '@nestjs/common';
import { COUNTRY_BY_CODE, maskIdentifier, validateIdentifier } from '@lending/shared';
import { nameSimilarity } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { VaultService } from '../../infrastructure/encryption/vault.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { ComplianceService } from '../regulatory-config/compliance.service';
import { NotificationService } from '../notifications/notification.service';
import { BANK_VERIFICATION, BankVerificationPort } from '../../integrations/adapters';
import { DomainError, forbidden, notFound, toDate } from '../../common/http';
import type { AuthContext, RequestMeta, Tx } from '../../common/types';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService, private readonly vault: VaultService, private readonly fe: FieldEncryption, private readonly audit: AuditService,
    private readonly policy: PolicyService, private readonly twoPerson: TwoPersonService, private readonly compliance: ComplianceService, private readonly notify: NotificationService,
    @Inject(BANK_VERIFICATION) private readonly bankVerify: BankVerificationPort,
  ) {}

  // ---------------- profile ----------------
  async profile(customerId: string) {
    const p = await this.prisma.customerProfile.findUnique({ where: { id: customerId }, include: { addresses: { where: { isCurrent: true } }, user: { select: { email: true, phone: true, phoneVerifiedAt: true, emailVerifiedAt: true } } } });
    if (!p) throw notFound('Profile');
    const ids = await this.prisma.identityRecord.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, documentType: true, documentNumberMask: true, identifierType: true, identifierMask: true, expiryDate: true, issuingCountry: true } });
    return { ...p, identityRecords: ids };
  }

  async updateProfile(auth: AuthContext, meta: RequestMeta, customerId: string, d: Record<string, any>) {
    const data: any = {};
    for (const k of ['legalFirstName', 'middleName', 'legalLastName', 'previousNames', 'countryOfBirth', 'citizenships', 'countryOfResidence', 'gender', 'maritalStatus', 'residentialStatus', 'preferredLanguage', 'taxResidencies', 'secondaryEmail', 'alternativePhone']) if (d[k] !== undefined) data[k] = d[k];
    if (d.dateOfBirth) data.dateOfBirth = toDate(d.dateOfBirth);
    const cur = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    // identity-defining fields change => identity must be re-verified
    const identityChanged = ['legalFirstName', 'legalLastName', 'dateOfBirth'].some((k) => d[k] !== undefined && String(d[k]) !== String((cur as any)[k]?.toISOString?.().slice(0, 10) ?? (cur as any)[k]));
    if (identityChanged && cur.identityStatus === 'VERIFIED') data.identityStatus = 'REQUIRES_MANUAL_REVIEW';
    const upd = await this.prisma.customerProfile.update({ where: { id: customerId }, data });
    await this.audit.record({ event: 'PROFILE_UPDATED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'UPDATE', details: { fields: Object.keys(data), identityReverificationTriggered: identityChanged } });
    return upd;
  }

  async setAddress(tx: Tx | PrismaService, customerId: string, kind: 'RESIDENTIAL' | 'MAILING' | 'PREVIOUS', a: any, extra: { residentSince?: string; tenure?: string } = {}) {
    await (tx as any).address.updateMany({ where: { customerId, kind, isCurrent: true }, data: { isCurrent: false } });
    return (tx as any).address.create({ data: { customerId, kind, line1: a.line1, line2: a.line2, unit: a.unit, city: a.city, region: a.region, postalCode: a.postalCode, country: a.country, residentSince: extra.residentSince ? toDate(extra.residentSince) : null, tenure: extra.tenure } });
  }

  // ---------------- identity (vault tokenisation) ----------------
  /**
   * The ONLY place national identifiers enter the system. Collected at the identity step, format/checksum validated,
   * immediately tokenised into the separate vault DB, never stored/logged in clear anywhere else.
   */
  async recordIdentity(auth: AuthContext | null, meta: RequestMeta, a: { customerId: string; applicationId?: string; country: string; category: string; region?: string | null; documentType: string; documentNumber: string; issuingCountry: string; expiryDate: string; issueDate?: string; nationalIdentifier?: { type: string; value: string }; secondary?: boolean }) {
    const c = COUNTRY_BY_CODE[a.country];
    if (!c) throw new DomainError('UNKNOWN_COUNTRY', 'Unknown country', 422);
    if (!c.idDocuments.includes(a.documentType as any)) throw new DomainError('DOCUMENT_NOT_ACCEPTED', `This document type is not accepted in ${c.name}`, 422);
    const profile = await this.compliance.activeProfile(a.country, a.region ?? null, a.category);
    const actor = { id: auth?.user.id ?? 'system', service: 'customers.identity' };
    const doc = validateIdentifier('PASSPORT_GENERIC', a.documentNumber);
    if (!doc.valid) throw new DomainError('DOCUMENT_NUMBER_INVALID', 'Document number looks invalid', 422);
    const docTok = await this.vault.tokenize({ subjectId: a.customerId, country: a.country, idType: `DOC_${a.documentType}`, value: doc.normalized, purpose: 'identity_verification', actor });
    let idTok: { token: string; mask: string; blindIndex: string } | null = null;
    let checksum = false;
    const collectable = c.identifiers.filter((i) => i.collectAt === 'IDENTITY_STEP' && !i.restrictedPurpose);
    if (collectable.length && !a.nationalIdentifier && !a.secondary) throw new DomainError('NATIONAL_ID_REQUIRED', `Your ${collectable[0].label} is required to verify your identity`, 422);
    if (a.nationalIdentifier) {
      const def = c.identifiers.find((i) => i.type === a.nationalIdentifier!.type);
      if (!def) throw new DomainError('IDENTIFIER_NOT_APPLICABLE', 'That identifier type is not used in this country', 422);
      const allowRestricted = ((profile?.identificationRules as any)?.permittedRestrictedIdentifiers ?? []) as string[];
      if (def.collectAt === 'NEVER_BY_DEFAULT' || (def.restrictedPurpose && !allowRestricted.includes(def.type))) {
        throw new DomainError('IDENTIFIER_NOT_PERMITTED', 'We are not permitted to collect this identifier for this product', 422);
      }
      const v = validateIdentifier(def.validator, a.nationalIdentifier.value);
      if (!v.valid) throw new DomainError('IDENTIFIER_INVALID', v.reason ?? 'Identifier is not valid', 422);
      checksum = v.checksumVerified;
      idTok = await this.vault.tokenize({ subjectId: a.customerId, country: a.country, idType: def.type, value: v.normalized, purpose: 'identity_verification', actor });
    }
    const rec = await this.prisma.identityRecord.create({
      data: { customerId: a.customerId, applicationId: a.applicationId, country: a.country, documentType: a.documentType, documentNumberToken: docTok.token, documentNumberMask: docTok.mask, issuingCountry: a.issuingCountry, issueDate: a.issueDate ? toDate(a.issueDate) : null, expiryDate: toDate(a.expiryDate), identifierType: a.nationalIdentifier?.type, identifierToken: idTok?.token, identifierMask: idTok?.mask, identifierChecksumVerified: checksum },
    });
    await this.audit.record({ event: 'IDENTITY_RECORDED', ...(auth ? this.audit.fromAuth(auth, meta) : { actorType: 'SYSTEM' as const }), customerId: a.customerId, resource: 'identity_record', resourceId: rec.id, action: 'CREATE', details: { documentType: a.documentType, identifierType: a.nationalIdentifier?.type ?? null } });
    return { record: rec, identifierBlindIndex: idTok?.blindIndex ?? null, documentBlindIndex: docTok.blindIndex };
  }

  /** Staff reveal of a clear identifier: permission + step-up + reason + SECOND PERSON approval + immutable audit BEFORE release. */
  async revealIdentifier(auth: AuthContext, meta: RequestMeta, customerId: string, identityRecordId: string, reason: string, note: string) {
    this.policy.assert(auth, 'identifier:reveal');
    const rec = await this.prisma.identityRecord.findFirst({ where: { id: identityRecordId, customerId } });
    if (!rec?.identifierToken) throw notFound('Identifier');
    const payload = { customerId, identityRecordId, reason };
    let approvalId: string;
    try { approvalId = await this.twoPerson.consume(auth.user.id, 'IDENTIFIER_REVEAL', 'identity_record', identityRecordId, payload); }
    catch (e) {
      if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e;
      const r = await this.twoPerson.request(auth, { action: 'IDENTIFIER_REVEAL', resourceType: 'identity_record', resourceId: identityRecordId, payload: { ...payload, note }, ttlMinutes: 30 });
      return { pendingApproval: true, approvalRequestId: r.id };
    }
    await this.audit.record({ event: 'IDENTIFIER_REVEALED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'identity_record', resourceId: identityRecordId, action: 'REVEAL', reason, details: { note, approvalId, type: rec.identifierType } });
    const value = await this.vault.reveal(rec.identifierToken, { id: auth.user.id, service: 'admin.reveal' }, reason, approvalId);
    return { pendingApproval: false, type: rec.identifierType, value, expiresInSec: 30, notice: 'Displayed once. Do not copy, screenshot or record.' };
  }

  // ---------------- bank accounts ----------------
  async addBankAccount(auth: AuthContext, meta: RequestMeta, customerId: string, a: { holderName: string; country: string; currency: string; accountIdentifier: string; routing?: string; bankName?: string; email?: string }) {
    const clean = a.accountIdentifier.replace(/\s/g, '').toUpperCase();
    const id = crypto.randomUUID();
    const prof = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
    const legal = `${prof.legalFirstName ?? ''} ${prof.legalLastName ?? ''}`.trim();
    const hasLoans = (await this.prisma.loan.count({ where: { customerId, status: { notIn: ['CLOSED', 'RECOVERED'] } } })) > 0;
    const v = await this.bankVerify.verify({ country: a.country, currency: a.currency, holderName: a.holderName, accountIdentifier: clean });
    const nameScore = Math.min(v.nameMatchScore, legal ? nameSimilarity(legal, a.holderName) : 1);
    const status = v.verified && nameScore >= 0.85 ? 'VERIFIED' : 'PENDING_VERIFICATION';
    const row = await this.prisma.bankAccount.create({
      data: { id, customerId, holderName: a.holderName, country: a.country, currency: a.currency, accountEnc: await this.fe.encrypt(clean, `bank|${id}`), accountLast4: clean.slice(-4), routingEnc: a.routing ? await this.fe.encrypt(a.routing, `bankr|${id}`) : null, bankName: a.bankName, notificationEmail: a.email?.trim().toLowerCase() || null, status, verifiedVia: v.method, verifiedAt: status === 'VERIFIED' ? new Date() : null, nameMatchScore: nameScore,
        // cooling-off after change when the customer already has credit: blocks payouts to a freshly-added account (account-takeover defence)
        cooldownUntil: hasLoans ? new Date(Date.now() + 72 * 3_600_000) : null },
    });
    await this.audit.record({ event: 'BANK_ACCOUNT_ADDED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'bank_account', resourceId: id, action: 'CREATE', details: { status, nameScore, cooldown: !!row.cooldownUntil } });
    if (hasLoans) await this.notify.send({ event: 'SECURITY_ALERT', userId: auth.user.id, vars: { what: 'a new bank account being added' } });
    return this.maskBank(row);
  }
  maskBank(b: any) { return { id: b.id, notificationEmail: b.notificationEmail ?? null, holderName: b.holderName, country: b.country, currency: b.currency, last4: b.accountLast4, bankName: b.bankName, status: b.status, cooldownUntil: b.cooldownUntil, verifiedAt: b.verifiedAt }; }
  async listBankAccounts(customerId: string) {
    return (await this.prisma.bankAccount.findMany({ where: { customerId, NOT: { status: 'REVOKED' } }, orderBy: { createdAt: 'desc' } })).map((b) => this.maskBank(b));
  }
  async removeBankAccount(auth: AuthContext, meta: RequestMeta, customerId: string, id: string) {
    const inUse = await this.prisma.disbursement.count({ where: { beneficiaryAccountId: id, status: { in: ['PENDING_CHECKS', 'PENDING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED'] } } });
    if (inUse) throw new DomainError('IN_USE', 'This account is being used for a payout in progress', 409);
    await this.prisma.bankAccount.updateMany({ where: { id, customerId }, data: { status: 'REVOKED' } });
    await this.audit.record({ event: 'BANK_ACCOUNT_REMOVED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'bank_account', resourceId: id, action: 'DELETE' });
  }
  async decryptBank(id: string): Promise<{ account: string; routing?: string }> {
    const b = await this.prisma.bankAccount.findUniqueOrThrow({ where: { id } });
    return { account: await this.fe.decrypt(b.accountEnc, `bank|${id}`), routing: b.routingEnc ? await this.fe.decrypt(b.routingEnc, `bankr|${id}`) : undefined };
  }

  // ---------------- business borrowers (KYB, beneficial owners) ----------------
  async createBusiness(auth: AuthContext, meta: RequestMeta, customerId: string, b: { legalName: string; tradingName?: string; registrationNumber: string; country: string; region?: string; legalForm?: string; incorporationDate?: string; industry?: string; address?: any }) {
    const biz = await this.prisma.business.create({ data: { legalName: b.legalName, tradingName: b.tradingName, registrationNumber: b.registrationNumber.trim().toUpperCase(), country: b.country, region: b.region, legalForm: b.legalForm, incorporationDate: b.incorporationDate ? toDate(b.incorporationDate) : null, industry: b.industry, address: b.address, createdBy: auth.user.id, members: { create: { customerId, role: 'AUTHORISED_REPRESENTATIVE', isControlPerson: true, acceptedAt: new Date() } } } });
    await this.audit.record({ event: 'BUSINESS_CREATED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'business', resourceId: biz.id, action: 'CREATE' });
    return biz;
  }
  async addBusinessMember(auth: AuthContext, businessId: string, m: { email: string; role: 'DIRECTOR' | 'BENEFICIAL_OWNER' | 'AUTHORISED_REPRESENTATIVE' | 'COMPANY_SECRETARY' | 'ACCOUNTANT'; ownershipPct?: number; isControlPerson?: boolean }) {
    const rep = await this.prisma.businessMember.findFirst({ where: { businessId, customerId: auth.customerId, role: 'AUTHORISED_REPRESENTATIVE' } });
    if (!rep) throw forbidden('Only an authorised representative can manage the business');
    if (m.ownershipPct !== undefined && (m.ownershipPct < 0 || m.ownershipPct > 100)) throw new DomainError('INVALID', 'Ownership must be 0–100%', 422);
    return this.prisma.businessMember.create({ data: { businessId, invitedEmail: m.email.toLowerCase(), role: m.role, ownershipPct: m.ownershipPct, isControlPerson: !!m.isControlPerson } });
  }
  myBusinesses(customerId: string) {
    return this.prisma.business.findMany({ where: { members: { some: { customerId } } }, include: { members: { select: { id: true, role: true, ownershipPct: true, isControlPerson: true, verificationStatus: true, invitedEmail: true } } } });
  }

  // ---------------- staff-facing ----------------
  /** Customer list. With no search text it lists the newest customers (so the page is useful on arrival); with text it searches email, surname, application reference and loan number. */
  /** Compact location label from a stored geo JSON ({ city, region, country }) */
  private place(g: any): string | null { if (!g) return null; const parts = [g.city, g.region, g.country].filter(Boolean); return parts.length ? parts.join(', ') : null; }

  async search(auth: AuthContext, q: string, take: number, skip = 0) {
    this.policy.assert(auth, 'customer:read');
    const term = q.trim();
    const where = term
      ? { OR: [{ user: { email: { contains: term, mode: 'insensitive' as const } } }, { legalLastName: { contains: term, mode: 'insensitive' as const } }, { legalFirstName: { contains: term, mode: 'insensitive' as const } }, { applications: { some: { reference: { contains: term, mode: 'insensitive' as const } } } }, { loans: { some: { loanNumber: { contains: term, mode: 'insensitive' as const } } } }] }
      : {};
    const rows = await this.prisma.customerProfile.findMany({ where, include: { user: { select: { id: true, email: true, createdAt: true, lastLoginAt: true, status: true, emailVerifiedAt: true, phoneVerifiedAt: true, mfaEnrolledAt: true, country: true } }, _count: { select: { applications: true, loans: true, documents: true } } }, orderBy: { createdAt: 'desc' }, take, skip });
    // most recent sign-in (IP + location) per customer, in ONE query rather than one per row
    const ids = rows.map((r) => r.userId);
    const events = ids.length ? await this.prisma.loginEvent.findMany({ where: { userId: { in: ids }, result: { in: ['SUCCESS', 'MFA_SUCCESS'] } }, orderBy: { createdAt: 'desc' }, take: ids.length * 6, select: { userId: true, ip: true, geo: true, geoCountry: true, createdAt: true } }) : [];
    const last = new Map<string, (typeof events)[number]>(); for (const e of events) if (e.userId && !last.has(e.userId)) last.set(e.userId, e);
    return rows.map((r) => { const e = last.get(r.userId); return {
      id: r.id, name: `${r.legalFirstName ?? ''} ${r.legalLastName ?? ''}`.trim(), email: this.maskEmail(r.user.email), country: r.countryOfResidence, identityStatus: r.identityStatus, addressStatus: r.addressStatus, vulnerable: r.vulnerable,
      createdAt: r.createdAt, applications: r._count.applications, loans: r._count.loans, documents: r._count.documents,
      accountStatus: r.user.status, emailVerified: !!r.user.emailVerifiedAt, phoneVerified: !!r.user.phoneVerifiedAt, mfa: !!r.user.mfaEnrolledAt,
      lastLoginAt: r.user.lastLoginAt, lastIp: e?.ip ?? null, lastLocation: this.place(e?.geo) ?? e?.geoCountry ?? null,
    }; });
  }
  private maskEmail(e: string) { return e.replace(/^(.{2}).*(@.*)$/, '$1•••$2'); }

  /**
   * Everything staff need on one customer: contact + location, sign-in sessions and history (IP, location, device), applications (with the IP they
   * were started from), loans, bank accounts (masked), verification cases, consents and file counts. Viewing is audited.
   */
  async overview(auth: AuthContext, meta: RequestMeta, customerId: string) {
    const p = await this.prisma.customerProfile.findUnique({ where: { id: customerId }, include: { user: true, addresses: { orderBy: { createdAt: 'desc' } }, bankAccounts: true, consents: { orderBy: { grantedAt: 'desc' }, take: 30 } } });
    if (!p) throw notFound('Customer');
    this.policy.assert(auth, 'customer:read', { country: p.countryOfResidence });
    await this.audit.record({ event: 'CUSTOMER_OVERVIEW_VIEWED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'VIEW' });
    const contact = !auth.roles.includes('AUDITOR');
    const [sessions, logins, apps, loans, cases, docCount, notes] = await Promise.all([
      this.prisma.session.findMany({ where: { userId: p.userId }, orderBy: { createdAt: 'desc' }, take: 25, select: { id: true, ip: true, geo: true, geoCountry: true, userAgent: true, createdAt: true, lastSeenAt: true, revokedAt: true, revokeReason: true, expiresAt: true, mfaVerifiedAt: true } }),
      this.prisma.loginEvent.findMany({ where: { userId: p.userId }, orderBy: { createdAt: 'desc' }, take: 40, select: { id: true, result: true, ip: true, geo: true, geoCountry: true, userAgent: true, riskFlags: true, createdAt: true } }),
      this.prisma.application.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 25, include: { product: { select: { name: true } } } }),
      this.prisma.loan.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 25 }),
      this.prisma.verificationCase.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, reference: true, type: true, status: true, source: true, identityConfidence: true, createdAt: true, decidedAt: true } }),
      this.prisma.document.count({ where: { ownerCustomerId: customerId, deletedAt: null } }),
      this.prisma.notification.count({ where: { userId: p.userId } }),
    ]);
    // where was each application started from? best-effort: reuse the location of a sign-in from the same IP
    const geoByIp = new Map<string, any>(); for (const l of logins) if (l.ip && l.geo && !geoByIp.has(l.ip)) geoByIp.set(l.ip, l.geo); for (const s2 of sessions) if (s2.ip && s2.geo && !geoByIp.has(s2.ip)) geoByIp.set(s2.ip, s2.geo);
    const firstLogin = await this.prisma.loginEvent.findFirst({ where: { userId: p.userId }, orderBy: { createdAt: 'asc' }, select: { ip: true, geo: true, geoCountry: true, createdAt: true } });
    const countries = [...new Set([...sessions.map((x) => x.geoCountry), ...logins.map((x) => x.geoCountry)].filter(Boolean))] as string[];
    return {
      id: p.id, userId: p.userId, name: `${p.legalFirstName ?? ''} ${p.middleName ?? ''} ${p.legalLastName ?? ''}`.replace(/\s+/g, ' ').trim(), kind: p.kind,
      email: contact ? p.user.email : this.maskEmail(p.user.email), phone: contact ? p.user.phone : null, alternativePhone: contact ? p.alternativePhone : null,
      dateOfBirth: p.dateOfBirth, countryOfBirth: p.countryOfBirth, citizenships: p.citizenships, countryOfResidence: p.countryOfResidence, maritalStatus: p.maritalStatus, residentialStatus: p.residentialStatus, preferredLanguage: p.preferredLanguage,
      identityStatus: p.identityStatus, addressStatus: p.addressStatus, vulnerable: p.vulnerable, restrictedProcessing: p.restrictedProcessing,
      account: { status: p.user.status, createdAt: p.user.createdAt, lastLoginAt: p.user.lastLoginAt, emailVerified: !!p.user.emailVerifiedAt, phoneVerified: !!p.user.phoneVerifiedAt, mfaEnrolled: !!p.user.mfaEnrolledAt, failedLogins: p.user.failedLoginCount, lockedUntil: p.user.lockedUntil },
      registration: firstLogin ? { ip: firstLogin.ip, location: this.place(firstLogin.geo) ?? firstLogin.geoCountry, at: firstLogin.createdAt } : null,
      signInCountries: countries, mismatchWithResidence: !!p.countryOfResidence && countries.some((c) => c !== p.countryOfResidence),
      addresses: p.addresses.map((a) => ({ id: a.id, kind: a.kind, line1: a.line1, line2: a.line2, city: a.city, region: a.region, postalCode: a.postalCode, country: a.country, current: a.isCurrent, status: a.verificationStatus, since: a.residentSince, tenure: a.tenure })),
      sessions: sessions.map((x) => ({ id: x.id, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, asn: (x.geo as any)?.org ?? null, device: x.userAgent, startedAt: x.createdAt, lastSeenAt: x.lastSeenAt, active: !x.revokedAt && x.expiresAt > new Date(), revokedAt: x.revokedAt, revokeReason: x.revokeReason, mfa: !!x.mfaVerifiedAt })),
      logins: logins.map((x) => ({ id: x.id, result: x.result, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, device: x.userAgent, flags: x.riskFlags, at: x.createdAt })),
      applications: apps.map((a) => ({ id: a.id, reference: a.reference, product: a.product?.name, status: a.status, amountMinor: Number(a.amountMinor), currency: a.currency, country: a.country, channel: a.channel, ip: a.ip, location: a.ip ? this.place(geoByIp.get(a.ip)) : null, startedAt: a.createdAt, submittedAt: a.submittedAt })),
      loans: loans.map((l) => ({ id: l.id, loanNumber: l.loanNumber, status: l.status, currency: l.currency, country: l.country })),
      bankAccounts: p.bankAccounts.map((b) => ({ id: b.id, holderName: b.holderName, bankName: b.bankName, last4: b.accountLast4, currency: b.currency, status: b.status, verifiedAt: b.verifiedAt })),
      verificationCases: cases, consents: p.consents.map((c) => ({ id: c.id, purpose: c.purpose, granted: c.granted, at: c.grantedAt, withdrawnAt: c.withdrawnAt, ip: c.ip, channel: c.channel })),
      counts: { documents: docCount, notifications: notes, applications: apps.length, loans: loans.length },
    };
  }

  /** Suspend / re-enable the sign-in of a customer account. Suspending also signs them out everywhere. */
  async setAccountStatus(auth: AuthContext, meta: RequestMeta, customerId: string, status: 'ACTIVE' | 'DISABLED', reason: string) {
    this.policy.assert(auth, 'customer:update');
    if (!reason || reason.trim().length < 10) throw new DomainError('REASON_REQUIRED', 'Record a reason (10+ characters)', 422);
    const p = await this.prisma.customerProfile.findUnique({ where: { id: customerId } });
    if (!p) throw notFound('Customer');
    await this.prisma.user.update({ where: { id: p.userId }, data: { status, ...(status === 'ACTIVE' ? { failedLoginCount: 0, lockedUntil: null } : {}) } });
    if (status === 'DISABLED') await this.prisma.session.updateMany({ where: { userId: p.userId, revokedAt: null }, data: { revokedAt: new Date(), revokeReason: 'ADMIN_SUSPENDED' } });
    await this.audit.record({ event: status === 'DISABLED' ? 'CUSTOMER_ACCOUNT_SUSPENDED' : 'CUSTOMER_ACCOUNT_REINSTATED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'user', resourceId: p.userId, action: 'UPDATE', reason });
  }
  async revokeSessions(auth: AuthContext, meta: RequestMeta, customerId: string, sessionId?: string) {
    this.policy.assert(auth, 'customer:update');
    const p = await this.prisma.customerProfile.findUnique({ where: { id: customerId } });
    if (!p) throw notFound('Customer');
    const r = await this.prisma.session.updateMany({ where: { userId: p.userId, revokedAt: null, ...(sessionId ? { id: sessionId } : {}) }, data: { revokedAt: new Date(), revokeReason: 'ADMIN_REVOKED' } });
    await this.audit.record({ event: 'CUSTOMER_SESSIONS_REVOKED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'user', resourceId: p.userId, action: 'UPDATE', details: { count: r.count, sessionId: sessionId ?? 'all' } });
    return { revoked: r.count };
  }

  async staffView(auth: AuthContext, meta: RequestMeta, customerId: string) {
    const p = await this.profile(customerId);
    this.policy.assert(auth, 'customer:read', { country: p.countryOfResidence });
    await this.audit.record({ event: 'CUSTOMER_RECORD_VIEWED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'VIEW' });
    const canSeeContact = !auth.roles.includes('AUDITOR');
    return { ...p, user: canSeeContact ? p.user : { email: this.maskEmail(p.user.email) }, secondaryEmail: undefined, alternativePhone: undefined };
  }

  async setVulnerability(auth: AuthContext, meta: RequestMeta, customerId: string, a: { active: boolean; category: string; note?: string; reviewAt?: string }) {
    if (a.active) {
      await this.prisma.vulnerabilityFlag.create({ data: { customerId, category: a.category, setBy: auth.user.id, note: a.note?.slice(0, 200), reviewAt: a.reviewAt ? toDate(a.reviewAt) : null } });
      await this.prisma.customerProfile.update({ where: { id: customerId }, data: { vulnerable: true } });
      await this.prisma.collectionCase.updateMany({ where: { loan: { customerId }, closedAt: null }, data: { holdReason: 'VULNERABILITY' } });
      await this.prisma.loan.updateMany({ where: { customerId }, data: { escalationHold: true } });
    } else {
      await this.prisma.vulnerabilityFlag.updateMany({ where: { customerId, active: true }, data: { active: false } });
      await this.prisma.customerProfile.update({ where: { id: customerId }, data: { vulnerable: false } });
    }
    await this.audit.record({ event: a.active ? 'VULNERABILITY_FLAG_SET' : 'VULNERABILITY_FLAG_CLEARED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'UPDATE', details: { category: a.category } });
  }
}