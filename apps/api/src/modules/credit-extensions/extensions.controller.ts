import { Body, Controller, Delete, Get, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { z$ } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';
import { CollateralService } from './collateral.service';
import { GuarantorsService } from './guarantors.service';
import { BusinessKybService } from './business-kyb.service';
import { FacilitiesService } from './facilities.service';
import { RatesService } from './rates.service';
import { StatementsService } from './statements.service';
import { NotificationTemplatesService } from './notification-templates.service';
import { PaymentsService } from '../repayment/payments.service';
import { LoansService } from '../loan-servicing/loans.service';
import { DomainError } from '../../common/http';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const minor = z.number().int().positive();
const Declare = z.object({ type: z.string(), description: z.string().min(3).max(300), details: z.record(z.unknown()).optional(), insuranceExpiry: date.optional() });
const Register = Declare.extend({ country: z.string().length(2), ownerCustomerId: z.string().uuid().optional(), ownerBusinessId: z.string().uuid().optional(), registryRef: z.string().max(100).optional() });
const Valuation = z.object({ valueMinor: minor, currency: z.string().length(3), method: z.string(), valuer: z.string().min(2).max(120), valuationDate: date, nextDue: date.optional(), documentId: z.string().uuid().optional() });
const Lien = z.object({ loanId: z.string().uuid().optional(), applicationId: z.string().uuid().optional(), rank: z.number().int().min(1).max(5).optional(), maxAdvanceMinor: z.number().int().nonnegative().optional(), registryRef: z.string().max(100).optional(), registeredAt: date.optional() });
const Reason = z.object({ reason: z.string().min(3).max(500) });
const Invite = z.object({ fullName: z.string().min(2).max(120), email: z.string().email(), relationship: z.string().max(60).optional(), guaranteeLimitMinor: minor.optional() });
const Token = z.object({ token: z.string().min(10).max(200) });
const Draw = z.object({ amountMinor: minor, termPeriods: z.number().int().min(1).max(600), purpose: z.string().max(200).optional() });
const NewFacility = z.object({ customerId: z.string().uuid(), businessId: z.string().uuid().optional(), productId: z.string().uuid(), currency: z.string().length(3), limitMinor: minor, expiryDate: date.optional(), revolving: z.boolean().optional() });
const Rate = z.object({ name: z.string().min(2).max(30), effectiveDate: date, ratePct: z.number(), source: z.string().max(100).optional() });
const Tpl = z.object({ event: z.string(), channel: z.enum(['EMAIL', 'SMS', 'IN_APP']), country: z.string().length(2).nullable().optional(), language: z.string().min(2).max(8).default('en'), subject: z.string().max(200).optional(), body: z.string().min(3).max(4000) });

const pdf = (res: Response, f: { filename: string; buffer: Buffer }) => {
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${f.filename}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
  res.send(f.buffer);
};

@Controller()
export class ExtensionsController {
  constructor(
    private readonly collateral: CollateralService, private readonly guarantors: GuarantorsService, private readonly kyb: BusinessKybService, private readonly facilities: FacilitiesService,
    private readonly rates: RatesService, private readonly statements: StatementsService, private readonly templates: NotificationTemplatesService,
    private readonly payments: PaymentsService, private readonly loans: LoansService,
  ) {}

  /** Refinancing quote: what settling this loan would cost today and what is left of a new loan after it. Start the refinance by creating an application with `refinancesLoanId`. */
  @Audience('CUSTOMER') @Get('me/loans/:id/refinance-quote') async refiQuote(@Param('id') id: string, @Query('newAmountMinor') n: string, @Auth() a: AuthContext) {
    await this.loans.myLoan(a.customerId!, id); // ownership check
    const q = await this.payments.settlementQuote(id);
    const newAmount = Number(n);
    if (!Number.isInteger(newAmount) || newAmount <= 0) throw new DomainError('INVALID_AMOUNT', 'Enter the new loan amount', 422);
    return { settlementMinor: q.totalMinor, newAmountMinor: newAmount, netProceedsMinor: newAmount - q.totalMinor, sufficient: newAmount >= q.totalMinor, asOf: q.asOf ?? null };
  }

  // ================================================================ customer: collateral
  @Audience('CUSTOMER') @Get('me/collateral') myCollateral(@Auth() a: AuthContext) { return this.collateral.mine(a.customerId!); }
  @Audience('CUSTOMER') @Delete('me/collateral/:id') removeMyAsset(@Param('id') id: string, @Auth() a: AuthContext) { return this.collateral.removeMine(a.customerId!, id); }
  @Audience('CUSTOMER') @Post('me/collateral') declare(@Body(z$(Declare)) b: z.infer<typeof Declare>, @Auth() a: AuthContext) { return this.collateral.declare(a.customerId!, a.user.country ?? 'XX', b); }

  // ================================================================ customer: guarantors
  @Audience('CUSTOMER') @Get('me/applications/:id/guarantors') gList(@Param('id') id: string, @Auth() a: AuthContext) { return this.guarantors.list(a.customerId!, id); }
  @Audience('CUSTOMER') @Post('me/applications/:id/guarantors') gInvite(@Param('id') id: string, @Body(z$(Invite)) b: z.infer<typeof Invite>, @Auth() a: AuthContext) { return this.guarantors.invite(a.customerId!, id, b); }
  @Audience('CUSTOMER') @Delete('me/guarantors/:id') gRemove(@Param('id') id: string, @Auth() a: AuthContext) { return this.guarantors.remove(a.customerId!, id); }
  @Audience('CUSTOMER') @Get('me/guarantees') myGuarantees(@Auth() a: AuthContext) { return this.guarantors.myGuarantees(a.customerId!); }
  @Audience('CUSTOMER') @Get('me/guarantee-invite') invite(@Query('token') token: string, @Auth() a: AuthContext) { return this.guarantors.inviteSummary(a, token ?? ''); }
  @Audience('CUSTOMER') @Post('me/guarantee-invite/accept') @StepUp() accept(@Body(z$(Token)) b: { token: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.guarantors.accept(a, m, b.token); }
  @Audience('CUSTOMER') @Post('me/guarantee-invite/decline') decline(@Body(z$(Token)) b: { token: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.guarantors.decline(a, m, b.token); }

  // ================================================================ customer: facilities
  @Audience('CUSTOMER') @Get('me/facilities') myFacilities(@Auth() a: AuthContext) { return this.facilities.mine(a.customerId!); }
  @Audience('CUSTOMER') @Get('me/facilities/:id/drawdowns') myDraws(@Param('id') id: string, @Auth() a: AuthContext) { return this.facilities.myDrawdowns(a.customerId!, id); }
  @Audience('CUSTOMER') @Post('me/facilities/:id/drawdowns') @StepUp() draw(@Param('id') id: string, @Body(z$(Draw)) b: z.infer<typeof Draw>, @Auth() a: AuthContext) { return this.facilities.requestDrawdown(a.customerId!, id, b); }
  @Audience('CUSTOMER') @Delete('me/drawdowns/:id') cancelDraw(@Param('id') id: string, @Auth() a: AuthContext) { return this.facilities.cancelDrawdown(a.customerId!, id); }

  // ================================================================ customer: documents (PDF)
  @Audience('CUSTOMER') @Get('me/loans/:id/statement.pdf') async stmt(@Param('id') id: string, @Query('from') from: string, @Query('to') to: string, @Auth() a: AuthContext, @Res() res: Response) { pdf(res, await this.statements.statementPdf(a.customerId!, id, from || undefined, to || undefined)); }
  @Audience('CUSTOMER') @Get('me/payments/:id/receipt.pdf') async receipt(@Param('id') id: string, @Auth() a: AuthContext, @Res() res: Response) { pdf(res, await this.statements.receiptPdf(a.customerId!, id)); }
  @Audience('CUSTOMER') @Get('me/loans/:id/closure-certificate.pdf') async closure(@Param('id') id: string, @Auth() a: AuthContext, @Res() res: Response) { pdf(res, await this.statements.closureCertificatePdf(a.customerId!, id)); }

  // ================================================================ staff: collateral
  @Audience('STAFF') @Permissions('collateral:read') @Get('admin/collateral') cList(@Auth() a: AuthContext, @Query() q: any) { return this.collateral.list(a, q); }
  @Audience('STAFF') @Permissions('collateral:write') @Post('admin/collateral') cReg(@Body(z$(Register)) b: z.infer<typeof Register>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.collateral.register(a, m, b); }
  @Audience('STAFF') @Permissions('collateral:write') @Post('admin/collateral/:id/valuations') cVal(@Param('id') id: string, @Body(z$(Valuation)) b: z.infer<typeof Valuation>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.collateral.addValuation(a, m, id, b); }
  @Audience('STAFF') @Permissions('collateral:write') @Post('admin/collateral/:id/status') @StepUp() cStatus(@Param('id') id: string, @Body(z$(Reason.extend({ status: z.enum(['ACTIVE', 'RELEASED', 'SEIZED']) }))) b: { status: 'ACTIVE' | 'RELEASED' | 'SEIZED'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.collateral.setStatus(a, m, id, b.status, b.reason); }
  @Audience('STAFF') @Permissions('collateral:write') @Post('admin/collateral/:id/liens') @StepUp() cLien(@Param('id') id: string, @Body(z$(Lien)) b: z.infer<typeof Lien>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.collateral.attachLien(a, m, id, b); }
  @Audience('STAFF') @Permissions('collateral:write') @Post('admin/collateral/liens/:id/release') @StepUp() cRelease(@Param('id') id: string, @Body(z$(Reason)) b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.collateral.releaseLien(a, m, id, b.reason); }

  // ================================================================ staff: guarantors
  @Audience('STAFF') @Permissions('application:read') @Get('admin/applications/:id/guarantors') sgList(@Param('id') id: string, @Auth() a: AuthContext) { return this.guarantors.forApplication(a, id); }
  @Audience('STAFF') @Permissions('verification:decide') @Post('admin/guarantors/:id/verify') @StepUp() sgVerify(@Param('id') id: string, @Body(z$(Reason)) b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.guarantors.verify(a, m, id, b.reason); }
  @Audience('STAFF') @Permissions('loan:modify_terms') @Post('admin/guarantors/:id/release') @StepUp() sgRelease(@Param('id') id: string, @Body(z$(Reason)) b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.guarantors.release(a, m, id, b.reason); }

  // ================================================================ staff: business KYB / UBO
  @Audience('STAFF') @Permissions('business:read') @Get('admin/businesses') bList(@Auth() a: AuthContext, @Query() q: any) { return this.kyb.list(a, q); }
  @Audience('STAFF') @Permissions('business:read') @Get('admin/businesses/:id') bDetail(@Param('id') id: string, @Auth() a: AuthContext) { return this.kyb.detail(a, id); }
  @Audience('STAFF') @Permissions('business:verify') @Post('admin/businesses/:id/kyb/start') bStart(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.kyb.start(a, m, id); }
  @Audience('STAFF') @Permissions('business:verify') @Post('admin/businesses/:id/kyb/decision') @StepUp() bDecide(@Param('id') id: string, @Body(z$(Reason.extend({ decision: z.enum(['VERIFIED', 'REJECTED', 'REQUIRES_MANUAL_REVIEW']) }))) b: { decision: 'VERIFIED' | 'REJECTED' | 'REQUIRES_MANUAL_REVIEW'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.kyb.decide(a, m, id, b); }
  @Audience('STAFF') @Permissions('business:verify') @Post('admin/business-members/:id/decision') @StepUp() bMember(@Param('id') id: string, @Body(z$(Reason.extend({ decision: z.enum(['VERIFIED', 'REJECTED']) }))) b: { decision: 'VERIFIED' | 'REJECTED'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.kyb.decideMember(a, m, id, b); }

  // ================================================================ staff: facilities
  @Audience('STAFF') @Permissions('facility:read') @Get('admin/facilities') fList(@Auth() a: AuthContext, @Query() q: any) { return this.facilities.list(a, q); }
  @Audience('STAFF') @Permissions('facility:read') @Get('admin/facilities/:id') fDetail(@Param('id') id: string, @Auth() a: AuthContext) { return this.facilities.detail(a, id); }
  @Audience('STAFF') @Permissions('facility:manage') @Post('admin/facilities') @StepUp() fCreate(@Body(z$(NewFacility)) b: z.infer<typeof NewFacility>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.facilities.create(a, m, b); }
  @Audience('STAFF') @Permissions('facility:manage') @Post('admin/facilities/:id/status') @StepUp() fStatus(@Param('id') id: string, @Body(z$(Reason.extend({ status: z.enum(['ACTIVE', 'FROZEN', 'CLOSED']) }))) b: { status: 'ACTIVE' | 'FROZEN' | 'CLOSED'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.facilities.setStatus(a, m, id, b.status, b.reason); }
  @Audience('STAFF') @Permissions('facility:manage') @Post('admin/facility-drawdowns/:id/decision') @StepUp() fDecide(@Param('id') id: string, @Body(z$(z.object({ approve: z.boolean(), note: z.string().max(500).optional() }))) b: { approve: boolean; note?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.facilities.decideDrawdown(a, m, id, b); }
  @Audience('STAFF') @Permissions('facility:manage') @Post('admin/facility-drawdowns/:id/fund') @StepUp() fFund(@Param('id') id: string, @Body(z$(z.object({ loanId: z.string().uuid() }))) b: { loanId: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.facilities.fundDrawdown(a, m, id, b.loanId); }

  // ================================================================ staff: reference rates & resets
  @Audience('STAFF') @Permissions('rates:manage') @Get('admin/reference-rates') rList(@Auth() a: AuthContext, @Query('name') name?: string) { return this.rates.list(a, name); }
  @Audience('STAFF') @Permissions('rates:manage') @Post('admin/reference-rates') @StepUp() rRecord(@Body(z$(Rate)) b: z.infer<typeof Rate>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.rates.record(a, m, b); }
  @Audience('STAFF') @Permissions('loan:read') @Get('admin/rate-resets/pending') rPending(@Auth() a: AuthContext) { return this.rates.pending(a); }
  @Audience('STAFF') @Permissions('loan:modify_terms') @Post('admin/rate-resets/:id/apply') @StepUp() rApply(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.rates.apply(a, m, id); }

  // ================================================================ staff: notification templates
  @Audience('STAFF') @Permissions('template:read') @Get('admin/notification-templates/events') nEvents(@Auth() a: AuthContext) { return this.templates.catalogue(a); }
  @Audience('STAFF') @Permissions('template:read') @Get('admin/notification-templates') nList(@Auth() a: AuthContext, @Query() q: any) { return this.templates.list(a, q); }
  @Audience('STAFF') @Permissions('template:read') @Post('admin/notification-templates/preview') nPreview(@Body() b: { event: string; subject?: string; body: string }, @Auth() a: AuthContext) { return this.templates.preview(a, b); }
  @Audience('STAFF') @Permissions('template:write') @Post('admin/notification-templates') nCreate(@Body(z$(Tpl)) b: z.infer<typeof Tpl>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.create(a, m, b); }
  @Audience('STAFF') @Permissions('template:write') @Put('admin/notification-templates/:id') nUpdate(@Param('id') id: string, @Body() b: { subject?: string | null; body?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.update(a, m, id, b ?? {}); }
  @Audience('STAFF') @Permissions('template:write') @Delete('admin/notification-templates/:id') @StepUp() nRemove(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.remove(a, m, id); }
  @Audience('STAFF') @Permissions('template:write') @Post('admin/notification-templates/:id/submit') nSubmit(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.submit(a, m, id); }
  @Audience('STAFF') @Permissions('template:approve') @Post('admin/notification-templates/:id/approve') @StepUp() nApprove(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.approve(a, m, id); }
  @Audience('STAFF') @Permissions('template:approve') @Post('admin/notification-templates/:id/retire') @StepUp() nRetire(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.templates.retire(a, m, id); }
}