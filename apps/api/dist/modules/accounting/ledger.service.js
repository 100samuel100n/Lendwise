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
exports.LedgerService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const http_1 = require("../../common/http");
const TYPE = {
    CASH: 'ASSET', DISBURSEMENT_CLEARING: 'ASSET', LOAN_PRINCIPAL_RECEIVABLE: 'ASSET', INTEREST_RECEIVABLE: 'ASSET', FEES_RECEIVABLE: 'ASSET', PENALTY_RECEIVABLE: 'ASSET',
    TAX_PAYABLE: 'LIABILITY', SUSPENSE_UNAPPLIED: 'LIABILITY', REFUNDS_PAYABLE: 'LIABILITY', INTEREST_INCOME: 'INCOME', FEE_INCOME: 'INCOME', PENALTY_INCOME: 'INCOME', RECOVERIES_INCOME: 'INCOME', CREDIT_LOSS_EXPENSE: 'EXPENSE', FX_GAIN_LOSS: 'INCOME',
};
const NAMES = { CASH: 'Cash / bank', LOAN_PRINCIPAL_RECEIVABLE: 'Loans receivable — principal', INTEREST_RECEIVABLE: 'Interest receivable', FEES_RECEIVABLE: 'Fees receivable', PENALTY_RECEIVABLE: 'Penalties receivable', TAX_PAYABLE: 'Taxes payable', SUSPENSE_UNAPPLIED: 'Unapplied customer funds (suspense)', REFUNDS_PAYABLE: 'Refunds payable', INTEREST_INCOME: 'Interest income', FEE_INCOME: 'Fee income', PENALTY_INCOME: 'Penalty income', RECOVERIES_INCOME: 'Recoveries', CREDIT_LOSS_EXPENSE: 'Credit loss expense', FX_GAIN_LOSS: 'FX gain/loss', DISBURSEMENT_CLEARING: 'Disbursement clearing' };
/**
 * General ledger. Rules enforced here AND in the database (hardening.sql):
 *  - double-entry; entries balance in one currency; amounts are integers
 *  - entries are immutable; corrections are new reversing entries
 *  - posting is idempotent by key (retries/webhook replays cannot double-post)
 *  - subledger (loan balances) is reconcilable to the ledger — see reconcileLoan()
 */
