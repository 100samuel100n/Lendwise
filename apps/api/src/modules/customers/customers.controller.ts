import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { PersonalProfileSchema, RevealSchema } from '@lending/shared';
import { z } from 'zod';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { DomainError, z$ } from '../../common/http';
import { CustomersService } from './customers.service';
import type { AuthContext, RequestMeta } from '../../common/types';

const BankSchema = z.object({ holderName: z.string().min(2).max(120), country: z.string().length(2), currency: z.string().length(3), accountIdentifier: z.string().min(5).max(40), routing: z.string().max(20).optional(), bankName: z.string().max(100).optional(), email: z.string().email().max(160).optional() });
const BusinessSchema = z.object({ legalName: z.string().min(2).max(200), tradingName: z.string().max(200).optional(), registrationNumber: z.string().min(2).max(40), country: z.string().length(2), region: z.string().max(8).optional(), legalForm: z.string().max(60).optional(), incorporationDate: z.string().optional(), industry: z.string().max(100).optional(), address: z.any().optional() });
const MemberSchema = z.object({ email: z.string().email(), role: z.enum(['DIRECTOR', 'BENEFICIAL_OWNER', 'AUTHORISED_REPRESENTATIVE', 'COMPANY_SECRETARY', 'ACCOUNTANT']), ownershipPct: z.number().min(0).max(100).optional(), isControlPerson: z.boolean().optional() });

@Controller()
export class CustomersController {
  constructor(private readonly svc: CustomersService) {}

  // ---------------- customer self-service ----------------
  @Audience('CUSTOMER') @Get('me/profile') profile(@Auth() a: AuthContext) { return this.svc.profile(a.customerId!); }
  @Audience('CUSTOMER') @Put('me/profile')
  update(@Body(z$(PersonalProfileSchema.partial())) b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.updateProfile(a, m, a.customerId!, b); }
  @Audience('CUSTOMER') @Get('me/bank-accounts') banks(@Auth() a: AuthContext) { return this.svc.listBankAccounts(a.customerId!); }
  @Audience('CUSTOMER') @Post('me/bank-accounts') @StepUp()
  addBank(@Body(z$(BankSchema)) b: z.infer<typeof BankSchema>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.addBankAccount(a, m, a.customerId!, b); }
  @Audience('CUSTOMER') @Delete('me/bank-accounts/:id') @StepUp()
  rmBank(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.removeBankAccount(a, m, a.customerId!, id).then(() => ({ ok: true })); }
  @Audience('CUSTOMER') @Get('me/businesses') biz(@Auth() a: AuthContext) { return this.svc.myBusinesses(a.customerId!); }
  @Audience('CUSTOMER') @Post('me/businesses')
  createBiz(@Body(z$(BusinessSchema)) b: z.infer<typeof BusinessSchema>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.createBusiness(a, m, a.customerId!, b); }
  @Audience('CUSTOMER') @Post('me/businesses/:id/members')
  member(@Param('id') id: string, @Body(z$(MemberSchema)) b: z.infer<typeof MemberSchema>, @Auth() a: AuthContext) { return this.svc.addBusinessMember(a, id, b); }

  // ---------------- staff ----------------
  @Audience('STAFF') @Permissions('customer:read') @Get('admin/customers') search(@Query('q') q: string, @Query('skip') skip: string, @Auth() a: AuthContext) { return this.svc.search(a, q ?? '', 25, Math.max(0, Number(skip) || 0)); }
  @Audience('STAFF') @Permissions('customer:read') @Get('admin/customers/:id') view(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.staffView(a, m, id); }
  @Audience('STAFF') @Permissions('customer:read') @Get('admin/customers/:id/overview') overview(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.overview(a, m, id); }
  @Audience('STAFF') @Permissions('customer:update') @Put('admin/customers/:id/account-status')
  accountStatus(@Param('id') id: string, @Body() b: { status: 'ACTIVE' | 'DISABLED'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.setAccountStatus(a, m, id, b.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE', b.reason ?? '').then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('customer:update') @Post('admin/customers/:id/revoke-sessions')
  revokeSessions(@Param('id') id: string, @Body() b: { sessionId?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.revokeSessions(a, m, id, b?.sessionId); }
  @Audience('STAFF') @Permissions('identifier:reveal') @Post('admin/customers/:id/identity/:recordId/reveal') @StepUp(120)
  reveal(@Param('id') id: string, @Param('recordId') rid: string, @Body(z$(RevealSchema)) b: { reason: string; note: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.revealIdentifier(a, m, id, rid, b.reason, b.note); }
  @Audience('STAFF') @Permissions('customer:update') @Post('admin/customers/:id/vulnerability')
  vuln(@Param('id') id: string, @Body() b: { active: boolean; category: string; note?: string; reviewAt?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    if (b.active && !b.category) throw new DomainError('CATEGORY_REQUIRED', 'Choose a category (do not record medical detail)', 422);
    return this.svc.setVulnerability(a, m, id, b).then(() => ({ ok: true }));
  }
}