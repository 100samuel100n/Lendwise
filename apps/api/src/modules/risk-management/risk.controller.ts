import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { pageParams } from '../../common/http';
import { ModelsService } from './models.service';
import { FraudService } from './fraud.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin')
export class RiskController {
  constructor(private readonly models: ModelsService, private readonly fraud: FraudService) {}
  @Get('models') @Permissions('system:models') list(@Query() q: any) { return this.models.list(q); }
  @Get('models/defaults') @Permissions('system:models') defaults() { return this.models.defaults(); }
  @Post('models') @Permissions('risk:manage_models') create(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.models.create(a, m, b); }
  @Post('models/:id/validate') @Permissions('risk:manage_models') validate(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.models.validate(a, m, id, b).then(() => ({ ok: true })); }
  @Post('models/:id/approve') @Permissions('risk:manage_models') @StepUp() approve(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.models.approve(a, m, id).then(() => ({ ok: true })); }
  @Post('models/:id/suspend') @Permissions('risk:manage_models') @StepUp() suspend(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.models.suspend(a, m, id, b.reason).then(() => ({ ok: true })); }

  @Get('fraud/alerts') @Permissions('fraud:read') alerts(@Query() q: any) { const p = pageParams(q); return this.fraud.alerts({ status: q.status, take: p.take, skip: p.skip }); }
  @Post('fraud/alerts/:id/resolve') @Permissions('fraud:decide')
  resolve(@Param('id') id: string, @Body() b: { outcome: 'CONFIRMED' | 'FALSE_POSITIVE'; note: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.fraud.resolve(a, m, id, b.outcome, b.note ?? '').then(() => ({ ok: true })); }
}
