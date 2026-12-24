import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { pageParams } from '../../common/http';
import { AmlService } from './aml.service';
import { ScreeningService } from './screening.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/aml')
export class AmlController {
  constructor(private readonly aml: AmlService, private readonly screening: ScreeningService) {}
  @Get('alerts') @Permissions('aml:read') alerts(@Query() q: any) { const p = pageParams(q); return this.screening.alerts({ status: q.status, listType: q.listType, take: p.take, skip: p.skip }); }
  @Post('alerts/:id/resolve') @Permissions('aml:decide') @StepUp()
  resolve(@Param('id') id: string, @Body() b: { resolution: 'CLEARED' | 'CONFIRMED' | 'ESCALATED'; note: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.screening.resolve(a, m, id, b.resolution, b.note ?? '').then(() => ({ ok: true })); }
  @Get('cases') @Permissions('compliance:read') cases(@Query() q: any) { const p = pageParams(q); return this.aml.cases({ status: q.status, type: q.type, take: p.take, skip: p.skip }); }
  @Get('cases/:id') @Permissions('compliance:read') detail(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.aml.caseDetail(a, m, id); }
  @Post('cases') @Permissions('compliance:case_manage') open(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.aml.open(a, m, b); }
  @Post('cases/:id/events') @Permissions('compliance:case_manage') event(@Param('id') id: string, @Body() b: { kind: string; detail: any }, @Auth() a: AuthContext) { return this.aml.addEvent(a, id, b.kind ?? 'NOTE', b.detail); }
  @Post('cases/:id/escalate') @Permissions('aml:escalate') escalate(@Param('id') id: string, @Body() b: { toUserId?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.aml.escalate(a, m, id, b.toUserId).then(() => ({ ok: true })); }
  @Post('cases/:id/close') @Permissions('aml:decide') @StepUp() close(@Param('id') id: string, @Body() b: { outcome: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.aml.close(a, m, id, b.outcome ?? '').then(() => ({ ok: true })); }
  @Get('watchlists') @Permissions('compliance:read') lists() { return this.screening.listSources(); }
  @Post('watchlists/import') @Permissions('compliance:case_manage') @StepUp() import(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.screening.importList(a, m, b); }
}
