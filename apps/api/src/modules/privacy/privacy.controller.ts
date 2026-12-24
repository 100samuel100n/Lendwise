import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ConsentSchema, DsrSchema } from '@lending/shared';
import { Audience, Auth, Meta, Permissions, Public, StepUp } from '../../common/decorators';
import { z$ } from '../../common/http';
import { PrivacyService } from './privacy.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class PrivacyController {
  constructor(private readonly svc: PrivacyService, private readonly prisma: PrismaService) {}
  @Public() @Get('public/privacy-notice') notice(@Query('country') c: string, @Query('lang') l = 'en') { return this.svc.latestNotice((c ?? '').toUpperCase(), l); }
  @Audience('CUSTOMER') @Get('me/consents') consents(@Auth() a: AuthContext) { return this.svc.myConsents(a.customerId!); }
  @Audience('CUSTOMER') @Post('me/consents') set(@Body(z$(ConsentSchema)) b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.setConsent(a.customerId!, m, b); }
  @Audience('CUSTOMER') @Get('me/privacy/requests') mine(@Auth() a: AuthContext) { return this.svc.myDsrs(a.customerId!); }
  @Audience('CUSTOMER') @Post('me/privacy/requests') @StepUp() submit(@Body(z$(DsrSchema)) b: any, @Auth() a: AuthContext) { return this.svc.submitDsr(a.customerId!, b); }

  @Audience('STAFF') @Permissions('privacy:read') @Get('admin/privacy/requests') queue(@Query('overdue') o?: string) { return this.svc.dsrQueue(o === 'true'); }
  @Audience('STAFF') @Permissions('privacy:manage_dsr') @Post('admin/privacy/requests/:id/handle') @StepUp() handle(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.handleDsr(a, m, id, b).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('privacy:read') @Get('admin/privacy/holds') holds() { return this.svc.holds(); }
  @Audience('STAFF') @Permissions('privacy:legal_hold') @Post('admin/privacy/holds') @StepUp() hold(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.placeHold(a, m, b); }
  @Audience('STAFF') @Permissions('privacy:legal_hold') @Post('admin/privacy/holds/:id/release') @StepUp() release(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.releaseHold(a, m, id); }
  @Audience('STAFF') @Permissions('privacy:read') @Get('admin/privacy/breaches') breaches() { return this.svc.breaches(); }
  @Audience('STAFF') @Permissions('privacy:breach_manage') @Post('admin/privacy/breaches') report(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.reportBreach(a, m, b); }
  @Audience('STAFF') @Permissions('privacy:breach_manage') @Put('admin/privacy/breaches/:id') upd(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext) { return this.svc.updateBreach(a, id, b); }
  @Audience('STAFF') @Permissions('privacy:read') @Get('admin/privacy/transfers') transfers() { return this.svc.transfers(); }
  @Audience('STAFF') @Permissions('privacy:manage_dsr') @Post('admin/privacy/transfers') addT(@Body() b: any, @Auth() a: AuthContext) { return this.svc.addTransfer(a, b); }
  @Audience('STAFF') @Permissions('privacy:read') @Get('admin/privacy/retention') retention() { return this.svc.retentionPolicies(); }
  @Audience('STAFF') @Permissions('privacy:manage_dsr') @Put('admin/privacy/retention') setRet(@Body() b: any, @Auth() a: AuthContext) { return this.svc.upsertRetention(a, b); }
  @Audience('STAFF') @Permissions('privacy:manage_dsr') @Post('admin/privacy/notices') async notice2(@Body() b: { country: string; language: string; title: string; content: string }, @Auth() a: AuthContext) {
    const last = await this.prisma.privacyNotice.findFirst({ where: { country: b.country, language: b.language }, orderBy: { version: 'desc' } });
    return this.prisma.privacyNotice.create({ data: { ...b, version: (last?.version ?? 0) + 1 } });
  }
  @Audience('STAFF') @Permissions('template:approve') @Post('admin/privacy/notices/:id/approve') @StepUp() async approveNotice(@Param('id') id: string, @Auth() a: AuthContext) { return this.prisma.privacyNotice.update({ where: { id }, data: { status: 'APPROVED', approvedBy: a.user.id, effectiveFrom: new Date() } }); }
}
