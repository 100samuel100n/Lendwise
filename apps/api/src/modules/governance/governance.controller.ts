import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainError } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

/** Operational-governance registers: vendors / third-party risk, regulatory change, business-continuity tests, delegation of authority, system settings, FX rates. */
@Audience('STAFF')
@Controller('admin/governance')
export class GovernanceController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  @Get('vendors') @Permissions('system:vendor') vendors() { return this.prisma.vendor.findMany({ orderBy: { name: 'asc' } }); }
  @Post('vendors') @Permissions('system:vendor') async addVendor(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const v = await this.prisma.vendor.create({ data: { name: b.name, service: b.service, riskTier: b.riskTier ?? 2, dataAccess: b.dataAccess ?? [], countries: b.countries ?? [], contractRef: b.contractRef, contractExpiry: b.contractExpiry ? new Date(b.contractExpiry) : null, dpaSigned: !!b.dpaSigned, certifications: b.certifications ?? [], lastDueDiligenceAt: b.lastDueDiligenceAt ? new Date(b.lastDueDiligenceAt) : null, nextReviewDue: b.nextReviewDue ? new Date(b.nextReviewDue) : null, ownerId: a.user.id } });
    await this.audit.record({ event: 'VENDOR_ADDED', ...this.audit.fromAuth(a, m), resource: 'vendor', resourceId: v.id, action: 'CREATE' });
    return v;
  }
  @Put('vendors/:id') @Permissions('system:vendor') updVendor(@Param('id') id: string, @Body() b: any) { return this.prisma.vendor.update({ where: { id }, data: { ...b, contractExpiry: b.contractExpiry ? new Date(b.contractExpiry) : undefined, nextReviewDue: b.nextReviewDue ? new Date(b.nextReviewDue) : undefined, lastDueDiligenceAt: b.lastDueDiligenceAt ? new Date(b.lastDueDiligenceAt) : undefined } }); }
  @Get('vendors/due') @Permissions('system:vendor') due() { return this.prisma.vendor.findMany({ where: { OR: [{ nextReviewDue: { lt: new Date(Date.now() + 60 * 86_400_000) } }, { contractExpiry: { lt: new Date(Date.now() + 90 * 86_400_000) } }, { dpaSigned: false, dataAccess: { isEmpty: false } }] } }); }

  @Get('regulatory-changes') @Permissions('system:regulatory_change') changes() { return this.prisma.regulatoryChange.findMany({ orderBy: { createdAt: 'desc' } }); }
  @Post('regulatory-changes') @Permissions('system:regulatory_change') addChange(@Body() b: any, @Auth() a: AuthContext) { return this.prisma.regulatoryChange.create({ data: { title: b.title, country: b.country, source: b.source, summary: b.summary, categories: b.categories ?? [], dueDate: b.dueDate ? new Date(b.dueDate) : null, linkedProfileIds: b.linkedProfileIds ?? [], ownerId: a.user.id, createdBy: a.user.id } }); }
  @Put('regulatory-changes/:id') @Permissions('system:regulatory_change') updChange(@Param('id') id: string, @Body() b: any) { return this.prisma.regulatoryChange.update({ where: { id }, data: { status: b.status, outcome: b.outcome, ownerId: b.ownerId, dueDate: b.dueDate ? new Date(b.dueDate) : undefined } }); }

  @Get('continuity-tests') @Permissions('system:continuity') tests() { return this.prisma.continuityTest.findMany({ orderBy: { runAt: 'desc' } }); }
  @Post('continuity-tests') @Permissions('system:continuity') addTest(@Body() b: any, @Auth() a: AuthContext) { return this.prisma.continuityTest.create({ data: { kind: b.kind, scenario: b.scenario, runAt: new Date(b.runAt), rtoTargetMin: b.rtoTargetMin, rtoActualMin: b.rtoActualMin, rpoTargetMin: b.rpoTargetMin, rpoActualMin: b.rpoActualMin, outcome: b.outcome, findings: b.findings, ownerId: a.user.id } }); }

  @Get('delegation-rules') @Permissions('system:config') rules() { return this.prisma.delegationRule.findMany({ orderBy: [{ productCategory: 'asc' }, { maxAmountMinor: 'asc' }] }).then((r) => r.map((x) => ({ ...x, maxAmountMinor: Number(x.maxAmountMinor) }))); }
  @Post('delegation-rules') @Permissions('system:config') @StepUp()
  async addRule(@Body() b: { role: string; productCategory?: string; country?: string; currency: string; maxAmountMinor: number; policyRef: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    if (!b.policyRef) throw new DomainError('POLICY_REF_REQUIRED', 'Reference the approved credit-policy document', 422);
    const r = await this.prisma.delegationRule.create({ data: { role: b.role, productCategory: b.productCategory, country: b.country, currency: b.currency, maxAmountMinor: BigInt(b.maxAmountMinor), policyRef: b.policyRef, approvedBy: a.user.id } });
    await this.audit.record({ event: 'DELEGATION_RULE_ADDED', ...this.audit.fromAuth(a, m), resource: 'delegation_rule', resourceId: r.id, action: 'CREATE', details: { role: b.role, max: b.maxAmountMinor } });
    return { ...r, maxAmountMinor: b.maxAmountMinor };
  }
  @Delete('delegation-rules/:id') @Permissions('system:config') @StepUp() delRule(@Param('id') id: string) { return this.prisma.delegationRule.update({ where: { id }, data: { active: false } }); }

  @Get('settings') @Permissions('system:config') settings() { return this.prisma.systemSetting.findMany(); }
  @Put('settings/:key') @Permissions('system:config') @StepUp()
  async setSetting(@Param('key') key: string, @Body() b: { value: any }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const s = await this.prisma.systemSetting.upsert({ where: { key }, update: { value: b.value, version: { increment: 1 }, updatedBy: a.user.id }, create: { key, value: b.value, updatedBy: a.user.id } });
    await this.audit.record({ event: 'SETTING_CHANGED', ...this.audit.fromAuth(a, m), resource: 'system_setting', resourceId: key, action: 'UPDATE' });
    return s;
  }
  @Post('exchange-rates') @Permissions('treasury:manage') fx(@Body() b: { base: string; quote: string; rate: number; asOf: string; source: string }) { return this.prisma.exchangeRate.upsert({ where: { base_quote_asOf: { base: b.base, quote: b.quote, asOf: new Date(b.asOf) } }, update: { rate: b.rate, source: b.source }, create: { base: b.base, quote: b.quote, rate: b.rate, asOf: new Date(b.asOf), source: b.source } }); }
}
