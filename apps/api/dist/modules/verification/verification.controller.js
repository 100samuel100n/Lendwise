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
exports.VerificationController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const verification_service_1 = require("./verification.service");
let VerificationController = class VerificationController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    queue(q) { const p = (0, http_1.pageParams)(q); return this.svc.queue({ status: q.status, type: q.type, take: p.take, skip: p.skip }); }
    detail(id, a, m) { return this.svc.detail(a, m, id); }
    decide(id, b, a, m) { return this.svc.decide(a, m, id, b.decision, b.notes ?? '').then(() => ({ ok: true })); }
    address(id, b, a, m) { return this.svc.decideAddress(a, m, id, b.decision, b.notes ?? '').then(() => ({ ok: true })); }
};
exports.VerificationController = VerificationController;
__decorate([
    (0, common_1.Get)('queue'),
    (0, decorators_1.Permissions)('verification:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], VerificationController.prototype, "queue", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, decorators_1.Permissions)('verification:read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], VerificationController.prototype, "detail", null);
__decorate([
    (0, common_1.Post)(':id/decision'),
    (0, decorators_1.Permissions)('verification:decide'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], VerificationController.prototype, "decide", null);
__decorate([
    (0, common_1.Post)('address/:customerId'),
    (0, decorators_1.Permissions)('verification:decide'),
    __param(0, (0, common_1.Param)('customerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], VerificationController.prototype, "address", null);
exports.VerificationController = VerificationController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/verification'),
    __metadata("design:paramtypes", [verification_service_1.VerificationService])
], VerificationController);
//# sourceMappingURL=verification.controller.js.map