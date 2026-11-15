import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ComplaintSchema, HardshipSchema } from '@lending/shared';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { pageParams, z$ } from '../../common/http';
import { CollectionsService } from './collections.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class CollectionsController {
  constructor(private readonly svc: CollectionsService) {}
  // customer
  @Audience('CUSTOMER') @Post('me/hardship') submit(@Body(z$(HardshipSchema)) b: any, @Auth() a: AuthContext) { return this.svc.submitHardship(a.customerId!, b); }
  @Audience('CUSTOMER') @Get('me/hardship') mine(@Auth() a: AuthContext) { return this.svc.myHardship(a.customerId!); }
  @Audience('CUSTOMER') @Post('me/hardship/:id/respond') respond(@Param('id') id: string, @Body() b: { accept: boolean }, @Auth() a: AuthContext) { return this.svc.respondToHardshipOffer(a.customerId!, id, !!b.accept); }
  @Audience('CUSTOMER') @Post('me/disputes') dispute(@Body() b: any, @Auth() a: AuthContext) { return this.svc.openDispute(a.customerId!, b); }
  // staff
  @Audience('STAFF') @Permissions('collections:read') @Get('admin/collections/cases') queue(@Auth() a: AuthContext, @Query() q: any) { const p = pageParams(q); return this.svc.queue(a, { stage: q.stage, status: q.status, take: p.take, skip: p.skip }); }
  @Audience('STAFF') @Permissions('collections:read') @Get('admin/collections/cases/:id') detail(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.detail(a, m, id); }
  @Audience('STAFF') @Permissions('collections:work') @Post('admin/collections/cases/:id/actions') act(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.act(a, m, id, b); }
  @Audience('STAFF') @Permissions('collections:work') @Post('admin/collections/cases/:id/arrangements') arrange(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.arrange(a, m, id, b); }
  @Audience('STAFF') @Permissions('collections:legal_refer') @Post('admin/collections/cases/:id/legal-referral') @StepUp()
  legal(@Param('id') id: string, @Body() b: { notes: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.referToLegal(a, m, id, b.notes ?? '').then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('collections:read') @Get('admin/hardship') hardship(@Auth() a: AuthContext) { return this.svc.hardshipQueue(a); }
  @Audience('STAFF') @Permissions('collections:hardship_decide') @Post('admin/hardship/:id/decision')
  decide(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.decideHardship(a, m, id, b).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('collections:read') @Get('admin/disputes') disputes() { return this.svc.disputes(); }
  @Audience('STAFF') @Permissions('collections:work') @Post('admin/disputes/:id/resolve')
  resolve(@Param('id') id: string, @Body() b: { outcome: 'RESOLVED_CUSTOMER' | 'RESOLVED_LENDER'; resolution: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.resolveDispute(a, m, id, b.resolution, b.outcome).then(() => ({ ok: true })); }
}
