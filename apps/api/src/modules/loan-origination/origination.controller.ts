import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { OriginationService } from './origination.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/disbursements')
export class OriginationController {
  constructor(private readonly svc: OriginationService) {}
  @Get() @Permissions('disbursement:read') queue(@Query('status') status?: string) { return this.svc.queue(status); }
  @Post(':id/checks') @Permissions('disbursement:read') checks(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.runChecks(a, m, id); }
  @Post(':id/authorize') @Permissions('disbursement:authorize') @StepUp() authorize(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.authorize(a, m, id); }
  @Post(':id/execute') @Permissions('disbursement:execute') @StepUp() execute(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.execute(a, m, id); }
  @Post(':id/settle') @Permissions('disbursement:execute') @StepUp() settle(@Param('id') id: string, @Body() b: { fxRate?: number; fundingRate?: number }, @Auth() a: AuthContext) { return this.svc.settle(a.user.id, id, b ?? {}); }
  @Post(':id/fail') @Permissions('disbursement:execute') @StepUp() fail(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.fail(a, m, id, b.reason).then(() => ({ ok: true })); }
}
