import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query, Req } from '@nestjs/common';
import { PaymentIntentSchema } from '@lending/shared';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import type { Request } from 'express';
import { Audience, Auth, Meta, Permissions, Public, StepUp } from '../../common/decorators';
import { DomainError, pageParams, z$ } from '../../common/http';
import { PaymentsService } from './payments.service';
import { OriginationService } from '../loan-origination/origination.service';
import { LoansService } from '../loan-servicing/loans.service';
import { safeEqual } from '../../infrastructure/encryption/envelope';
import { CONFIG, AppConfig } from '../../config/config';
import { Inject } from '@nestjs/common';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class PaymentsController {
  constructor(private readonly svc: PaymentsService, private readonly orig: OriginationService, private readonly loans: LoansService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  // ---------------- customer ----------------
  @Audience('CUSTOMER') @Post('me/payments') @StepUp(1800)
  pay(@Body(z$(PaymentIntentSchema)) b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.initiate({ userId: a.user.id, customerId: a.customerId, type: 'CUSTOMER' }, m, b); }
  @Audience('CUSTOMER') @Get('me/loans/:id/settlement-quote') async quote(@Param('id') id: string, @Auth() a: AuthContext) { await this.loans.myLoan(a.customerId!, id); return this.svc.settlementQuote(id); }
  @Audience('CUSTOMER') @Get('me/loans') myLoans(@Auth() a: AuthContext) { return this.loans.myLoans(a.customerId!); }
  @Audience('CUSTOMER') @Get('me/loans/:id') myLoan(@Param('id') id: string, @Auth() a: AuthContext) { return this.loans.myLoan(a.customerId!, id); }
  @Audience('CUSTOMER') @Get('me/loans/:id/statement') statement(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string, @Auth() a: AuthContext) { return this.loans.statement(a.customerId!, id, from, to); }
  @Audience('CUSTOMER') @Post('me/loans/:id/autopay') @StepUp() autopay(@Param('id') id: string, @Body() b: { enabled: boolean; bankAccountId?: string }, @Auth() a: AuthContext) { return this.loans.setAutopay(a.customerId!, id, !!b.enabled, b.bankAccountId).then(() => ({ ok: true })); }

  // ---------------- staff ----------------
  @Audience('STAFF') @Permissions('loan:read') @Get('admin/loans') list(@Auth() a: AuthContext, @Query() q: any) { const p = pageParams(q); return this.loans.staffList(a, { status: q.status, country: q.country, q: q.q, take: p.take, skip: p.skip }); }
  @Audience('STAFF') @Permissions('loan:read') @Get('admin/loans/:id') detail(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.loans.staffDetail(a, m, id); }
  @Audience('STAFF') @Permissions('loan:restructure') @Post('admin/loans/:id/restructure') @StepUp() restructure(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.loans.restructure(a, m, id, b); }
  @Audience('STAFF') @Permissions('loan:adjust_balance') @Post('admin/loans/:id/waive') @StepUp() waive(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.loans.waive(a, m, id, b); }
  @Audience('STAFF') @Permissions('collections:legal_refer') @Post('admin/loans/:id/charge-off') @StepUp() chargeOff(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.loans.chargeOff(a, m, id, b.reason).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('payment:post') @Post('admin/loans/:id/recoveries') @StepUp() recovery(@Param('id') id: string, @Body() b: { amountMinor: number; source: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.loans.recordRecovery(a, m, id, b.amountMinor, b.source).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('payment:read') @Get('admin/payments') payments(@Query() q: any) { const p = pageParams(q); return this.svc.list({ loanId: q.loanId, customerId: q.customerId, status: q.status, take: p.take, skip: p.skip }); }
  @Audience('STAFF') @Permissions('payment:post') @Post('admin/payments') @StepUp()
  manual(@Body() b: { loanId: string; amountMinor: number; reference: string; receivedOn?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    return this.svc.initiate({ userId: a.user.id, type: 'STAFF' }, m, { loanId: b.loanId, amountMinor: b.amountMinor, intent: 'REGULAR', idempotencyKey: `manual:${b.reference}`, method: 'MANUAL_REFERENCE' }).then((p) => this.svc.confirm(p.id, a.user.id, b.receivedOn));
  }
  @Audience('STAFF') @Permissions('payment:reverse') @Post('admin/payments/:id/reverse') @StepUp() reverse(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.reverse(a, m, id, b.reason).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('payment:refund') @Post('admin/loans/:id/refund') @StepUp() refund(@Param('id') id: string, @Body() b: { amountMinor: number; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.refund(a, m, id, b.amountMinor, b.reason).then(() => ({ ok: true })); }

  // ---------------- payment-provider webhook (HMAC-SHA256 over the raw body; replay-safe because processing is idempotent) ----------------
  @Public() @HttpCode(200) @Post('webhooks/payments')
  async webhook(@Req() req: Request & { rawBody?: Buffer }, @Headers('x-signature') sig: string, @Body() b: { event: string; paymentId?: string; disbursementId?: string; code?: string }) {
    if (!this.cfg.WEBHOOK_SECRET) throw new DomainError('WEBHOOKS_DISABLED', 'Webhooks are not configured', 404, {});
    const expect = createHmac('sha256', this.cfg.WEBHOOK_SECRET).update(req.rawBody ?? Buffer.from(JSON.stringify(b))).digest('hex');
    if (!sig || !safeEqual(sig, expect)) throw new DomainError('BAD_SIGNATURE', 'Invalid signature', 401);
    if (b.event === 'payment.succeeded' && b.paymentId) await this.svc.confirm(b.paymentId, null);
    else if (b.event === 'payment.failed' && b.paymentId) await this.svc.markFailed(b.paymentId, b.code ?? 'FAILED');
    else if (b.event === 'disbursement.settled' && b.disbursementId) await this.orig.settle(null, b.disbursementId);
    return { received: true };
  }
}
