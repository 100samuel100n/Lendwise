import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions } from '../../common/decorators';
import { pageParams } from '../../common/http';
import { VerificationService } from './verification.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/verification')
export class VerificationController {
  constructor(private readonly svc: VerificationService) {}
  @Get('queue') @Permissions('verification:read') queue(@Query() q: any) { const p = pageParams(q); return this.svc.queue({ status: q.status, type: q.type, take: p.take, skip: p.skip }); }
  @Get(':id') @Permissions('verification:read') detail(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.detail(a, m, id); }
  @Post(':id/decision') @Permissions('verification:decide')
  decide(@Param('id') id: string, @Body() b: { decision: 'VERIFIED' | 'REJECTED'; notes: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.decide(a, m, id, b.decision, b.notes ?? '').then(() => ({ ok: true })); }
  @Post('address/:customerId') @Permissions('verification:decide')
  address(@Param('customerId') id: string, @Body() b: { decision: 'VERIFIED' | 'REJECTED'; notes: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.decideAddress(a, m, id, b.decision, b.notes ?? '').then(() => ({ ok: true })); }
}
