import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { DecisionSchema } from '@lending/shared';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { pageParams, z$ } from '../../common/http';
import { UnderwritingService } from './underwriting.service';
import { VerificationService } from '../verification/verification.service';
import { AffordabilityService } from '../credit-assessment/affordability.service';
import { CreditService } from '../credit-assessment/credit.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/underwriting')
export class UnderwritingController {
  constructor(private readonly svc: UnderwritingService, private readonly afford: AffordabilityService, private readonly credit: CreditService) {}
  @Get('queue') @Permissions('underwriting:read') queue(@Auth() a: AuthContext, @Query() q: any) { const p = pageParams(q); return this.svc.queue(a, { status: q.status, mine: q.mine === 'true', take: p.take, skip: p.skip }); }
  @Get('applications/:id') @Permissions('application:read') view(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.caseView(a, m, id); }
  @Post('applications/:id/assign') @Permissions('application:assign') assign(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.assign(a, m, id).then(() => ({ ok: true })); }
  @Post('applications/:id/notes') @Permissions('application:note') note(@Param('id') id: string, @Body() b: { body: string }, @Auth() a: AuthContext) { return this.svc.addNote(a, id, b.body); }
  @Post('applications/:id/request-info') @Permissions('application:request_info') info(@Param('id') id: string, @Body() b: { items: any[]; dueDays?: number }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.requestInfo(a, m, id, b.items, b.dueDays).then(() => ({ ok: true })); }
  @Post('applications/:id/decision') @Permissions('underwriting:decide') @StepUp()
  decide(@Param('id') id: string, @Body(z$(DecisionSchema)) b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.decide(a, m, id, b); }
  @Post('applications/:id/reassess-affordability') @Permissions('underwriting:read') reassess(@Param('id') id: string, @Body() b: { principalMinor?: number; annualRatePct?: number; termPeriods?: number }) { return this.afford.assess(id, b).then((r) => r.result); }
  @Post('applications/:id/credit-report') @Permissions('credit:run') pull(@Param('id') id: string, @Auth() a: AuthContext) { return this.credit.pull(id, a.user.id).then((r) => r.summary); }
}
