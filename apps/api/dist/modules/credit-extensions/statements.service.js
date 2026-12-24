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
exports.StatementsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const loans_service_1 = require("../loan-servicing/loans.service");
const pdf_1 = require("../agreements/pdf");
const config_1 = require("../../config/config");
const http_1 = require("../../common/http");
const EXP = { JPY: 0, KRW: 0, ISK: 0, CLP: 0, VND: 0, BHD: 3, KWD: 3, OMR: 3, JOD: 3, TND: 3 };
const money = (minor, cur) => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).format(minor / 10 ** (EXP[cur] ?? 2));
const esc = (s) => s.replace(/\|/g, '/');
/** Customer documents generated on demand from the ledger / payment records: statements, receipts, closure certificates. Never stored. */
let StatementsService = class StatementsService {
    prisma;
    audit;
    loans;
    cfg;
    constructor(prisma, audit, loans, cfg) {
        this.prisma = prisma;
        this.audit = audit;
        this.loans = loans;
        this.cfg = cfg;
    }
    footer() { return `${this.cfg.COMPANY_LEGAL_NAME} · generated ${(0, http_1.today)()}`; }
    async statementPdf(customerId, loanId, from, to) {
        const s = await this.loans.statement(customerId, loanId, from, to);
        const rows = s.lines.map((l) => `| ${l.date} | ${esc(String(l.memo ?? l.kind))} | ${l.debitMinor ? money(l.debitMinor, s.currency) : ''} | ${l.creditMinor ? money(l.creditMinor, s.currency) : ''} |`);
        const md = [`# Loan statement`, `**Loan ${s.loanNumber}**`, `Period: ${from ?? 'start'} to ${to ?? (0, http_1.today)()}`, '', '| Date | Description | Charges / increases | Payments / decreases |', '|---|---|---|---|', ...(rows.length ? rows : ['| | No transactions in this period | | |']), '', '---', 'This statement shows movements on the loan account. Contact us if anything looks wrong. Help is available if you are struggling to pay.'].join('\n');
        await this.audit.recordSafe({ event: 'STATEMENT_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'VIEW' });
        return { filename: `statement-${s.loanNumber}.pdf`, buffer: await (0, pdf_1.markdownToPdf)(md, { title: `Statement ${s.loanNumber}`, footer: this.footer() }) };
    }
    async receiptPdf(customerId, paymentId) {
        const p = await this.prisma.paymentTransaction.findFirst({ where: { id: paymentId, customerId, status: 'SUCCEEDED', direction: 'IN' }, include: { loan: { select: { loanNumber: true } } } });
        if (!p)
            throw (0, http_1.notFound)('Payment');
        const md = ['# Payment receipt', `Receipt for payment **${p.reference}**`, '', '| | |', '|---|---|', `| Loan | ${p.loan.loanNumber} |`, `| Amount | ${money((0, http_1.num)(p.amountMinor), p.currency)} |`, `| Method | ${esc(p.method)} |`, `| Received | ${(p.valueDate ?? p.receivedAt ?? p.createdAt).toISOString().slice(0, 10)} |`, '', '---', 'Thank you for your payment. Keep this receipt for your records.'].join('\n');
        await this.audit.recordSafe({ event: 'RECEIPT_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'payment', resourceId: paymentId, action: 'VIEW' });
        return { filename: `receipt-${p.reference}.pdf`, buffer: await (0, pdf_1.markdownToPdf)(md, { title: `Receipt ${p.reference}`, footer: this.footer() }) };
    }
    /** Only for a loan that is CLOSED with nothing outstanding; states which security (if any) has been released. */
    async closureCertificatePdf(customerId, loanId) {
        const l = await this.prisma.loan.findFirst({ where: { id: loanId, customerId }, include: { lienLinks: { include: { asset: { select: { description: true } } } } } });
        if (!l)
            throw (0, http_1.notFound)('Loan');
        if (l.status !== 'CLOSED' || (0, http_1.num)(l.outstandingPrincipalMinor) !== 0)
            throw new http_1.DomainError('NOT_CLOSED', 'A closure certificate is available once the loan is fully repaid and closed', 422);
        const liens = l.lienLinks.map((x) => `- ${esc(x.asset.description)} — ${x.releasedAt ? 'released ' + x.releasedAt.toISOString().slice(0, 10) : 'release pending'}`);
        const md = ['# Loan closure certificate', `This certifies that loan **${l.loanNumber}** (original amount ${money((0, http_1.num)(l.originalPrincipalMinor), l.currency)}) was fully repaid and closed on ${(l.closedAt ?? new Date()).toISOString().slice(0, 10)}.`, '', 'No further amount is owed under this loan.', ...(liens.length ? ['', '## Security', ...liens] : []), '', '---', `Annual rate at closure: ${(0, http_1.dec)(l.annualRatePct).toFixed(2)}%.`].join('\n');
        await this.audit.recordSafe({ event: 'CLOSURE_CERTIFICATE_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'VIEW' });
        return { filename: `closure-${l.loanNumber}.pdf`, buffer: await (0, pdf_1.markdownToPdf)(md, { title: `Closure ${l.loanNumber}`, footer: this.footer() }) };
    }
};
exports.StatementsService = StatementsService;
exports.StatementsService = StatementsService = __decorate([
    (0, common_1.Injectable)(),
    __param(3, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, loans_service_1.LoansService, Object])
], StatementsService);
//# sourceMappingURL=statements.service.js.map