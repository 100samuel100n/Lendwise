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
exports.ReportingController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const reporting_service_1 = require("./reporting.service");
let ReportingController = class ReportingController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    overview(a, c) { return this.svc.overview(a, c ?? 'USD'); }
    portfolio(a, country) { return this.svc.portfolio(a, { country }); }
    stress(b, a, m) { return this.svc.stressTest(a, m, b); }
    runs() { return this.svc.stressRuns(); }
    defs() { return this.svc.definitions(); }
    regRuns() { return this.svc.runs(); }
    gen(b, a, m) { return this.svc.generate(a, m, b); }
};
exports.ReportingController = ReportingController;
__decorate([
    (0, common_1.Get)('overview'),
    (0, decorators_1.Permissions)('report:read'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)('currency')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "overview", null);
__decorate([
    (0, common_1.Get)('portfolio'),
    (0, decorators_1.Permissions)('report:read'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)('country')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "portfolio", null);
__decorate([
    (0, common_1.Post)('stress-tests'),
    (0, decorators_1.Permissions)('report:stress_test'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "stress", null);
__decorate([
    (0, common_1.Get)('stress-tests'),
    (0, decorators_1.Permissions)('report:stress_test'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "runs", null);
__decorate([
    (0, common_1.Get)('regulatory/definitions'),
    (0, decorators_1.Permissions)('report:regulatory'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "defs", null);
__decorate([
    (0, common_1.Get)('regulatory/runs'),
    (0, decorators_1.Permissions)('report:regulatory'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "regRuns", null);
__decorate([
    (0, common_1.Post)('regulatory/generate'),
    (0, decorators_1.Permissions)('report:regulatory'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ReportingController.prototype, "gen", null);
exports.ReportingController = ReportingController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/reports'),
    __metadata("design:paramtypes", [reporting_service_1.ReportingService])
], ReportingController);
//# sourceMappingURL=reporting.controller.js.map