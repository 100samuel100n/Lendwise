import { Body, Controller, Delete, Put, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { AgreementsService } from './agreements.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class AgreementsController {
  constructor(private readonly svc: AgreementsService) {}
  // customer
  @Audience('CUSTOMER') @Get('me/agreements') mine(@Auth() a: AuthContext) { return this.svc.customerDocuments(a.customerId!); }
  @Audience('CUSTOMER') @Get('me/agreements/:id') one(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.contentFor(a, id); }
  @Audience('CUSTOMER') @Post('me/agreements/:id/acknowledge') ack(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.markPresented(a, id).then(() => ({ ok: true })); }
  @Audience('CUSTOMER') @Post('me/agreements/:id/sign') @StepUp()
  sign(@Param('id') id: string, @Body() b: { method?: string; consentIds?: string[] }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    return this.svc.sign(a, m, { generatedDocumentId: id, method: b.method ?? 'CLICKWRAP_STEP_UP', consentIds: b.consentIds }).then((s) => ({ signatureId: s.id, signedAt: s.signedAt }));
  }
  // staff — template governance
  @Audience('STAFF') @Permissions('template:read') @Get('admin/templates') list(@Query() q: any) { return this.svc.listTemplates(q); }
  @Audience('STAFF') @Permissions('template:read') @Get('admin/templates/:id') get(@Param('id') id: string) { return this.svc.getTemplate(id); }
  @Audience('STAFF') @Permissions('template:write') @Post('admin/templates') draft(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.saveDraft(a, m, b); }
  @Audience('STAFF') @Permissions('template:write') @Put('admin/templates/:id') edit(@Param('id') id: string, @Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.updateTemplate(a, m, id, b ?? {}); }
  @Audience('STAFF') @Permissions('template:approve') @Post('admin/templates/:id/retire') @StepUp() retire(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.retireTemplate(a, m, id); }
  @Audience('STAFF') @Permissions('template:write') @Delete('admin/templates/:id') @StepUp() remove(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.deleteTemplate(a, m, id); }
  @Audience('STAFF') @Permissions('template:approve') @Post('admin/templates/:id/approve') @StepUp()
  approve(@Param('id') id: string, @Body() b: { legalReviewRef: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.approve(a, m, id, b.legalReviewRef); }
  @Audience('STAFF') @Permissions('template:read') @Post('admin/templates/:id/preview') preview(@Param('id') id: string, @Body() b: { vars: Record<string, unknown> }) { return this.svc.preview(id, b.vars ?? {}); }
}