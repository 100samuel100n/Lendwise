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
exports.UnderwritingController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const underwriting_service_1 = require("./underwriting.service");
const affordability_service_1 = require("../credit-assessment/affordability.service");
const credit_service_1 = require("../credit-assessment/credit.service");
let UnderwritingController = class UnderwritingController {
    svc;
    afford;
    credit;
    constructor(svc, afford, credit) {
        this.svc = svc;
        this.afford = afford;
        this.credit = credit;
    }
    queue(a, q) { const p = (0, http_1.pageParams)(q); return this.svc.queue(a, { status: q.status, mine: q.mine === 'true', take: p.take, skip: p.skip }); }
    view(id, a, m) { return this.svc.caseView(a, m, id); }
    assign(id, a, m) { return this.svc.assign(a, m, id).then(() => ({ ok: true })); }
    note(id, b, a) { return this.svc.addNote(a, id, b.body); }
    info(id, b, a, m) { return this.svc.requestInfo(a, m, id, b.items, b.dueDays).then(() => ({ ok: true })); }
    decide(id, b, a, m) { return this.svc.decide(a, m, id, b); }
    reassess(id, b) { return this.afford.assess(id, b).then((r) => r.result); }
    pull(id, a) { return this.credit.pull(id, a.user.id).then((r) => r.summary); }
};
exports.UnderwritingController = UnderwritingController;
__decorate([
    (0, common_1.Get)('queue'),
    (0, decorators_1.Permissions)('underwriting:read'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "queue", null);
__decorate([
    (0, common_1.Get)('applications/:id'),
    (0, decorators_1.Permissions)('application:read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "view", null);
__decorate([
    (0, common_1.Post)('applications/:id/assign'),
    (0, decorators_1.Permissions)('application:assign'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "assign", null);
__decorate([
    (0, common_1.Post)('applications/:id/notes'),
    (0, decorators_1.Permissions)('application:note'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "note", null);
__decorate([
    (0, common_1.Post)('applications/:id/request-info'),
    (0, decorators_1.Permissions)('application:request_info'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "info", null);
__decorate([
    (0, common_1.Post)('applications/:id/decision'),
    (0, decorators_1.Permissions)('underwriting:decide'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(shared_1.DecisionSchema))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "decide", null);
__decorate([
    (0, common_1.Post)('applications/:id/reassess-affordability'),
    (0, decorators_1.Permissions)('underwriting:read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "reassess", null);
__decorate([
    (0, common_1.Post)('applications/:id/credit-report'),
    (0, decorators_1.Permissions)('credit:run'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], UnderwritingController.prototype, "pull", null);
exports.UnderwritingController = UnderwritingController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/underwriting'),
    __metadata("design:paramtypes", [underwriting_service_1.UnderwritingService, affordability_service_1.AffordabilityService, credit_service_1.CreditService])
], UnderwritingController);
//# sourceMappingURL=underwriting.controller.js.map