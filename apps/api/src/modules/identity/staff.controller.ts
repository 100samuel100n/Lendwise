import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { StaffCreateSchema } from '@lending/shared';
import { z } from 'zod';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { z$ } from '../../common/http';
import { StaffService } from './staff.service';
import type { AuthContext, RequestMeta } from '../../common/types';
import { BREAK_GLASS_ALLOWED } from '../authentication/auth.guard';

const BreakGlass = z.object({ reason: z.string().min(20).max(500), incidentRef: z.string().min(3).max(60), permissions: z.array(z.string()).min(1).max(8) });

@Audience('STAFF')
@Controller('admin/iam')
export class StaffController {
  constructor(private readonly staff: StaffService) {}
  @Get('staff') @Permissions('iam:read') list(@Query() q: any) { return this.staff.list(q); }
  @Post('staff') @Permissions('iam:manage_users') @StepUp()
  create(@Body(z$(StaffCreateSchema)) b: z.infer<typeof StaffCreateSchema>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.create(a, b, m); }
  @Post('staff/:id/roles') @Permissions('iam:manage_roles') @StepUp()
  grant(@Param('id') id: string, @Body() b: { role: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.grantRole(a, id, b.role, m); }
  @Delete('staff/:id/roles/:role') @Permissions('iam:manage_roles') @StepUp()
  revoke(@Param('id') id: string, @Param('role') role: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.revokeRole(a, id, role, m).then(() => ({ ok: true })); }
  @Put('staff/:id/scope') @Permissions('iam:manage_users') @StepUp()
  scope(@Param('id') id: string, @Body() b: { countries?: string[]; specialisms?: string[] }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.updateScope(a, id, b, m).then(() => ({ ok: true })); }
  @Post('staff/:id/offboard') @Permissions('iam:offboard') @StepUp()
  offboard(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.offboard(a, id, b.reason ?? 'offboarding', m).then(() => ({ ok: true })); }

  // ---- richer access management
  @Get('summary') @Permissions('iam:read') summary() { return this.staff.summary(); }
  @Get('roles') @Permissions('iam:read') roles() { return this.staff.roleMatrix(); }
  @Get('sessions') @Permissions('iam:read') sessions() { return this.staff.activeSessions(); }
  @Get('login-activity') @Permissions('iam:read') logins(@Query() q: any) { return this.staff.loginActivity({ result: q.result, take: Number(q.take) || undefined, skip: Number(q.skip) || 0 }); }
  @Get('staff/:id') @Permissions('iam:read') one(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.detail(a, id, m); }
  @Put('staff/:id') @Permissions('iam:manage_users') @StepUp()
  edit(@Param('id') id: string, @Body() b: { fullName?: string; department?: string | null; managerId?: string | null }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.updateProfile(a, id, b ?? {}, m).then(() => ({ ok: true })); }
  @Put('staff/:id/status') @Permissions('iam:manage_users') @StepUp()
  status(@Param('id') id: string, @Body() b: { status: 'ACTIVE' | 'SUSPENDED'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.setStatus(a, id, b.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE', b.reason ?? '', m).then(() => ({ ok: true })); }
  @Post('staff/:id/revoke-sessions') @Permissions('iam:manage_users') @StepUp()
  revokeSessions(@Param('id') id: string, @Body() b: { sessionId?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.revokeSessions(a, id, b?.sessionId, m); }

  @Post('break-glass') @StepUp(120)
  start(@Body(z$(BreakGlass)) b: z.infer<typeof BreakGlass>, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    return this.staff.startBreakGlass(a, { ...b, permissions: b.permissions.filter((p) => (BREAK_GLASS_ALLOWED as string[]).includes(p)) }, m);
  }
  @Post('break-glass/:id/end') end(@Param('id') id: string, @Auth() a: AuthContext) { return this.staff.endBreakGlass(a, id).then(() => ({ ok: true })); }
  @Get('break-glass') @Permissions('iam:break_glass_review') bgList() { return this.staff.breakGlassSessions(); }
  @Post('break-glass/:id/review') @Permissions('iam:break_glass_review')
  bgReview(@Param('id') id: string, @Body() b: { outcome: 'JUSTIFIED' | 'NOT_JUSTIFIED' | 'ESCALATED' }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.staff.reviewBreakGlass(a, id, b.outcome, m).then(() => ({ ok: true })); }

  @Get('access-reviews') @Permissions('iam:review_access') reviews() { return this.staff.accessReviews(); }
  @Post('access-reviews') @Permissions('iam:review_access') startReview(@Body() b: { name: string; dueInDays?: number }, @Auth() a: AuthContext) { return this.staff.startAccessReview(a, b.name, b.dueInDays ?? 14); }
  @Post('access-reviews/items/:id') @Permissions('iam:review_access') @StepUp()
  decide(@Param('id') id: string, @Body() b: { decision: 'CERTIFIED' | 'REVOKED'; comment?: string }, @Auth() a: AuthContext) { return this.staff.decideReviewItem(a, id, b.decision, b.comment).then(() => ({ ok: true })); }
}