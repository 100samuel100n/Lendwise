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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CustomersService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const vault_service_1 = require("../../infrastructure/encryption/vault.service");
const field_encryption_service_1 = require("../../infrastructure/encryption/field-encryption.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const two_person_service_1 = require("../authorization/two-person.service");
const compliance_service_1 = require("../regulatory-config/compliance.service");
const notification_service_1 = require("../notifications/notification.service");
const adapters_1 = require("../../integrations/adapters");
const http_1 = require("../../common/http");
let CustomersService = class CustomersService {
    prisma;
    vault;
    fe;
    audit;
    policy;
    twoPerson;
    compliance;
    notify;
    bankVerify;
    constructor(prisma, vault, fe, audit, policy, twoPerson, compliance, notify, bankVerify) {
        this.prisma = prisma;
        this.vault = vault;
        this.fe = fe;
        this.audit = audit;
        this.policy = policy;
        this.twoPerson = twoPerson;
        this.compliance = compliance;
        this.notify = notify;
        this.bankVerify = bankVerify;
    }
    // ---------------- profile ----------------
    async profile(customerId) {
        const p = await this.prisma.customerProfile.findUnique({ where: { id: customerId }, include: { addresses: { where: { isCurrent: true } }, user: { select: { email: true, phone: true, phoneVerifiedAt: true, emailVerifiedAt: true } } } });
        if (!p)
            throw (0, http_1.notFound)('Profile');
        const ids = await this.prisma.identityRecord.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' }, select: { id: true, documentType: true, documentNumberMask: true, identifierType: true, identifierMask: true, expiryDate: true, issuingCountry: true } });
        return { ...p, identityRecords: ids };
    }
    async updateProfile(auth, meta, customerId, d) {
        const data = {};
        for (const k of ['legalFirstName', 'middleName', 'legalLastName', 'previousNames', 'countryOfBirth', 'citizenships', 'countryOfResidence', 'gender', 'maritalStatus', 'residentialStatus', 'preferredLanguage', 'taxResidencies', 'secondaryEmail', 'alternativePhone'])
            if (d[k] !== undefined)
                data[k] = d[k];
        if (d.dateOfBirth)
            data.dateOfBirth = (0, http_1.toDate)(d.dateOfBirth);
        const cur = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
        // identity-defining fields change => identity must be re-verified
        const identityChanged = ['legalFirstName', 'legalLastName', 'dateOfBirth'].some((k) => d[k] !== undefined && String(d[k]) !== String(cur[k]?.toISOString?.().slice(0, 10) ?? cur[k]));
        if (identityChanged && cur.identityStatus === 'VERIFIED')
            data.identityStatus = 'REQUIRES_MANUAL_REVIEW';
        const upd = await this.prisma.customerProfile.update({ where: { id: customerId }, data });
        await this.audit.record({ event: 'PROFILE_UPDATED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'UPDATE', details: { fields: Object.keys(data), identityReverificationTriggered: identityChanged } });
        return upd;
    }
    async setAddress(tx, customerId, kind, a, extra = {}) {
        await tx.address.updateMany({ where: { customerId, kind, isCurrent: true }, data: { isCurrent: false } });
        return tx.address.create({ data: { customerId, kind, line1: a.line1, line2: a.line2, unit: a.unit, city: a.city, region: a.region, postalCode: a.postalCode, country: a.country, residentSince: extra.residentSince ? (0, http_1.toDate)(extra.residentSince) : null, tenure: extra.tenure } });
    }
    // ---------------- identity (vault tokenisation) ----------------
    /**
     * The ONLY place national identifiers enter the system. Collected at the identity step, format/checksum validated,
     * immediately tokenised into the separate vault DB, never stored/logged in clear anywhere else.
     */
    async recordIdentity(auth, meta, a) {
        const c = shared_1.COUNTRY_BY_CODE[a.country];
        if (!c)
            throw new http_1.DomainError('UNKNOWN_COUNTRY', 'Unknown country', 422);
        if (!c.idDocuments.includes(a.documentType))
            throw new http_1.DomainError('DOCUMENT_NOT_ACCEPTED', `This document type is not accepted in ${c.name}`, 422);
        const profile = await this.compliance.activeProfile(a.country, a.region ?? null, a.category);
        const actor = { id: auth?.user.id ?? 'system', service: 'customers.identity' };
        const doc = (0, shared_1.validateIdentifier)('PASSPORT_GENERIC', a.documentNumber);
        if (!doc.valid)
            throw new http_1.DomainError('DOCUMENT_NUMBER_INVALID', 'Document number looks invalid', 422);
        const docTok = await this.vault.tokenize({ subjectId: a.customerId, country: a.country, idType: `DOC_${a.documentType}`, value: doc.normalized, purpose: 'identity_verification', actor });
        let idTok = null;
        let checksum = false;
        const collectable = c.identifiers.filter((i) => i.collectAt === 'IDENTITY_STEP' && !i.restrictedPurpose);
        if (collectable.length && !a.nationalIdentifier)
            throw new http_1.DomainError('NATIONAL_ID_REQUIRED', `Your ${collectable[0].label} is required to verify your identity`, 422);
        if (a.nationalIdentifier) {
            const def = c.identifiers.find((i) => i.type === a.nationalIdentifier.type);
            if (!def)
                throw new http_1.DomainError('IDENTIFIER_NOT_APPLICABLE', 'That identifier type is not used in this country', 422);
            const allowRestricted = (profile?.identificationRules?.permittedRestrictedIdentifiers ?? []);
            if (def.collectAt === 'NEVER_BY_DEFAULT' || (def.restrictedPurpose && !allowRestricted.includes(def.type))) {
                throw new http_1.DomainError('IDENTIFIER_NOT_PERMITTED', 'We are not permitted to collect this identifier for this product', 422);
            }
            const v = (0, shared_1.validateIdentifier)(def.validator, a.nationalIdentifier.value);
            if (!v.valid)
                throw new http_1.DomainError('IDENTIFIER_INVALID', v.reason ?? 'Identifier is not valid', 422);
            checksum = v.checksumVerified;
            idTok = await this.vault.tokenize({ subjectId: a.customerId, country: a.country, idType: def.type, value: v.normalized, purpose: 'identity_verification', actor });
        }
        const rec = await this.prisma.identityRecord.create({
            data: { customerId: a.customerId, applicationId: a.applicationId, country: a.country, documentType: a.documentType, documentNumberToken: docTok.token, documentNumberMask: docTok.mask, issuingCountry: a.issuingCountry, issueDate: a.issueDate ? (0, http_1.toDate)(a.issueDate) : null, expiryDate: (0, http_1.toDate)(a.expiryDate), identifierType: a.nationalIdentifier?.type, identifierToken: idTok?.token, identifierMask: idTok?.mask, identifierChecksumVerified: checksum },
        });
        await this.audit.record({ event: 'IDENTITY_RECORDED', ...(auth ? this.audit.fromAuth(auth, meta) : { actorType: 'SYSTEM' }), customerId: a.customerId, resource: 'identity_record', resourceId: rec.id, action: 'CREATE', details: { documentType: a.documentType, identifierType: a.nationalIdentifier?.type ?? null } });
        return { record: rec, identifierBlindIndex: idTok?.blindIndex ?? null, documentBlindIndex: docTok.blindIndex };
    }
    /** Staff reveal of a clear identifier: permission + step-up + reason + SECOND PERSON approval + immutable audit BEFORE release. */
    async revealIdentifier(auth, meta, customerId, identityRecordId, reason, note) {
        this.policy.assert(auth, 'identifier:reveal');
        const rec = await this.prisma.identityRecord.findFirst({ where: { id: identityRecordId, customerId } });
        if (!rec?.identifierToken)
            throw (0, http_1.notFound)('Identifier');
        const payload = { customerId, identityRecordId, reason };
        let approvalId;
        try {
            approvalId = await this.twoPerson.consume(auth.user.id, 'IDENTIFIER_REVEAL', 'identity_record', identityRecordId, payload);
        }
        catch (e) {
            if (e.code !== 'TWO_PERSON_REQUIRED')
                throw e;
            const r = await this.twoPerson.request(auth, { action: 'IDENTIFIER_REVEAL', resourceType: 'identity_record', resourceId: identityRecordId, payload: { ...payload, note }, ttlMinutes: 30 });
            return { pendingApproval: true, approvalRequestId: r.id };
        }
        await this.audit.record({ event: 'IDENTIFIER_REVEALED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'identity_record', resourceId: identityRecordId, action: 'REVEAL', reason, details: { note, approvalId, type: rec.identifierType } });
        const value = await this.vault.reveal(rec.identifierToken, { id: auth.user.id, service: 'admin.reveal' }, reason, approvalId);
        return { pendingApproval: false, type: rec.identifierType, value, expiresInSec: 30, notice: 'Displayed once. Do not copy, screenshot or record.' };
    }
    // ---------------- bank accounts ----------------
    async addBankAccount(auth, meta, customerId, a) {
        const clean = a.accountIdentifier.replace(/\s/g, '').toUpperCase();
        const id = crypto.randomUUID();
        const prof = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: customerId } });
        const legal = `${prof.legalFirstName ?? ''} ${prof.legalLastName ?? ''}`.trim();
        const hasLoans = (await this.prisma.loan.count({ where: { customerId, status: { notIn: ['CLOSED', 'RECOVERED'] } } })) > 0;
        const v = await this.bankVerify.verify({ country: a.country, currency: a.currency, holderName: a.holderName, accountIdentifier: clean });
        const nameScore = Math.min(v.nameMatchScore, legal ? (0, engine_1.nameSimilarity)(legal, a.holderName) : 1);
        const status = v.verified && nameScore >= 0.85 ? 'VERIFIED' : 'PENDING_VERIFICATION';
        const row = await this.prisma.bankAccount.create({
            data: { id, customerId, holderName: a.holderName, country: a.country, currency: a.currency, accountEnc: await this.fe.encrypt(clean, `bank|${id}`), accountLast4: clean.slice(-4), routingEnc: a.routing ? await this.fe.encrypt(a.routing, `bankr|${id}`) : null, bankName: a.bankName, notificationEmail: a.email?.trim().toLowerCase() || null, status, verifiedVia: v.method, verifiedAt: status === 'VERIFIED' ? new Date() : null, nameMatchScore: nameScore,
                // cooling-off after change when the customer already has credit: blocks payouts to a freshly-added account (account-takeover defence)
                cooldownUntil: hasLoans ? new Date(Date.now() + 72 * 3_600_000) : null },
        });
        await this.audit.record({ event: 'BANK_ACCOUNT_ADDED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'bank_account', resourceId: id, action: 'CREATE', details: { status, nameScore, cooldown: !!row.cooldownUntil } });
        if (hasLoans)
            await this.notify.send({ event: 'SECURITY_ALERT', userId: auth.user.id, vars: { what: 'a new bank account being added' } });
        return this.maskBank(row);
    }
    maskBank(b) { return { id: b.id, notificationEmail: b.notificationEmail ?? null, holderName: b.holderName, country: b.country, currency: b.currency, last4: b.accountLast4, bankName: b.bankName, status: b.status, cooldownUntil: b.cooldownUntil, verifiedAt: b.verifiedAt }; }
    async listBankAccounts(customerId) {
        return (await this.prisma.bankAccount.findMany({ where: { customerId, NOT: { status: 'REVOKED' } }, orderBy: { createdAt: 'desc' } })).map((b) => this.maskBank(b));
    }
    async removeBankAccount(auth, meta, customerId, id) {
        const inUse = await this.prisma.disbursement.count({ where: { beneficiaryAccountId: id, status: { in: ['PENDING_CHECKS', 'PENDING_AUTHORIZATION', 'AUTHORIZED', 'SUBMITTED'] } } });
        if (inUse)
            throw new http_1.DomainError('IN_USE', 'This account is being used for a payout in progress', 409);
        await this.prisma.bankAccount.updateMany({ where: { id, customerId }, data: { status: 'REVOKED' } });
        await this.audit.record({ event: 'BANK_ACCOUNT_REMOVED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'bank_account', resourceId: id, action: 'DELETE' });
    }
    async decryptBank(id) {
        const b = await this.prisma.bankAccount.findUniqueOrThrow({ where: { id } });
        return { account: await this.fe.decrypt(b.accountEnc, `bank|${id}`), routing: b.routingEnc ? await this.fe.decrypt(b.routingEnc, `bankr|${id}`) : undefined };
    }
    // ---------------- business borrowers (KYB, beneficial owners) ----------------
    async createBusiness(auth, meta, customerId, b) {
        const biz = await this.prisma.business.create({ data: { legalName: b.legalName, tradingName: b.tradingName, registrationNumber: b.registrationNumber.trim().toUpperCase(), country: b.country, region: b.region, legalForm: b.legalForm, incorporationDate: b.incorporationDate ? (0, http_1.toDate)(b.incorporationDate) : null, industry: b.industry, address: b.address, createdBy: auth.user.id, members: { create: { customerId, role: 'AUTHORISED_REPRESENTATIVE', isControlPerson: true, acceptedAt: new Date() } } } });
        await this.audit.record({ event: 'BUSINESS_CREATED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'business', resourceId: biz.id, action: 'CREATE' });
        return biz;
    }
    async addBusinessMember(auth, businessId, m) {
        const rep = await this.prisma.businessMember.findFirst({ where: { businessId, customerId: auth.customerId, role: 'AUTHORISED_REPRESENTATIVE' } });
        if (!rep)
            throw (0, http_1.forbidden)('Only an authorised representative can manage the business');
        if (m.ownershipPct !== undefined && (m.ownershipPct < 0 || m.ownershipPct > 100))
            throw new http_1.DomainError('INVALID', 'Ownership must be 0–100%', 422);
        return this.prisma.businessMember.create({ data: { businessId, invitedEmail: m.email.toLowerCase(), role: m.role, ownershipPct: m.ownershipPct, isControlPerson: !!m.isControlPerson } });
    }
    myBusinesses(customerId) {
        return this.prisma.business.findMany({ where: { members: { some: { customerId } } }, include: { members: { select: { id: true, role: true, ownershipPct: true, isControlPerson: true, verificationStatus: true, invitedEmail: true } } } });
    }
    // ---------------- staff-facing ----------------
    async search(auth, q, take) {
        this.policy.assert(auth, 'customer:read');
        const term = q.trim();
        if (term.length < 3)
            return [];
        const rows = await this.prisma.customerProfile.findMany({
            where: { OR: [{ user: { email: { contains: term, mode: 'insensitive' } } }, { legalLastName: { contains: term, mode: 'insensitive' } }, { applications: { some: { reference: { contains: term, mode: 'insensitive' } } } }, { loans: { some: { loanNumber: { contains: term, mode: 'insensitive' } } } }] },
            include: { user: { select: { email: true } } }, take,
        });
        return rows.map((r) => ({ id: r.id, name: `${r.legalFirstName ?? ''} ${r.legalLastName ?? ''}`.trim(), email: this.maskEmail(r.user.email), country: r.countryOfResidence, identityStatus: r.identityStatus, vulnerable: r.vulnerable }));
    }
    maskEmail(e) { return e.replace(/^(.{2}).*(@.*)$/, '$1•••$2'); }
    async staffView(auth, meta, customerId) {
        const p = await this.profile(customerId);
        this.policy.assert(auth, 'customer:read', { country: p.countryOfResidence });
        await this.audit.record({ event: 'CUSTOMER_RECORD_VIEWED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'VIEW' });
        const canSeeContact = !auth.roles.includes('AUDITOR');
        return { ...p, user: canSeeContact ? p.user : { email: this.maskEmail(p.user.email) }, secondaryEmail: undefined, alternativePhone: undefined };
    }
    async setVulnerability(auth, meta, customerId, a) {
        if (a.active) {
            await this.prisma.vulnerabilityFlag.create({ data: { customerId, category: a.category, setBy: auth.user.id, note: a.note?.slice(0, 200), reviewAt: a.reviewAt ? (0, http_1.toDate)(a.reviewAt) : null } });
            await this.prisma.customerProfile.update({ where: { id: customerId }, data: { vulnerable: true } });
            await this.prisma.collectionCase.updateMany({ where: { loan: { customerId }, closedAt: null }, data: { holdReason: 'VULNERABILITY' } });
            await this.prisma.loan.updateMany({ where: { customerId }, data: { escalationHold: true } });
        }
        else {
            await this.prisma.vulnerabilityFlag.updateMany({ where: { customerId, active: true }, data: { active: false } });
            await this.prisma.customerProfile.update({ where: { id: customerId }, data: { vulnerable: false } });
        }
        await this.audit.record({ event: a.active ? 'VULNERABILITY_FLAG_SET' : 'VULNERABILITY_FLAG_CLEARED', ...this.audit.fromAuth(auth, meta), customerId, resource: 'customer_profile', resourceId: customerId, action: 'UPDATE', details: { category: a.category } });
    }
};
exports.CustomersService = CustomersService;
exports.CustomersService = CustomersService = __decorate([
    (0, common_1.Injectable)(),
    __param(8, (0, common_1.Inject)(adapters_1.BANK_VERIFICATION)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, vault_service_1.VaultService, field_encryption_service_1.FieldEncryption, audit_service_1.AuditService,
        policy_service_1.PolicyService, two_person_service_1.TwoPersonService, compliance_service_1.ComplianceService, notification_service_1.NotificationService, Object])
], CustomersService);
//# sourceMappingURL=customers.service.js.map