import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { COUNTRIES, COUNTRY_BY_CODE } from '@lending/shared';
import { Audience, Auth, Meta, Permissions, Public, StepUp } from '../../common/decorators';
import { ComplianceService } from './compliance.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AgreementsService } from '../agreements/agreements.service';
import { notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

@Controller()
export class RegulatoryController {
  constructor(private readonly svc: ComplianceService, private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly agreements: AgreementsService) {}

  // ---------------- public (customer-facing) ----------------
  /** Where the visitor appears to be (for defaulting the country picker). Approximate; never used for compliance decisions. */
  @Public() @Get('public/geo') geo(@Meta() m: RequestMeta) { return { country: m.geo?.country ?? m.geoCountry ?? null, region: m.geo?.regionCode ?? null, city: m.geo?.city ?? null, timezone: m.geo?.timezone ?? null }; }
  @Public() @Get('public/countries') availability() { return this.svc.publicAvailability(); }
  @Public() @Get('public/countries/:code')
  async country(@Param('code') code: string) {
    const c = COUNTRY_BY_CODE[code.toUpperCase()];
    if (!c) throw notFound('Country');
    const all = await this.svc.publicAvailability();
    const state = all.find((x) => x.code === c.code)!;
    // identifier *requirements* shown to applicants, never values; restricted-purpose identifiers are only listed if collected at an identity step
    return { ...state, idDocuments: c.idDocuments, identifiers: c.identifiers.filter((i) => i.collectAt !== 'NEVER_BY_DEFAULT').map((i) => ({ type: i.type, label: i.label, note: i.note })) };
  }
  /** Legal entity + VERIFIED authorizations only. Nothing is displayed that has not been verified by compliance. */
  @Public() @Get('public/company') company(@Query('country') country?: string) { return this.agreements.lenderVars((country ?? 'GB').toUpperCase()); }
  @Public() @Get('public/meta/countries') meta() { return COUNTRIES.map((c) => ({ code: c.code, name: c.name, group: c.group, currency: c.currency, callingCode: c.callingCode, regionLabel: c.regionLabel, regions: c.regions, languages: c.languages })); }

  // ---------------- admin ----------------
  @Audience('STAFF') @Permissions('country:read') @Get('admin/countries')
  async adminCountries() {
    const rows = await this.prisma.complianceProfile.groupBy({ by: ['country', 'status'], _count: true });
    return COUNTRIES.map((c) => ({ code: c.code, name: c.name, group: c.group, recommendedAddition: !!c.recommendedAddition, euMember: c.euMember, subnational: c.subnationalLicensing, profiles: rows.filter((r) => r.country === c.code).map((r) => ({ status: r.status, count: r._count })) }));
  }
  @Audience('STAFF') @Permissions('country:read') @Get('admin/compliance-matrix') matrix(@Query('country') country?: string) { return this.svc.marketsMatrix(country); }
  @Audience('STAFF') @Permissions('country:write') @Put('admin/compliance-matrix/:country/:region/:category') @StepUp()
  upsert(@Param('country') c: string, @Param('region') r: string, @Param('category') cat: string, @Body() b: Record<string, any>, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.upsertDraft(a, m, c.toUpperCase(), r, cat, b); }
  /** One call: save a profile for one category or ALL categories of a country/region, optionally submitting the complete ones for approval. */
  @Audience('STAFF') @Permissions('country:write') @Put('admin/compliance-matrix/:country/:region') @StepUp()
  upsertMany(@Param('country') c: string, @Param('region') r: string, @Body() b: { categories: string[] | 'ALL'; data: Record<string, any>; submit?: boolean }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.upsertMany(a, m, c.toUpperCase(), r, b.categories ?? 'ALL', b.data ?? {}, !!b.submit); }
  @Audience('STAFF') @Permissions('country:write') @Post('admin/compliance-matrix/:id/submit') submit(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.submit(a, m, id).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('country:approve_activation') @Post('admin/compliance-matrix/:id/activate') @StepUp()
  activate(@Param('id') id: string, @Body() b: { restricted?: boolean }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.activate(a, m, id, !!b?.restricted); }
  @Audience('STAFF') @Permissions('country:write') @Post('admin/compliance-matrix/:id/disable') @StepUp()
  disable(@Param('id') id: string, @Body() b: { reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.disable(a, m, id, b.reason ?? 'unspecified'); }
  @Audience('STAFF') @Permissions('country:read') @Get('admin/compliance-matrix/reviews-due') due() { return this.svc.upcomingReviews(); }

  // legal entities & authorizations
  @Audience('STAFF') @Permissions('country:read') @Get('admin/legal-entities') entities() { return this.prisma.legalEntity.findMany({ include: { authorizations: true } }); }
  @Audience('STAFF') @Permissions('country:write') @Post('admin/legal-entities')
  async createEntity(@Body() b: { name: string; country: string; registrationNumber?: string; reportingCurrency: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const e = await this.prisma.legalEntity.create({ data: b });
    await this.audit.record({ event: 'LEGAL_ENTITY_CREATED', ...this.audit.fromAuth(a, m), resource: 'legal_entity', resourceId: e.id, action: 'CREATE' });
    return e;
  }
  @Audience('STAFF') @Permissions('country:write') @Post('admin/legal-entities/:id/authorizations')
  async addAuth(@Param('id') id: string, @Body() b: { country: string; region?: string; authority: string; type: string; reference: string; validFrom?: string; validTo?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const r = await this.prisma.regulatoryAuthorization.create({ data: { legalEntityId: id, country: b.country, region: b.region, authority: b.authority, type: b.type, reference: b.reference, validFrom: b.validFrom ? new Date(b.validFrom) : null, validTo: b.validTo ? new Date(b.validTo) : null } });
    await this.audit.record({ event: 'AUTHORIZATION_RECORDED', ...this.audit.fromAuth(a, m), resource: 'regulatory_authorization', resourceId: r.id, action: 'CREATE' });
    return r;
  }
  /** Verification by compliance (a different person from the recorder) is what allows public display ("never display seals not held"). */
  @Audience('STAFF') @Permissions('country:approve_activation') @Post('admin/authorizations/:id/verify') @StepUp()
  async verifyAuth(@Param('id') id: string, @Body() b: { displayPublicly: boolean }, @Auth() a: AuthContext, @Meta() m: RequestMeta) {
    const r = await this.prisma.regulatoryAuthorization.update({ where: { id }, data: { verifiedBy: a.user.id, verifiedAt: new Date(), displayPublicly: !!b.displayPublicly } });
    await this.audit.record({ event: 'AUTHORIZATION_VERIFIED', ...this.audit.fromAuth(a, m), resource: 'regulatory_authorization', resourceId: id, action: 'UPDATE', details: { displayPublicly: !!b.displayPublicly } });
    return r;
  }
}