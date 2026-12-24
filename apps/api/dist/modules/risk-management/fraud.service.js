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
exports.FraudService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const field_encryption_service_1 = require("../../infrastructure/encryption/field-encryption.service");
const vault_service_1 = require("../../infrastructure/encryption/vault.service");
const audit_service_1 = require("../audit/audit.service");
const models_service_1 = require("./models.service");
const http_1 = require("../../common/http");
const DISPOSABLE = new Set(['mailinator.com', 'guerrillamail.com', '10minutemail.com', 'tempmail.com', 'yopmail.com', 'trashmail.com']);
let FraudService = class FraudService {
    prisma;
    fe;
    vault;
    audit;
    models;
    constructor(prisma, fe, vault, audit, models) {
        this.prisma = prisma;
        this.fe = fe;
        this.vault = vault;
        this.audit = audit;
        this.models = models;
    }
    /** Build blind-index fingerprints so duplicates can be found without decrypting anything. */
    async fingerprint(applicationId, identifierBlindIdx) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { customer: { include: { user: true, addresses: { where: { isCurrent: true, kind: 'RESIDENTIAL' }, take: 1 } } } } });
        const c = app.customer;
        const addr = c.addresses[0];
        const docs = await this.prisma.documentVersion.findMany({ where: { document: { applicationId } }, select: { sha256: true } });
        const fp = {
            applicationId, customerId: c.id, identifierBlindIdx: identifierBlindIdx ?? null, emailHash: this.fe.blind('email', c.user.email.toLowerCase()), phoneHash: c.user.phone ? this.fe.blind('phone', c.user.phone) : null,
            deviceHash: app.deviceHash, ipHash: app.ip ? this.fe.blind('ip', app.ip) : null, nameHash: this.fe.blind('name', `${c.legalFirstName} ${c.legalLastName}`.toLowerCase()),
            addressDobHash: addr && c.dateOfBirth ? this.fe.blind('addr-dob', `${addr.postalCode}|${addr.line1}|${c.dateOfBirth.toISOString().slice(0, 10)}`.toLowerCase()) : null, docHashes: docs.map((d) => d.sha256),
        };
        await this.prisma.applicationFingerprint.upsert({ where: { applicationId }, update: fp, create: fp });
        return fp;
    }
    async assess(applicationId) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true, customer: { include: { user: true } } } });
        const fp = await this.prisma.applicationFingerprint.findUniqueOrThrow({ where: { applicationId } });
        const since = new Date(Date.now() - 24 * 3_600_000);
        const other = (extra) => this.prisma.applicationFingerprint.findMany({ where: { applicationId: { not: applicationId }, customerId: { not: fp.customerId }, ...extra }, select: { customerId: true } });
        const distinct = (rows) => new Set(rows.map((r) => r.customerId)).size;
        const dupIdentifier = fp.identifierBlindIdx ? distinct(await other({ identifierBlindIdx: fp.identifierBlindIdx })) : 0;
        const dupDevice = fp.deviceHash ? distinct(await other({ deviceHash: fp.deviceHash })) + 1 : 0;
        const dupContact = distinct([...(await other({ emailHash: fp.emailHash })), ...(fp.phoneHash ? await other({ phoneHash: fp.phoneHash }) : [])]);
        const sameAddrDobDifferentName = fp.addressDobHash ? (await other({ addressDobHash: fp.addressDobHash, NOT: { nameHash: fp.nameHash } })).length > 0 : false;
        const docReuse = fp.docHashes.length ? (await this.prisma.applicationFingerprint.count({ where: { applicationId: { not: applicationId }, customerId: { not: fp.customerId }, docHashes: { hasSome: fp.docHashes } } })) > 0 : false;
        const appsDevice = fp.deviceHash ? await this.prisma.application.count({ where: { deviceHash: fp.deviceHash, createdAt: { gt: since } } }) : 0;
        const appsIp = fp.ipHash ? await this.prisma.applicationFingerprint.count({ where: { ipHash: fp.ipHash, createdAt: { gt: since } } }) : 0;
        const login = await this.prisma.loginEvent.findFirst({ where: { userId: app.customer.userId, riskFlags: { has: 'IMPOSSIBLE_TRAVEL' } } });
        const bank = await this.prisma.bankAccount.findFirst({ where: { customerId: app.customerId, status: { not: 'REVOKED' } }, orderBy: { createdAt: 'desc' } });
        const answers = await this.prisma.applicationAnswer.findFirst({ where: { applicationId, stepKey: 'REVIEW' } });
        const [first] = await this.prisma.applicationEvent.findMany({ where: { applicationId }, orderBy: { createdAt: 'asc' }, take: 1 });
        const submitted = app.submittedAt ?? new Date();
        const facts = {
            dupIdentifierApplicants: dupIdentifier, dupDeviceApplicants: dupDevice, dupContactApplicants: dupContact, dupAddressDobDifferentName: sameAddrDobDifferentName, documentHashReused: docReuse,
            appsFromDevice24h: appsDevice, appsFromIp24h: appsIp, impossibleTravel: !!login, disposableEmail: DISPOSABLE.has(app.customer.user.email.split('@')[1] ?? ''),
            completionSeconds: first ? (submitted.getTime() - first.createdAt.getTime()) / 1000 : 9999, accountAgeMinutes: (submitted.getTime() - app.customer.user.createdAt.getTime()) / 60_000,
            bankHolderNameMatch: bank?.nameMatchScore !== null && bank?.nameMatchScore !== undefined ? Number(bank.nameMatchScore) : 1,
        };
        void answers;
        const { id: modelId, rules } = await this.models.fraudRules(app.country, app.product.category);
        const r = (0, engine_1.fraudRisk)(facts, rules);
        await this.prisma.scoreResult.create({ data: { applicationId, customerId: app.customerId, kind: 'FRAUD_RISK', modelId, score: r.score, band: r.band, components: facts, reasons: r.triggered } });
        if (r.band !== 'LOW') {
            await this.prisma.fraudAlert.create({ data: { applicationId, customerId: app.customerId, score: r.score, band: r.band, ruleHits: r.triggered } });
            await this.prisma.application.update({ where: { id: applicationId }, data: { riskFlags: { push: r.band === 'HIGH' ? 'FRAUD_HIGH' : 'FRAUD_MEDIUM' } } });
        }
        return r;
    }
    alerts(q) {
        return this.prisma.fraudAlert.findMany({ where: { status: q.status ?? 'OPEN' }, orderBy: [{ score: 'desc' }, { createdAt: 'asc' }], take: q.take, skip: q.skip });
    }
    async resolve(auth, meta, id, outcome, note) {
        const a = await this.prisma.fraudAlert.findUnique({ where: { id } });
        if (!a)
            throw (0, http_1.notFound)('Alert');
        if (note.length < 10)
            throw new http_1.DomainError('RATIONALE_REQUIRED', 'Record your rationale', 422);
        await this.prisma.fraudAlert.update({ where: { id }, data: { status: outcome, outcome: note, assignedToId: auth.user.id, closedAt: new Date() } });
        if (a.applicationId) {
            const app = await this.prisma.application.findUniqueOrThrow({ where: { id: a.applicationId } });
            const flags = app.riskFlags.filter((f) => !f.startsWith('FRAUD_'));
            await this.prisma.application.update({ where: { id: app.id }, data: { riskFlags: outcome === 'CONFIRMED' ? [...flags, 'FRAUD_CONFIRMED'] : flags } });
        }
        await this.audit.record({ event: 'FRAUD_ALERT_RESOLVED', ...this.audit.fromAuth(auth, meta), customerId: a.customerId, resource: 'fraud_alert', resourceId: id, action: 'DECIDE', details: { outcome } });
    }
};
exports.FraudService = FraudService;
exports.FraudService = FraudService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, field_encryption_service_1.FieldEncryption, vault_service_1.VaultService, audit_service_1.AuditService, models_service_1.ModelsService])
], FraudService);
//# sourceMappingURL=fraud.service.js.map