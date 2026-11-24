import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { CalculatorSchema, COUNTRY_BY_CODE, ProductConfig, ProductConfigSchema, PRODUCT_TYPES } from '@lending/shared';
import { z } from 'zod';
import { Audience, Auth, Meta, Permissions, Public, StepUp } from '../../common/decorators';
import { DomainError, z$ } from '../../common/http';
import { RateLimiter } from '../../infrastructure/redis/redis.module';
import { ProductsService } from './products.service';
import type { AuthContext, RequestMeta } from '../../common/types';

/** Editing an existing product: the product's code is fixed and is set from the product itself on the server, so a missing/invalid `code` in the submitted config must not block a save. */
const ConfigKeepingCode = z.preprocess((v: any) => (v && typeof v === 'object' && !/^[A-Z0-9_]{3,60}$/.test(String(v.code ?? '')) ? { ...v, code: 'KEEP_EXISTING_CODE' } : v), ProductConfigSchema);

@Controller()
export class ProductsController {
  constructor(private readonly svc: ProductsService, private readonly limiter: RateLimiter) {}

  // ---------- public ----------
  @Public() @Get('public/products')
  async publicList(@Query('country') country: string, @Query('region') region?: string, @Query('category') category?: string) {
    if (!country || !COUNTRY_BY_CODE[country.toUpperCase()]) throw new DomainError('COUNTRY_REQUIRED', 'Choose a country', 422);
    return this.svc.availableFor(country.toUpperCase(), region ?? null, category);
  }
  @Public() @Post('public/calculator')
  async calculator(@Body(z$(CalculatorSchema.extend({ country: z.string().length(2).toUpperCase(), interestOnlyPeriods: z.number().int().min(0).optional() }))) b: any, @Meta() m: RequestMeta) {
    const rl = await this.limiter.hit(`calc:${m.ip}`, 60, 60);
    if (!rl.allowed) throw new DomainError('RATE_LIMITED', 'Please slow down', 429);
    return this.svc.illustrate(b, b.country);
  }
  @Public() @Get('public/product-types') types() { return PRODUCT_TYPES; }

  // ---------- admin ----------
  @Audience('STAFF') @Permissions('product:read') @Get('admin/products') list(@Query() q: any) { return this.svc.list(q); }
  @Audience('STAFF') @Permissions('product:read') @Get('admin/products/:id') detail(@Param('id') id: string) { return this.svc.detail(id); }
  @Audience('STAFF') @Permissions('product:write') @Post('admin/products')
  create(@Body(z$(ProductConfigSchema)) b: ProductConfig, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.create(a, m, b); }
  @Audience('STAFF') @Permissions('product:write') @Post('admin/products/:id/versions')
  version(@Param('id') id: string, @Body(z$(ConfigKeepingCode)) b: ProductConfig, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.newVersion(a, m, id, b); }
  @Audience('STAFF') @Permissions('product:write') @Post('admin/product-versions/:id/submit')
  submit(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.submit(a, m, id).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/product-versions/:id/approve') @StepUp()
  approve(@Param('id') id: string, @Body() b: { legalReviewRef: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.approve(a, m, id, b.legalReviewRef).then(() => ({ ok: true })); }
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/product-versions/:id/activate') @StepUp()
  activate(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.activate(a, m, id); }
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/products/:id/status') @StepUp()
  status(@Param('id') id: string, @Body() b: { status: 'SUSPENDED' | 'RETIRED' | 'ACTIVE'; reason: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.setStatus(a, m, id, b.status, b.reason).then(() => ({ ok: true })); }
  /** One step for super admins: take every configured product for an open market live (submit → approve → activate). */
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/products/publish-market') @StepUp()
  publishMarket(@Body() b: { country: string; category?: string; legalReviewRef: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.publishForMarket(a, m, String(b.country ?? '').toUpperCase(), b.category, b.legalReviewRef); }
  /** Create a product; a super admin supplying a legal-review reference also takes it live in the same step. */
  @Audience('STAFF') @Permissions('product:write') @Post('admin/products/create-and-publish') @StepUp()
  createPublish(@Body(z$(z.object({ config: ProductConfigSchema, legalReviewRef: z.string().max(120).optional() }))) b: { config: ProductConfig; legalReviewRef?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.createAndPublish(a, m, b.config, b.legalReviewRef); }
  /** Edit a product (creates a new version); a super admin supplying a legal-review reference also makes the edit live. */
  @Audience('STAFF') @Permissions('product:write') @Post('admin/products/:id/revise') @StepUp()
  revise(@Param('id') id: string, @Body(z$(z.object({ config: ConfigKeepingCode, legalReviewRef: z.string().max(120).optional() }))) b: { config: ProductConfig; legalReviewRef?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.reviseAndPublish(a, m, id, b.config, b.legalReviewRef); }
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/products/:id/delete') @StepUp()
  remove(@Param('id') id: string, @Body() b: { reason?: string }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.remove(a, m, id, b?.reason ?? 'Deleted by admin'); }
  @Audience('STAFF') @Permissions('product:write') @Post('admin/products/:id/pricing-policies')
  pricing(@Param('id') id: string, @Body() b: { tiers: unknown[] }, @Auth() a: AuthContext) { return this.svc.createPricingPolicy(a, id, b.tiers); }
  @Audience('STAFF') @Permissions('product:approve') @Post('admin/pricing-policies/:id/approve') @StepUp()
  approvePricing(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.approvePricingPolicy(a, id).then(() => ({ ok: true })); }
}