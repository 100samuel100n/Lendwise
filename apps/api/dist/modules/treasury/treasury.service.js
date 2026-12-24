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
exports.TreasuryService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const field_encryption_service_1 = require("../../infrastructure/encryption/field-encryption.service");
const audit_service_1 = require("../audit/audit.service");
const two_person_service_1 = require("../authorization/two-person.service");
const http_1 = require("../../common/http");
let TreasuryService = class TreasuryService {
    prisma;
    fe;
    audit;
    twoPerson;
    constructor(prisma, fe, audit, twoPerson) {
        this.prisma = prisma;
        this.fe = fe;
        this.audit = audit;
        this.twoPerson = twoPerson;
    }
    // ---------------- funding sources ----------------
    listSources() { return this.prisma.fundingSource.findMany({ orderBy: { name: 'asc' } }).then((r) => r.map((s) => ({ ...s, limitMinor: s.limitMinor.toString(), utilisedMinor: s.utilisedMinor.toString(), availableMinor: (s.limitMinor - s.utilisedMinor).toString() }))); }
    async createSource(auth, meta, d) {
        const s = await this.prisma.fundingSource.create({ data: { name: d.name, type: d.type, currency: d.currency, limitMinor: BigInt(d.limitMinor), agreementRef: d.agreementRef, eligibility: d.eligibility, reportingObligations: d.reportingObligations, countries: d.countries ?? [], expiresAt: d.expiresAt ? new Date(d.expiresAt) : null, legalEntityId: d.legalEntityId } });
        await this.audit.record({ event: 'FUNDING_SOURCE_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'funding_source', resourceId: s.id, action: 'CREATE' });
        return s;
    }
    /** Capacity + eligibility check. Reserves capacity atomically so concurrent disbursements cannot over-draw a facility. */
    async reserve(tx, a) {
        const sources = await tx.fundingSource.findMany({ where: { status: 'ACTIVE', currency: a.currency, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: { utilisedMinor: 'asc' } });
        for (const s of sources) {
            const el = (s.eligibility ?? {});
            if (el.categories && !el.categories.includes(a.category))
                continue;
            if (s.countries.length && !s.countries.includes(a.country))
                continue;
            if (el.countries && !el.countries.includes(a.country))
                continue;
            const upd = await tx.$executeRaw `UPDATE "FundingSource" SET "utilisedMinor" = "utilisedMinor" + ${BigInt(a.amountMinor)} WHERE "id" = ${s.id}::uuid AND "utilisedMinor" + ${BigInt(a.amountMinor)} <= "limitMinor"`;
            if (upd === 1) {
                await tx.fundingAllocation.create({ data: { fundingSourceId: s.id, loanId: a.loanId, amountMinor: BigInt(a.amountMinor) } });
                return s;
            }
        }
        throw new http_1.DomainError('NO_FUNDING_CAPACITY', 'No funding source has capacity/eligibility for this loan', 422);
    }
    async release(tx, loanId) {
        const al = await tx.fundingAllocation.findMany({ where: { loanId } });
        for (const a of al) {
            await tx.fundingSource.update({ where: { id: a.fundingSourceId }, data: { utilisedMinor: { decrement: a.amountMinor - a.releasedMinor } } });
            await tx.fundingAllocation.update({ where: { id: a.id }, data: { releasedMinor: a.amountMinor } });
        }
    }
    // ---------------- treasury (bank) accounts ----------------
    async addAccount(auth, meta, d) {
        const id = crypto.randomUUID();
        const clean = d.accountIdentifier.replace(/\s/g, '').toUpperCase();
        const a = await this.prisma.treasuryAccount.create({ data: { id, name: d.name, bankName: d.bankName, currency: d.currency, accountEnc: await this.fe.encrypt(clean, `treasury|${id}`), accountLast4: clean.slice(-4), legalEntityId: d.legalEntityId, purpose: d.purpose } });
        await this.audit.record({ event: 'TREASURY_ACCOUNT_ADDED', ...this.audit.fromAuth(auth, meta), resource: 'treasury_account', resourceId: id, action: 'CREATE' });
        return { ...a, accountEnc: undefined };
    }
    listAccounts() { return this.prisma.treasuryAccount.findMany({ select: { id: true, name: true, bankName: true, currency: true, accountLast4: true, purpose: true, status: true, legalEntityId: true } }); }
    // ---------------- reconciliation ----------------
    async importStatement(auth, meta, treasuryAccountId, lines) {
        const acct = await this.prisma.treasuryAccount.findUnique({ where: { id: treasuryAccountId } });
        if (!acct)
            throw (0, http_1.notFound)('Treasury account');
        const batch = crypto.randomUUID();
        await this.prisma.bankStatementLine.createMany({ data: lines.map((l) => ({ treasuryAccountId, importBatch: batch, valueDate: new Date(l.valueDate), amountMinor: BigInt(l.amountMinor), currency: acct.currency, reference: l.reference, counterparty: l.counterparty })) });
        await this.audit.record({ event: 'STATEMENT_IMPORTED', ...this.audit.fromAuth(auth, meta), resource: 'treasury_account', resourceId: treasuryAccountId, action: 'CREATE', details: { lines: lines.length, batch } });
        return { batch, imported: lines.length };
    }
    /** Auto-match by (amount, currency, reference token). Credits match customer payments; debits match disbursements. Anything else is an EXCEPTION. */
    async reconcile(auth, meta, treasuryAccountId) {
        const lines = await this.prisma.bankStatementLine.findMany({ where: { treasuryAccountId, status: 'UNMATCHED' } });
        let matched = 0;
        let exceptions = 0;
        for (const l of lines) {
            const amt = l.amountMinor < 0n ? -l.amountMinor : l.amountMinor;
            const ref = (l.reference ?? '').toUpperCase();
            if (l.amountMinor > 0n) {
                const p = await this.prisma.paymentTransaction.findFirst({ where: { direction: 'IN', amountMinor: amt, currency: l.currency, reconStatus: 'UNMATCHED', status: { in: ['PENDING', 'SUCCEEDED'] }, OR: [{ reference: { in: ref.split(/\s+/) } }, { railReference: ref || undefined }] } });
                if (p) {
                    await this.prisma.$transaction([this.prisma.paymentTransaction.update({ where: { id: p.id }, data: { reconStatus: 'MATCHED' } }), this.prisma.bankStatementLine.update({ where: { id: l.id }, data: { status: 'MATCHED', matchedPaymentId: p.id } })]);
                    matched++;
                    continue;
                }
            }
            else {
                const d = await this.prisma.disbursement.findFirst({ where: { netAmountMinor: amt, currency: l.currency, status: { in: ['SUBMITTED', 'SETTLED'] }, reconciledAt: null, OR: [{ reference: { in: ref.split(/\s+/) } }, { railReference: ref || undefined }] } });
                if (d) {
                    await this.prisma.$transaction([this.prisma.disbursement.update({ where: { id: d.id }, data: { reconciledAt: new Date() } }), this.prisma.bankStatementLine.update({ where: { id: l.id }, data: { status: 'MATCHED', matchedDisbursementId: d.id } })]);
                    matched++;
                    continue;
                }
            }
            await this.prisma.bankStatementLine.update({ where: { id: l.id }, data: { status: 'EXCEPTION' } });
            exceptions++;
        }
        const run = await this.prisma.reconciliationRun.create({ data: { treasuryAccountId, runBy: auth.user.id, matched, unmatched: lines.length - matched - exceptions, exceptions } });
        await this.audit.record({ event: 'RECONCILIATION_RUN', ...this.audit.fromAuth(auth, meta), resource: 'treasury_account', resourceId: treasuryAccountId, action: 'RECONCILE', details: { matched, exceptions } });
        return run;
    }
    exceptions(treasuryAccountId) { return this.prisma.bankStatementLine.findMany({ where: { status: 'EXCEPTION', ...(treasuryAccountId ? { treasuryAccountId } : {}) }, orderBy: { valueDate: 'desc' }, take: 200 }).then((r) => r.map((x) => ({ ...x, amountMinor: x.amountMinor.toString() }))); }
    async liquidity() {
        const src = await this.prisma.fundingSource.findMany({ where: { status: 'ACTIVE' } });
        const byCur = {};
        for (const s of src) {
            const e = (byCur[s.currency] ??= { limit: 0, used: 0 });
            e.limit += (0, http_1.num)(s.limitMinor);
            e.used += (0, http_1.num)(s.utilisedMinor);
        }
        return Object.entries(byCur).map(([currency, v]) => ({ currency, limitMinor: v.limit, utilisedMinor: v.used, availableMinor: v.limit - v.used, utilisationPct: v.limit ? Number(((v.used / v.limit) * 100).toFixed(1)) : 0 }));
    }
};
exports.TreasuryService = TreasuryService;
exports.TreasuryService = TreasuryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, field_encryption_service_1.FieldEncryption, audit_service_1.AuditService, two_person_service_1.TwoPersonService])
], TreasuryService);
//# sourceMappingURL=treasury.service.js.map