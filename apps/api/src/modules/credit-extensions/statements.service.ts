import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoansService } from '../loan-servicing/loans.service';
import { markdownToPdf } from '../agreements/pdf';
import { CONFIG, AppConfig } from '../../config/config';
import { DomainError, dec, notFound, num, today } from '../../common/http';

const EXP: Record<string, number> = { JPY: 0, KRW: 0, ISK: 0, CLP: 0, VND: 0, BHD: 3, KWD: 3, OMR: 3, JOD: 3, TND: 3 };
const money = (minor: number, cur: string) => new Intl.NumberFormat('en', { style: 'currency', currency: cur }).format(minor / 10 ** (EXP[cur] ?? 2));
const esc = (s: string) => s.replace(/\|/g, '/');

/** Customer documents generated on demand from the ledger / payment records: statements, receipts, closure certificates. Never stored. */
@Injectable()
export class StatementsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly loans: LoansService, @Inject(CONFIG) private readonly cfg: AppConfig) {}
  private footer() { return `${this.cfg.COMPANY_LEGAL_NAME} · generated ${today()}`; }

  async statementPdf(customerId: string, loanId: string, from?: string, to?: string) {
    const s = await this.loans.statement(customerId, loanId, from, to);
    const rows = s.lines.map((l: any) => `| ${l.date} | ${esc(String(l.memo ?? l.kind))} | ${l.debitMinor ? money(l.debitMinor, s.currency) : ''} | ${l.creditMinor ? money(l.creditMinor, s.currency) : ''} |`);
    const md = [`# Loan statement`, `**Loan ${s.loanNumber}**`, `Period: ${from ?? 'start'} to ${to ?? today()}`, '', '| Date | Description | Charges / increases | Payments / decreases |', '|---|---|---|---|', ...(rows.length ? rows : ['| | No transactions in this period | | |']), '', '---', 'This statement shows movements on the loan account. Contact us if anything looks wrong. Help is available if you are struggling to pay.'].join('\n');
    await this.audit.recordSafe({ event: 'STATEMENT_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'VIEW' });
    return { filename: `statement-${s.loanNumber}.pdf`, buffer: await markdownToPdf(md, { title: `Statement ${s.loanNumber}`, footer: this.footer() }) };
  }

  async receiptPdf(customerId: string, paymentId: string) {
    const p = await this.prisma.paymentTransaction.findFirst({ where: { id: paymentId, customerId, status: 'SUCCEEDED', direction: 'IN' }, include: { loan: { select: { loanNumber: true } } } });
    if (!p) throw notFound('Payment');
    const md = ['# Payment receipt', `Receipt for payment **${p.reference}**`, '', '| | |', '|---|---|', `| Loan | ${p.loan.loanNumber} |`, `| Amount | ${money(num(p.amountMinor), p.currency)} |`, `| Method | ${esc(p.method)} |`, `| Received | ${(p.valueDate ?? p.receivedAt ?? p.createdAt).toISOString().slice(0, 10)} |`, '', '---', 'Thank you for your payment. Keep this receipt for your records.'].join('\n');
    await this.audit.recordSafe({ event: 'RECEIPT_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'payment', resourceId: paymentId, action: 'VIEW' });
    return { filename: `receipt-${p.reference}.pdf`, buffer: await markdownToPdf(md, { title: `Receipt ${p.reference}`, footer: this.footer() }) };
  }

  /** Only for a loan that is CLOSED with nothing outstanding; states which security (if any) has been released. */
  async closureCertificatePdf(customerId: string, loanId: string) {
    const l = await this.prisma.loan.findFirst({ where: { id: loanId, customerId }, include: { lienLinks: { include: { asset: { select: { description: true } } } } } });
    if (!l) throw notFound('Loan');
    if (l.status !== 'CLOSED' || num(l.outstandingPrincipalMinor) !== 0) throw new DomainError('NOT_CLOSED', 'A closure certificate is available once the loan is fully repaid and closed', 422);
    const liens = l.lienLinks.map((x) => `- ${esc(x.asset.description)} — ${x.releasedAt ? 'released ' + x.releasedAt.toISOString().slice(0, 10) : 'release pending'}`);
    const md = ['# Loan closure certificate', `This certifies that loan **${l.loanNumber}** (original amount ${money(num(l.originalPrincipalMinor), l.currency)}) was fully repaid and closed on ${(l.closedAt ?? new Date()).toISOString().slice(0, 10)}.`, '', 'No further amount is owed under this loan.', ...(liens.length ? ['', '## Security', ...liens] : []), '', '---', `Annual rate at closure: ${dec(l.annualRatePct).toFixed(2)}%.`].join('\n');
    await this.audit.recordSafe({ event: 'CLOSURE_CERTIFICATE_GENERATED', actorType: 'CUSTOMER', customerId, resource: 'loan', resourceId: loanId, action: 'VIEW' });
    return { filename: `closure-${l.loanNumber}.pdf`, buffer: await markdownToPdf(md, { title: `Closure ${l.loanNumber}`, footer: this.footer() }) };
  }
}