let LedgerService = class LedgerService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async account(tx, legalEntityId, code, currency, treasuryAccountId) {
        const treasury = code === engine_1.ACCOUNTS.CASH ? treasuryAccountId ?? null : null;
        const found = await tx.ledgerAccount.findFirst({ where: { legalEntityId, logicalCode: code, currency, treasuryAccountId: treasury } });
        if (found)
            return found;
        await tx.$executeRaw `SELECT pg_advisory_xact_lock(hashtext(${`ledger-acct:${legalEntityId}:${code}:${currency}:${treasury ?? ''}`}))`;
        const again = await tx.ledgerAccount.findFirst({ where: { legalEntityId, logicalCode: code, currency, treasuryAccountId: treasury } });
        if (again)
            return again;
        return tx.ledgerAccount.create({ data: { legalEntityId, logicalCode: code, name: NAMES[code] ?? code, type: TYPE[code], currency, treasuryAccountId: treasury } });
    }
    async post(tx, draft, ctx) {
        (0, engine_1.assertBalanced)(draft);
        const existing = await tx.journalEntry.findUnique({ where: { idempotencyKey: ctx.idempotencyKey } });
        if (existing)
            return existing;
        const entry = await tx.journalEntry.create({ data: { kind: draft.kind, memo: draft.memo, currency: draft.currency, legalEntityId: ctx.legalEntityId, loanId: ctx.loanId, paymentId: ctx.paymentId, disbursementId: ctx.disbursementId, idempotencyKey: ctx.idempotencyKey, valueDate: (0, http_1.toDate)(ctx.valueDate), createdBy: ctx.createdBy } });
        for (const l of draft.lines) {
            const acct = await this.account(tx, ctx.legalEntityId, l.account, draft.currency, ctx.treasuryAccountId);
            await tx.journalLine.create({ data: { entryId: entry.id, accountId: acct.id, debitMinor: BigInt(l.debitMinor), creditMinor: BigInt(l.creditMinor), loanId: ctx.loanId, memo: l.memo } });
        }
        return entry;
    }
    /** Correcting entry. Original entry is untouched; a mirror entry links back via reversesId. */
    async reverse(tx, entryId, reason, key, createdBy) {
        const prior = await tx.journalEntry.findUnique({ where: { id: entryId }, include: { lines: { include: { account: true } } } });
        if (!prior)
            throw (0, http_1.notFound)('Journal entry');
        const dup = await tx.journalEntry.findUnique({ where: { idempotencyKey: key } });
        if (dup)
            return dup;
        if (await tx.journalEntry.findFirst({ where: { reversesId: entryId } }))
            throw new http_1.DomainError('ALREADY_REVERSED', 'This entry has already been reversed', 409);
        const draft = (0, engine_1.reverseJournal)({ kind: prior.kind, currency: prior.currency, memo: prior.memo, lines: prior.lines.map((l) => ({ account: l.account.logicalCode, debitMinor: Number(l.debitMinor), creditMinor: Number(l.creditMinor) })) }, reason);
        const entry = await tx.journalEntry.create({ data: { kind: 'REVERSAL', memo: draft.memo, currency: prior.currency, legalEntityId: prior.legalEntityId, loanId: prior.loanId, paymentId: prior.paymentId, disbursementId: prior.disbursementId, idempotencyKey: key, valueDate: new Date(), reversesId: prior.id, createdBy } });
        for (let i = 0; i < prior.lines.length; i++) {
            const p = prior.lines[i];
            await tx.journalLine.create({ data: { entryId: entry.id, accountId: p.accountId, debitMinor: p.creditMinor, creditMinor: p.debitMinor, loanId: p.loanId, memo: `reversal: ${reason}` } });
        }
        return entry;
    }
    async defaultEntity(country) {
        const e = (await this.prisma.legalEntity.findFirst({ where: { country, active: true } })) ?? (await this.prisma.legalEntity.findFirst({ where: { active: true } }));
        if (!e)
            throw new http_1.DomainError('NO_LEGAL_ENTITY', 'No lending legal entity configured', 500);
        return e;
    }
    async trialBalance(legalEntityId, asOf) {
        const rows = await this.prisma.$queryRaw `
      SELECT a."logicalCode" AS code, a."name", a."type"::text AS type, a."currency", COALESCE(SUM(l."debitMinor"),0) AS debit, COALESCE(SUM(l."creditMinor"),0) AS credit
      FROM "LedgerAccount" a LEFT JOIN "JournalLine" l ON l."accountId" = a."id" LEFT JOIN "JournalEntry" e ON e."id" = l."entryId"
      WHERE (${legalEntityId}::uuid IS NULL OR a."legalEntityId" = ${legalEntityId}::uuid) AND (${asOf}::date IS NULL OR e."valueDate" <= ${asOf}::date OR e."id" IS NULL)
      GROUP BY a."logicalCode", a."name", a."type", a."currency" ORDER BY a."currency", a."logicalCode"`;
        const out = rows.map((r) => ({ ...r, debit: r.debit.toString(), credit: r.credit.toString(), balance: (r.debit - r.credit).toString() }));
        const byCur = {};
        for (const r of rows) {
            const t = (byCur[r.currency] ??= { debit: 0n, credit: 0n });
            t.debit += r.debit;
            t.credit += r.credit;
        }
        return { rows: out, totals: Object.fromEntries(Object.entries(byCur).map(([c, t]) => [c, { debit: t.debit.toString(), credit: t.credit.toString(), balanced: t.debit === t.credit }])) };
    }
    /** Subledger ↔ ledger tie-out for one loan: receivable balances in the GL must equal what the servicing tables say. */
    async reconcileLoan(loanId) {
        const lines = await this.prisma.journalLine.findMany({ where: { loanId }, include: { account: true } });
        const bal = (code) => lines.filter((l) => l.account.logicalCode === code).reduce((a, l) => a + l.debitMinor - l.creditMinor, 0n);
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
        const principalGl = bal('LOAN_PRINCIPAL_RECEIVABLE');
        return { loanId, glPrincipal: principalGl.toString(), subledgerPrincipal: loan.outstandingPrincipalMinor.toString(), principalTies: principalGl === loan.outstandingPrincipalMinor, glInterestReceivable: bal('INTEREST_RECEIVABLE').toString(), glFeesReceivable: bal('FEES_RECEIVABLE').toString(), glPenaltyReceivable: bal('PENALTY_RECEIVABLE').toString(), glSuspense: (-bal('SUSPENSE_UNAPPLIED')).toString() };
    }
    async entries(q) {
        const rows = await this.prisma.journalEntry.findMany({ where: q.loanId ? { loanId: q.loanId } : {}, orderBy: { seq: 'desc' }, take: q.take, skip: q.skip, include: { lines: { include: { account: { select: { logicalCode: true, name: true } } } } } });
        return rows.map((e) => ({ ...e, seq: e.seq.toString(), lines: e.lines.map((l) => ({ ...l, debitMinor: l.debitMinor.toString(), creditMinor: l.creditMinor.toString() })) }));
    }
};
exports.LedgerService = LedgerService;
exports.LedgerService = LedgerService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], LedgerService);
//# sourceMappingURL=ledger.service.js.map