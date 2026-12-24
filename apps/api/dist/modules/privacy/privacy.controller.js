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
exports.PrivacyController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const privacy_service_1 = require("./privacy.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
let PrivacyController = class PrivacyController {
    svc;
    prisma;
    constructor(svc, prisma) {
        this.svc = svc;
        this.prisma = prisma;
    }
    notice(c, l = 'en') { return this.svc.latestNotice((c ?? '').toUpperCase(), l); }
    consents(a) { return this.svc.myConsents(a.customerId); }
    set(b, a, m) { return this.svc.setConsent(a.customerId, m, b); }
    mine(a) { return this.svc.myDsrs(a.customerId); }
    submit(b, a) { return this.svc.submitDsr(a.customerId, b); }
    queue(o) { return this.svc.dsrQueue(o === 'true'); }
    handle(id, b, a, m) { return this.svc.handleDsr(a, m, id, b).then(() => ({ ok: true })); }
    holds() { return this.svc.holds(); }
    hold(b, a, m) { return this.svc.placeHold(a, m, b); }
    release(id, a, m) { return this.svc.releaseHold(a, m, id); }
    breaches() { return this.svc.breaches(); }
    report(b, a, m) { return this.svc.reportBreach(a, m, b); }
    upd(id, b, a) { return this.svc.updateBreach(a, id, b); }
    transfers() { return this.svc.transfers(); }
    addT(b, a) { return this.svc.addTransfer(a, b); }
    retention() { return this.svc.retentionPolicies(); }
    setRet(b, a) { return this.svc.upsertRetention(a, b); }
    async notice2(b, a) {
        const last = await this.prisma.privacyNotice.findFirst({ where: { country: b.country, language: b.language }, orderBy: { version: 'desc' } });
        return this.prisma.privacyNotice.create({ data: { ...b, version: (last?.version ?? 0) + 1 } });
    }
    async approveNotice(id, a) { return this.prisma.privacyNotice.update({ where: { id }, data: { status: 'APPROVED', approvedBy: a.user.id, effectiveFrom: new Date() } }); }
};
exports.PrivacyController = PrivacyController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('public/privacy-notice'),
    __param(0, (0, common_1.Query)('country')),
    __param(1, (0, common_1.Query)('lang')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "notice", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/consents'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "consents", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/consents'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.ConsentSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "set", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/privacy/requests'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "mine", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/privacy/requests'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.DsrSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "submit", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:read'),
    (0, common_1.Get)('admin/privacy/requests'),
    __param(0, (0, common_1.Query)('overdue')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "queue", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:manage_dsr'),
    (0, common_1.Post)('admin/privacy/requests/:id/handle'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "handle", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:read'),
    (0, common_1.Get)('admin/privacy/holds'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "holds", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:legal_hold'),
    (0, common_1.Post)('admin/privacy/holds'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "hold", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:legal_hold'),
    (0, common_1.Post)('admin/privacy/holds/:id/release'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "release", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:read'),
    (0, common_1.Get)('admin/privacy/breaches'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "breaches", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:breach_manage'),
    (0, common_1.Post)('admin/privacy/breaches'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "report", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:breach_manage'),
    (0, common_1.Put)('admin/privacy/breaches/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "upd", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:read'),
    (0, common_1.Get)('admin/privacy/transfers'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "transfers", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:manage_dsr'),
    (0, common_1.Post)('admin/privacy/transfers'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "addT", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:read'),
    (0, common_1.Get)('admin/privacy/retention'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "retention", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:manage_dsr'),
    (0, common_1.Put)('admin/privacy/retention'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PrivacyController.prototype, "setRet", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('privacy:manage_dsr'),
    (0, common_1.Post)('admin/privacy/notices'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], PrivacyController.prototype, "notice2", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:approve'),
    (0, common_1.Post)('admin/privacy/notices/:id/approve'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PrivacyController.prototype, "approveNotice", null);
exports.PrivacyController = PrivacyController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [privacy_service_1.PrivacyService, prisma_service_1.PrismaService])
], PrivacyController);
//# sourceMappingURL=privacy.controller.js.map