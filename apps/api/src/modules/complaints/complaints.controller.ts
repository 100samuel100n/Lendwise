import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ComplaintSchema } from '@lending/shared';
import { Audience, Auth, Meta, Permissions } from '../../common/decorators';
import { z$ } from '../../common/http';
import { ComplaintsService } from './complaints.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class ComplaintsController {
  constructor(private readonly svc: ComplaintsService) {}
  @Audience('CUSTOMER') @Post('me/complaints') submit(@Body(z$(ComplaintSchema)) b: any, @Auth() a: AuthContext) { return this.svc.submit(a.customerId!, a.user.id, b); }
  @Audience('CUSTOMER') @Get('me/complaints') mine(@Auth() a: AuthContext) { return this.svc.mine(a.customerId!); }
  @Audience('STAFF') @Permissions('complaint:read') @Get('admin/complaints') queue(@Auth() a: AuthContext, @Query() q: any) { return this.svc.queue(a, q); }
  @Audience('STAFF') @Permissions('complaint:read') @Get('admin/complaints/insights') insights() { return this.svc.insights(); }
  @Audience('STAFF') @Permissions('complaint:read') @Get('admin/complaints/:id') detail(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.detail(a, id); }
  @Audience('STAFF') @Permissions('complaint:manage') @Post('admin/complaints/:id/actions') act(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.act(a, m, id, b).then(() => ({ ok: true })); }
}
