"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const zod_1 = require("zod");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const redis_module_1 = require("../../infrastructure/redis/redis.module");
const products_service_1 = require("./products.service");
let ProductsController = class ProductsController {
    svc;
    limiter;
    constructor(svc, limiter) {
        this.svc = svc;
        this.limiter = limiter;
    }
    // ---------- public ----------
    async publicList(country, region, category) {
        if (!country || !shared_1.COUNTRY_BY_CODE[country.toUpperCase()])
            throw new http_1.DomainError('COUNTRY_REQUIRED', 'Choose a country', 422);
        return this.svc.availableFor(country.toUpperCase(), region ?? null, category);
    }
    async calculator(b, m) {
        const rl = await this.limiter.hit(`calc:${m.ip}`, 60, 60);
        if (!rl.allowed)
            throw new http_1.DomainError('RATE_LIMITED', 'Please slow down', 429);
        return this.svc.illustrate(b, b.country);
    }
    types() { return shared_1.PRODUCT_TYPES; }
    // ---------- admin ----------
    list(q) { return this.svc.list(q); }
    detail(id) { return this.svc.detail(id); }
    create(b, a, m) { return this.svc.create(a, m, b); }
    version(id, b, a, m) { return this.svc.newVersion(a, m, id, b); }
    submit(id, a, m) { return this.svc.submit(a, m, id).then(() => ({ ok: true })); }
    approve(id, b, a, m) { return this.svc.approve(a, m, id, b.legalReviewRef).then(() => ({ ok: true })); }
    activate(id, a, m) { return this.svc.activate(a, m, id); }
    status(id, b, a, m) { return this.svc.setStatus(a, m, id, b.status, b.reason).then(() => ({ ok: true })); }
    pricing(id, b, a) { return this.svc.createPricingPolicy(a, id, b.tiers); }
    approvePricing(id, a) { return this.svc.approvePricingPolicy(a, id).then(() => ({ ok: true })); }
};
exports.ProductsController = ProductsController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/products'),
    __param(0, (0, common_1.Query)('country')),
    __param(1, (0, common_1.Query)('region')),
    __param(2, (0, common_1.Query)('category')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], ProductsController.prototype, "publicList", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Post)('public/calculator'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.CalculatorSchema.extend({ country: zod_1.z.string().length(2).toUpperCase(), interestOnlyPeriods: zod_1.z.number().int().min(0).optional() })))),
    __param(1, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ProductsController.prototype, "calculator", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/product-types'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "types", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:read'),
    (0, common_1.Get)('admin/products'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "list", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:read'),
    (0, common_1.Get)('admin/products/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "detail", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:write'),
    (0, common_1.Post)('admin/products'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.ProductConfigSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "create", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:write'),
    (0, common_1.Post)('admin/products/:id/versions'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(shared_1.ProductConfigSchema))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "version", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:write'),
    (0, common_1.Post)('admin/product-versions/:id/submit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "submit", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:approve'),
    (0, common_1.Post)('admin/product-versions/:id/approve'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "approve", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:approve'),
    (0, common_1.Post)('admin/product-versions/:id/activate'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "activate", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:approve'),
    (0, common_1.Post)('admin/products/:id/status'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "status", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:write'),
    (0, common_1.Post)('admin/products/:id/pricing-policies'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "pricing", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('product:approve'),
    (0, common_1.Post)('admin/pricing-policies/:id/approve'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ProductsController.prototype, "approvePricing", null);
exports.ProductsController = ProductsController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [products_service_1.ProductsService, redis_module_1.RateLimiter])
], ProductsController);
//# sourceMappingURL=products.controller.js.map