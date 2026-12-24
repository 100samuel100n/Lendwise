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
exports.RegulatoryController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const compliance_service_1 = require("./compliance.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const agreements_service_1 = require("../agreements/agreements.service");
const http_1 = require("../../common/http");
let RegulatoryController = class RegulatoryController {
    svc;
    prisma;
    audit;
    agreements;
    constructor(svc, prisma, audit, agreements) {
        this.svc = svc;
        this.prisma = prisma;
        this.audit = audit;
        this.agreements = agreements;
    }
    // ---------------- public (customer-facing) ----------------
    /** Where the visitor appears to be (for defaulting the country picker). Approximate; never used for compliance decisions. */
    geo(m) { return { country: m.geo?.country ?? m.geoCountry ?? null, region: m.geo?.regionCode ?? null, city: m.geo?.city ?? null, timezone: m.geo?.timezone ?? null }; }
    availability() { return this.svc.publicAvailability(); }
    async country(code) {
        const c = shared_1.COUNTRY_BY_CODE[code.toUpperCase()];
        if (!c)
            throw (0, http_1.notFound)('Country');
        const all = await this.svc.publicAvailability();
        const state = all.find((x) => x.code === c.code);
        // identifier *requirements* shown to applicants, never values; restricted-purpose identifiers are only listed if collected at an identity step
        return { ...state, idDocuments: c.idDocuments, identifiers: c.identifiers.filter((i) => i.collectAt !== 'NEVER_BY_DEFAULT').map((i) => ({ type: i.type, label: i.label, note: i.note })) };
    }
    /** Legal entity + VERIFIED authorizations only. Nothing is displayed that has not been verified by compliance. */
    company(country) { return this.agreements.lenderVars((country ?? 'GB').toUpperCase()); }
    meta() { return shared_1.COUNTRIES.map((c) => ({ code: c.code, name: c.name, group: c.group, currency: c.currency, callingCode: c.callingCode, regionLabel: c.regionLabel, regions: c.regions, languages: c.languages })); }
    // ---------------- admin ----------------
    async adminCountries() {
        const rows = await this.prisma.complianceProfile.groupBy({ by: ['country', 'status'], _count: true });
        return shared_1.COUNTRIES.map((c) => ({ code: c.code, name: c.name, group: c.group, recommendedAddition: !!c.recommendedAddition, euMember: c.euMember, subnational: c.subnationalLicensing, profiles: rows.filter((r) => r.country === c.code).map((r) => ({ status: r.status, count: r._count })) }));
    }
    matrix(country) { return this.svc.marketsMatrix(country); }
    upsert(c, r, cat, b, a, m) { return this.svc.upsertDraft(a, m, c.toUpperCase(), r, cat, b); }
    /** One call: save a profile for one category or ALL categories of a country/region, optionally submitting the complete ones for approval. */
    upsertMany(c, r, b, a, m) { return this.svc.upsertMany(a, m, c.toUpperCase(), r, b.categories ?? 'ALL', b.data ?? {}, !!b.submit); }
    submit(id, a, m) { return this.svc.submit(a, m, id).then(() => ({ ok: true })); }
    activate(id, b, a, m) { return this.svc.activate(a, m, id, !!b?.restricted); }
    disable(id, b, a, m) { return this.svc.disable(a, m, id, b.reason ?? 'unspecified'); }
    due() { return this.svc.upcomingReviews(); }
    // legal entities & authorizations
    entities() { return this.prisma.legalEntity.findMany({ include: { authorizations: true } }); }
    async createEntity(b, a, m) {
        const e = await this.prisma.legalEntity.create({ data: b });
        await this.audit.record({ event: 'LEGAL_ENTITY_CREATED', ...this.audit.fromAuth(a, m), resource: 'legal_entity', resourceId: e.id, action: 'CREATE' });
        return e;
    }
    async addAuth(id, b, a, m) {
        const r = await this.prisma.regulatoryAuthorization.create({ data: { legalEntityId: id, country: b.country, region: b.region, authority: b.authority, type: b.type, reference: b.reference, validFrom: b.validFrom ? new Date(b.validFrom) : null, validTo: b.validTo ? new Date(b.validTo) : null } });
        await this.audit.record({ event: 'AUTHORIZATION_RECORDED', ...this.audit.fromAuth(a, m), resource: 'regulatory_authorization', resourceId: r.id, action: 'CREATE' });
        return r;
    }
    /** Verification by compliance (a different person from the recorder) is what allows public display ("never display seals not held"). */
    async verifyAuth(id, b, a, m) {
        const r = await this.prisma.regulatoryAuthorization.update({ where: { id }, data: { verifiedBy: a.user.id, verifiedAt: new Date(), displayPublicly: !!b.displayPublicly } });
        await this.audit.record({ event: 'AUTHORIZATION_VERIFIED', ...this.audit.fromAuth(a, m), resource: 'regulatory_authorization', resourceId: id, action: 'UPDATE', details: { displayPublicly: !!b.displayPublicly } });
        return r;
    }
};
exports.RegulatoryController = RegulatoryController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/geo'),
    __param(0, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "geo", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/countries'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "availability", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/countries/:code'),
    __param(0, (0, common_1.Param)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], RegulatoryController.prototype, "country", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/company'),
    __param(0, (0, common_1.Query)('country')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "company", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/meta/countries'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "meta", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:read'),
    (0, common_1.Get)('admin/countries'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], RegulatoryController.prototype, "adminCountries", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:read'),
    (0, common_1.Get)('admin/compliance-matrix'),
    __param(0, (0, common_1.Query)('country')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "matrix", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Put)('admin/compliance-matrix/:country/:region/:category'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('country')),
    __param(1, (0, common_1.Param)('region')),
    __param(2, (0, common_1.Param)('category')),
    __param(3, (0, common_1.Body)()),
    __param(4, (0, decorators_1.Auth)()),
    __param(5, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "upsert", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Put)('admin/compliance-matrix/:country/:region'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('country')),
    __param(1, (0, common_1.Param)('region')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, decorators_1.Auth)()),
    __param(4, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "upsertMany", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Post)('admin/compliance-matrix/:id/submit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "submit", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:approve_activation'),
    (0, common_1.Post)('admin/compliance-matrix/:id/activate'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "activate", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Post)('admin/compliance-matrix/:id/disable'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "disable", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:read'),
    (0, common_1.Get)('admin/compliance-matrix/reviews-due'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "due", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:read'),
    (0, common_1.Get)('admin/legal-entities'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RegulatoryController.prototype, "entities", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Post)('admin/legal-entities'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], RegulatoryController.prototype, "createEntity", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:write'),
    (0, common_1.Post)('admin/legal-entities/:id/authorizations'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], RegulatoryController.prototype, "addAuth", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('country:approve_activation'),
    (0, common_1.Post)('admin/authorizations/:id/verify'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], RegulatoryController.prototype, "verifyAuth", null);
exports.RegulatoryController = RegulatoryController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [compliance_service_1.ComplianceService, prisma_service_1.PrismaService, audit_service_1.AuditService, agreements_service_1.AgreementsService])
], RegulatoryController);
//# sourceMappingURL=regulatory.controller.js.map