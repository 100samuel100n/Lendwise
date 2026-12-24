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
exports.RiskController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const models_service_1 = require("./models.service");
const fraud_service_1 = require("./fraud.service");
let RiskController = class RiskController {
    models;
    fraud;
    constructor(models, fraud) {
        this.models = models;
        this.fraud = fraud;
    }
    list(q) { return this.models.list(q); }
    defaults() { return this.models.defaults(); }
    create(b, a, m) { return this.models.create(a, m, b); }
    validate(id, b, a, m) { return this.models.validate(a, m, id, b).then(() => ({ ok: true })); }
    approve(id, a, m) { return this.models.approve(a, m, id).then(() => ({ ok: true })); }
    suspend(id, b, a, m) { return this.models.suspend(a, m, id, b.reason).then(() => ({ ok: true })); }
    alerts(q) { const p = (0, http_1.pageParams)(q); return this.fraud.alerts({ status: q.status, take: p.take, skip: p.skip }); }
    resolve(id, b, a, m) { return this.fraud.resolve(a, m, id, b.outcome, b.note ?? '').then(() => ({ ok: true })); }
};
exports.RiskController = RiskController;
__decorate([
    (0, common_1.Get)('models'),
    (0, decorators_1.Permissions)('system:models'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('models/defaults'),
    (0, decorators_1.Permissions)('system:models'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "defaults", null);
__decorate([
    (0, common_1.Post)('models'),
    (0, decorators_1.Permissions)('risk:manage_models'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('models/:id/validate'),
    (0, decorators_1.Permissions)('risk:manage_models'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "validate", null);
__decorate([
    (0, common_1.Post)('models/:id/approve'),
    (0, decorators_1.Permissions)('risk:manage_models'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)('models/:id/suspend'),
    (0, decorators_1.Permissions)('risk:manage_models'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "suspend", null);
__decorate([
    (0, common_1.Get)('fraud/alerts'),
    (0, decorators_1.Permissions)('fraud:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "alerts", null);
__decorate([
    (0, common_1.Post)('fraud/alerts/:id/resolve'),
    (0, decorators_1.Permissions)('fraud:decide'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], RiskController.prototype, "resolve", null);
exports.RiskController = RiskController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin'),
    __metadata("design:paramtypes", [models_service_1.ModelsService, fraud_service_1.FraudService])
], RiskController);
//# sourceMappingURL=risk.controller.js.map