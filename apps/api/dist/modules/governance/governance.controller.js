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
exports.GovernanceController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const http_1 = require("../../common/http");
/** Operational-governance registers: vendors / third-party risk, regulatory change, business-continuity tests, delegation of authority, system settings, FX rates. */
let GovernanceController = class GovernanceController {
    prisma;
    audit;
    constructor(prisma, audit) {
        this.prisma = prisma;
        this.audit = audit;
    }
    vendors() { return this.prisma.vendor.findMany({ orderBy: { name: 'asc' } }); }
    async addVendor(b, a, m) {
        const v = await this.prisma.vendor.create({ data: { name: b.name, service: b.service, riskTier: b.riskTier ?? 2, dataAccess: b.dataAccess ?? [], countries: b.countries ?? [], contractRef: b.contractRef, contractExpiry: b.contractExpiry ? new Date(b.contractExpiry) : null, dpaSigned: !!b.dpaSigned, certifications: b.certifications ?? [], lastDueDiligenceAt: b.lastDueDiligenceAt ? new Date(b.lastDueDiligenceAt) : null, nextReviewDue: b.nextReviewDue ? new Date(b.nextReviewDue) : null, ownerId: a.user.id } });
        await this.audit.record({ event: 'VENDOR_ADDED', ...this.audit.fromAuth(a, m), resource: 'vendor', resourceId: v.id, action: 'CREATE' });
        return v;
    }
    updVendor(id, b) { return this.prisma.vendor.update({ where: { id }, data: { ...b, contractExpiry: b.contractExpiry ? new Date(b.contractExpiry) : undefined, nextReviewDue: b.nextReviewDue ? new Date(b.nextReviewDue) : undefined, lastDueDiligenceAt: b.lastDueDiligenceAt ? new Date(b.lastDueDiligenceAt) : undefined } }); }
    due() { return this.prisma.vendor.findMany({ where: { OR: [{ nextReviewDue: { lt: new Date(Date.now() + 60 * 86_400_000) } }, { contractExpiry: { lt: new Date(Date.now() + 90 * 86_400_000) } }, { dpaSigned: false, dataAccess: { isEmpty: false } }] } }); }
    changes() { return this.prisma.regulatoryChange.findMany({ orderBy: { createdAt: 'desc' } }); }
    addChange(b, a) { return this.prisma.regulatoryChange.create({ data: { title: b.title, country: b.country, source: b.source, summary: b.summary, categories: b.categories ?? [], dueDate: b.dueDate ? new Date(b.dueDate) : null, linkedProfileIds: b.linkedProfileIds ?? [], ownerId: a.user.id, createdBy: a.user.id } }); }
    updChange(id, b) { return this.prisma.regulatoryChange.update({ where: { id }, data: { status: b.status, outcome: b.outcome, ownerId: b.ownerId, dueDate: b.dueDate ? new Date(b.dueDate) : undefined } }); }
    tests() { return this.prisma.continuityTest.findMany({ orderBy: { runAt: 'desc' } }); }
    addTest(b, a) { return this.prisma.continuityTest.create({ data: { kind: b.kind, scenario: b.scenario, runAt: new Date(b.runAt), rtoTargetMin: b.rtoTargetMin, rtoActualMin: b.rtoActualMin, rpoTargetMin: b.rpoTargetMin, rpoActualMin: b.rpoActualMin, outcome: b.outcome, findings: b.findings, ownerId: a.user.id } }); }
    rules() { return this.prisma.delegationRule.findMany({ orderBy: [{ productCategory: 'asc' }, { maxAmountMinor: 'asc' }] }).then((r) => r.map((x) => ({ ...x, maxAmountMinor: Number(x.maxAmountMinor) }))); }
    async addRule(b, a, m) {
        if (!b.policyRef)
            throw new http_1.DomainError('POLICY_REF_REQUIRED', 'Reference the approved credit-policy document', 422);
        const r = await this.prisma.delegationRule.create({ data: { role: b.role, productCategory: b.productCategory, country: b.country, currency: b.currency, maxAmountMinor: BigInt(b.maxAmountMinor), policyRef: b.policyRef, approvedBy: a.user.id } });
        await this.audit.record({ event: 'DELEGATION_RULE_ADDED', ...this.audit.fromAuth(a, m), resource: 'delegation_rule', resourceId: r.id, action: 'CREATE', details: { role: b.role, max: b.maxAmountMinor } });
        return { ...r, maxAmountMinor: b.maxAmountMinor };
    }
    delRule(id) { return this.prisma.delegationRule.update({ where: { id }, data: { active: false } }); }
    settings() { return this.prisma.systemSetting.findMany(); }
    async setSetting(key, b, a, m) {
        const s = await this.prisma.systemSetting.upsert({ where: { key }, update: { value: b.value, version: { increment: 1 }, updatedBy: a.user.id }, create: { key, value: b.value, updatedBy: a.user.id } });
        await this.audit.record({ event: 'SETTING_CHANGED', ...this.audit.fromAuth(a, m), resource: 'system_setting', resourceId: key, action: 'UPDATE' });
        return s;
    }
    fx(b) { return this.prisma.exchangeRate.upsert({ where: { base_quote_asOf: { base: b.base, quote: b.quote, asOf: new Date(b.asOf) } }, update: { rate: b.rate, source: b.source }, create: { base: b.base, quote: b.quote, rate: b.rate, asOf: new Date(b.asOf), source: b.source } }); }
};
exports.GovernanceController = GovernanceController;
__decorate([
    (0, common_1.Get)('vendors'),
    (0, decorators_1.Permissions)('system:vendor'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "vendors", null);
__decorate([
    (0, common_1.Post)('vendors'),
    (0, decorators_1.Permissions)('system:vendor'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GovernanceController.prototype, "addVendor", null);
__decorate([
    (0, common_1.Put)('vendors/:id'),
    (0, decorators_1.Permissions)('system:vendor'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "updVendor", null);
__decorate([
    (0, common_1.Get)('vendors/due'),
    (0, decorators_1.Permissions)('system:vendor'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "due", null);
__decorate([
    (0, common_1.Get)('regulatory-changes'),
    (0, decorators_1.Permissions)('system:regulatory_change'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "changes", null);
__decorate([
    (0, common_1.Post)('regulatory-changes'),
    (0, decorators_1.Permissions)('system:regulatory_change'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "addChange", null);
__decorate([
    (0, common_1.Put)('regulatory-changes/:id'),
    (0, decorators_1.Permissions)('system:regulatory_change'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "updChange", null);
__decorate([
    (0, common_1.Get)('continuity-tests'),
    (0, decorators_1.Permissions)('system:continuity'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "tests", null);
__decorate([
    (0, common_1.Post)('continuity-tests'),
    (0, decorators_1.Permissions)('system:continuity'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "addTest", null);
__decorate([
    (0, common_1.Get)('delegation-rules'),
    (0, decorators_1.Permissions)('system:config'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "rules", null);
__decorate([
    (0, common_1.Post)('delegation-rules'),
    (0, decorators_1.Permissions)('system:config'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GovernanceController.prototype, "addRule", null);
__decorate([
    (0, common_1.Delete)('delegation-rules/:id'),
    (0, decorators_1.Permissions)('system:config'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "delRule", null);
__decorate([
    (0, common_1.Get)('settings'),
    (0, decorators_1.Permissions)('system:config'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "settings", null);
__decorate([
    (0, common_1.Put)('settings/:key'),
    (0, decorators_1.Permissions)('system:config'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('key')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], GovernanceController.prototype, "setSetting", null);
__decorate([
    (0, common_1.Post)('exchange-rates'),
    (0, decorators_1.Permissions)('treasury:manage'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GovernanceController.prototype, "fx", null);
exports.GovernanceController = GovernanceController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/governance'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService])
], GovernanceController);
//# sourceMappingURL=governance.controller.js.map