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
exports.OriginationController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const origination_service_1 = require("./origination.service");
let OriginationController = class OriginationController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    queue(status) { return this.svc.queue(status); }
    checks(id, a, m) { return this.svc.runChecks(a, m, id); }
    authorize(id, a, m) { return this.svc.authorize(a, m, id); }
    execute(id, a, m) { return this.svc.execute(a, m, id); }
    settle(id, b, a) { return this.svc.settle(a.user.id, id, b ?? {}); }
    fail(id, b, a, m) { return this.svc.fail(a, m, id, b.reason).then(() => ({ ok: true })); }
};
exports.OriginationController = OriginationController;
__decorate([
    (0, common_1.Get)(),
    (0, decorators_1.Permissions)('disbursement:read'),
    __param(0, (0, common_1.Query)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "queue", null);
__decorate([
    (0, common_1.Post)(':id/checks'),
    (0, decorators_1.Permissions)('disbursement:read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "checks", null);
__decorate([
    (0, common_1.Post)(':id/authorize'),
    (0, decorators_1.Permissions)('disbursement:authorize'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "authorize", null);
__decorate([
    (0, common_1.Post)(':id/execute'),
    (0, decorators_1.Permissions)('disbursement:execute'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "execute", null);
__decorate([
    (0, common_1.Post)(':id/settle'),
    (0, decorators_1.Permissions)('disbursement:execute'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "settle", null);
__decorate([
    (0, common_1.Post)(':id/fail'),
    (0, decorators_1.Permissions)('disbursement:execute'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], OriginationController.prototype, "fail", null);
exports.OriginationController = OriginationController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/disbursements'),
    __metadata("design:paramtypes", [origination_service_1.OriginationService])
], OriginationController);
//# sourceMappingURL=origination.controller.js.map