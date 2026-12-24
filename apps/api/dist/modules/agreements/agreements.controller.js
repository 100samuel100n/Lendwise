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
exports.AgreementsController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const agreements_service_1 = require("./agreements.service");
let AgreementsController = class AgreementsController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    // customer
    mine(a) { return this.svc.customerDocuments(a.customerId); }
    one(id, a) { return this.svc.contentFor(a, id); }
    ack(id, a) { return this.svc.markPresented(a, id).then(() => ({ ok: true })); }
    sign(id, b, a, m) {
        return this.svc.sign(a, m, { generatedDocumentId: id, method: b.method ?? 'CLICKWRAP_STEP_UP', consentIds: b.consentIds }).then((s) => ({ signatureId: s.id, signedAt: s.signedAt }));
    }
    // staff — template governance
    list(q) { return this.svc.listTemplates(q); }
    get(id) { return this.svc.getTemplate(id); }
    draft(b, a, m) { return this.svc.saveDraft(a, m, b); }
    approve(id, b, a, m) { return this.svc.approve(a, m, id, b.legalReviewRef); }
    preview(id, b) { return this.svc.preview(id, b.vars ?? {}); }
};
exports.AgreementsController = AgreementsController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/agreements'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "mine", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/agreements/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "one", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/agreements/:id/acknowledge'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "ack", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/agreements/:id/sign'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "sign", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Get)('admin/templates'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "list", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Get)('admin/templates/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "get", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:write'),
    (0, common_1.Post)('admin/templates'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "draft", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:approve'),
    (0, common_1.Post)('admin/templates/:id/approve'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "approve", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Post)('admin/templates/:id/preview'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AgreementsController.prototype, "preview", null);
exports.AgreementsController = AgreementsController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [agreements_service_1.AgreementsService])
], AgreementsController);
//# sourceMappingURL=agreements.controller.js.map