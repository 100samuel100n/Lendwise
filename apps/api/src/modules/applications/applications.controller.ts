import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { BankLinkSchema, LoanSelectionSchema, SubmissionSchema } from '@lending/shared';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { z$, pageParams, num } from '../../common/http';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ApplicationsService } from './applications.service';
import { OriginationService } from '../loan-origination/origination.service';
import { AgreementsService } from '../agreements/agreements.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class ApplicationsController {
  constructor(private readonly svc: ApplicationsService, private readonly orig: OriginationService, private readonly agreements: AgreementsService, private readonly prisma: PrismaService) {}

  // ---------------- customer wizard ----------------
  @Audience('CUSTOMER') @Get('me/applications') list(@Auth() a: AuthContext) { return this.svc.list(a); }
  @Audience('CUSTOMER') @Post('me/applications') create(@Body(z$(LoanSelectionSchema)) b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.create(a, m, b); }
  @Audience('CUSTOMER') @Get('me/applications/:id') get(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.view(a, id); }
  @Audience('CUSTOMER') @Put('me/applications/:id/steps/:step') step(@Param('id') id: string, @Param('step') step: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.saveStep(a, m, id, step.toUpperCase(), b); }
  @Audience('CUSTOMER') @Post('me/applications/:id/identity-waiver') waiverRequest(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.requestIdentityWaiver(a, m, id, b?.reason ?? ''); }
  @Audience('CUSTOMER') @Post('me/applications/:id/documents/complete') docsDone(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.completeDocuments(a, id); }
  @Audience('CUSTOMER') @Post('me/applications/:id/disclosures/:type') disclose(@Param('id') id: string, @Param('type') type: string, @Auth() a: AuthContext) { return this.svc.presentDisclosure(a, id, type.toUpperCase() as any); }
  @Audience('CUSTOMER') @Post('me/applications/:id/submit') submit(@Param('id') id: string, @Body(z$(SubmissionSchema.partial())) b: { agreementSignatureId?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.submit(a, m, id, b.agreementSignatureId); }
  @Audience('CUSTOMER') @Post('me/applications/:id/withdraw') withdraw(@Param('id') id: string, @Body() b: { reason?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.withdraw(a, m, id, b?.reason); }
  @Audience('CUSTOMER') @Post('me/applications/:id/information-requests/:rid/respond') respond(@Param('id') id: string, @Param('rid') rid: string, @Auth() a: AuthContext) { return this.svc.respondToInformationRequest(a, id, rid); }

  @Audience('CUSTOMER') @Get('me/bank-link-requests') bankLinkRequests(@Auth() a: AuthContext) { return this.svc.bankLinkRequests(a); }
  @Audience('CUSTOMER') @Post('me/applications/:id/information-requests/:rid/bank-link') bankLink(@Param('id') id: string, @Param('rid') rid: string, @Body(z$(BankLinkSchema)) b: Record<string, unknown>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.completeBankLink(a, m, id, rid, b); }

  // ---------------- offer ----------------
  @Audience('CUSTOMER') @Get('me/applications/:id/offer')
  async offer(@Param('id') id: string, @Auth() a: AuthContext) {
    const docs = await this.prisma.generatedDocument.findMany({ where: { applicationId: id, customerId: a.customerId, type: { in: ['LOAN_OFFER_LETTER', 'APR_DISCLOSURE', 'REPAYMENT_SCHEDULE', 'LOAN_AGREEMENT'] }, status: { not: 'SUPERSEDED' } }, select: { id: true, type: true, status: true, acknowledgedAt: true, signatures: { select: { id: true, signedAt: true } } } });
    const app = await this.prisma.application.findFirst({ where: { id, customerId: a.customerId }, select: { status: true, expiresAt: true } });
    return { status: app?.status, expiresAt: app?.expiresAt, documents: docs };
  }
  @Audience('CUSTOMER') @Post('me/applications/:id/offer/accept') @StepUp()
  accept(@Param('id') id: string, @Body() b: { signatureId: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.orig.acceptOffer(a, m, id, b.signatureId); }
  @Audience('CUSTOMER') @Post('me/applications/:id/offer/decline') decline(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.orig.declineOffer(a, m, id).then(() => ({ ok: true })); }

  // ---------------- staff ----------------
  @Audience('STAFF') @Permissions('application:read') @Get('admin/applications')
  async adminList(@Auth() a: AuthContext, @Query() q: any) {
    const p = pageParams(q);
    const scope = a.staff?.countries.includes('*') ? {} : { country: { in: a.staff?.countries ?? [] } };
    const where: any = { ...scope, ...(q.status ? { status: q.status } : {}), ...(q.country ? { country: q.country } : {}), ...(q.q ? { reference: { contains: String(q.q), mode: 'insensitive' } } : {}) };
    const [rows, total] = await Promise.all([this.prisma.application.findMany({ where, orderBy: { createdAt: 'desc' }, take: p.take, skip: p.skip, include: { product: { select: { name: true, category: true } }, customer: { select: { legalFirstName: true, legalLastName: true } } } }), this.prisma.application.count({ where })]);
    const ips = [...new Set(rows.map((r) => r.ip).filter(Boolean))] as string[];
    const seen = ips.length ? await this.prisma.loginEvent.findMany({ where: { ip: { in: ips }, geo: { not: null as any } }, select: { ip: true, geo: true, geoCountry: true }, orderBy: { createdAt: 'desc' }, take: 400 }) : [];
    const where2 = new Map<string, string>(); for (const e of seen) if (e.ip && !where2.has(e.ip)) { const g: any = e.geo; where2.set(e.ip, [g?.city, g?.region, g?.country].filter(Boolean).join(', ') || e.geoCountry || ''); }
    return { total, rows: rows.map((r) => ({ ip: r.ip, location: r.ip ? where2.get(r.ip) || null : null, channel: r.channel, createdAt: r.createdAt, id: r.id, reference: r.reference, status: r.status, country: r.country, product: r.product.name, category: r.product.category, amountMinor: num(r.amountMinor), currency: r.currency, applicant: `${r.customer.legalFirstName ?? ''} ${r.customer.legalLastName ?? ''}`.trim(), assignedToId: r.assignedToId, submittedAt: r.submittedAt, flags: a.permissions.has('aml:read') ? r.riskFlags : r.riskFlags.filter((f) => !f.startsWith('SCREENING') && f !== 'PEP_DECLARED') })) };
  }
  /** Let a customer proceed with a single identity document (the facial check stays mandatory). */
  @Audience('STAFF') @Permissions('verification:decide') @Post('admin/applications/:id/identity-waiver')
  waiverDecide(@Param('id') id: string, @Body() b: { grant: boolean; note?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.decideIdentityWaiver(a, m, id, !!b?.grant, b?.note); }
  @Audience('STAFF') @Permissions('application:conditional_offer') @Post('admin/applications/:id/conditions/:code/satisfy')
  satisfy(@Param('id') id: string, @Param('code') code: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.orig.satisfyCondition(a, m, id, code); }
}