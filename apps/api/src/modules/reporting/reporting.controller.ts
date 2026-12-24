import { Body, Controller, Get, Query, Post } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { ReportingService } from './reporting.service';
import { DashboardService } from './dashboard.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/reports')
export class ReportingController {
  constructor(private readonly svc: ReportingService, private readonly dash: DashboardService) {}
  /** Operational snapshot — sections are filtered by the caller's permissions. */
  @Get('dashboard') dashboard(@Auth() a: AuthContext) { return this.dash.snapshot(a); }
  @Get('overview') @Permissions('report:read') overview(@Auth() a: AuthContext, @Query('currency') c?: string) { return this.svc.overview(a, c ?? 'USD'); }
  @Get('portfolio') @Permissions('report:read') portfolio(@Auth() a: AuthContext, @Query('country') country?: string) { return this.svc.portfolio(a, { country }); }
  @Post('stress-tests') @Permissions('report:stress_test') stress(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.stressTest(a, m, b); }
  @Get('stress-tests') @Permissions('report:stress_test') runs() { return this.svc.stressRuns(); }
  @Get('regulatory/definitions') @Permissions('report:regulatory') defs() { return this.svc.definitions(); }
  @Get('regulatory/runs') @Permissions('report:regulatory') regRuns() { return this.svc.runs(); }
  @Post('regulatory/generate') @Permissions('report:regulatory') @StepUp() gen(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.generate(a, m, b); }
}