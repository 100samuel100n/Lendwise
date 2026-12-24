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
exports.AmlController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const aml_service_1 = require("./aml.service");
const screening_service_1 = require("./screening.service");
let AmlController = class AmlController {
    aml;
    screening;
    constructor(aml, screening) {
        this.aml = aml;
        this.screening = screening;
    }
    alerts(q) { const p = (0, http_1.pageParams)(q); return this.screening.alerts({ status: q.status, listType: q.listType, take: p.take, skip: p.skip }); }
    resolve(id, b, a, m) { return this.screening.resolve(a, m, id, b.resolution, b.note ?? '').then(() => ({ ok: true })); }
    cases(q) { const p = (0, http_1.pageParams)(q); return this.aml.cases({ status: q.status, type: q.type, take: p.take, skip: p.skip }); }
    detail(id, a, m) { return this.aml.caseDetail(a, m, id); }
    open(b, a, m) { return this.aml.open(a, m, b); }
    event(id, b, a) { return this.aml.addEvent(a, id, b.kind ?? 'NOTE', b.detail); }
    escalate(id, b, a, m) { return this.aml.escalate(a, m, id, b.toUserId).then(() => ({ ok: true })); }
    close(id, b, a, m) { return this.aml.close(a, m, id, b.outcome ?? '').then(() => ({ ok: true })); }
    lists() { return this.screening.listSources(); }
    import(b, a, m) { return this.screening.importList(a, m, b); }
};
exports.AmlController = AmlController;
__decorate([
    (0, common_1.Get)('alerts'),
    (0, decorators_1.Permissions)('aml:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "alerts", null);
__decorate([
    (0, common_1.Post)('alerts/:id/resolve'),
    (0, decorators_1.Permissions)('aml:decide'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "resolve", null);
__decorate([
    (0, common_1.Get)('cases'),
    (0, decorators_1.Permissions)('compliance:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "cases", null);
__decorate([
    (0, common_1.Get)('cases/:id'),
    (0, decorators_1.Permissions)('compliance:read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "detail", null);
__decorate([
    (0, common_1.Post)('cases'),
    (0, decorators_1.Permissions)('compliance:case_manage'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "open", null);
__decorate([
    (0, common_1.Post)('cases/:id/events'),
    (0, decorators_1.Permissions)('compliance:case_manage'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "event", null);
__decorate([
    (0, common_1.Post)('cases/:id/escalate'),
    (0, decorators_1.Permissions)('aml:escalate'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "escalate", null);
__decorate([
    (0, common_1.Post)('cases/:id/close'),
    (0, decorators_1.Permissions)('aml:decide'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "close", null);
__decorate([
    (0, common_1.Get)('watchlists'),
    (0, decorators_1.Permissions)('compliance:read'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "lists", null);
__decorate([
    (0, common_1.Post)('watchlists/import'),
    (0, decorators_1.Permissions)('compliance:case_manage'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AmlController.prototype, "import", null);
exports.AmlController = AmlController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/aml'),
    __metadata("design:paramtypes", [aml_service_1.AmlService, screening_service_1.ScreeningService])
], AmlController);
//# sourceMappingURL=aml.controller.js.map