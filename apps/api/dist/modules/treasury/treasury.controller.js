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
exports.TreasuryController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const treasury_service_1 = require("./treasury.service");
let TreasuryController = class TreasuryController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    sources() { return this.svc.listSources(); }
    create(b, a, m) { return this.svc.createSource(a, m, b); }
    liquidity() { return this.svc.liquidity(); }
    accounts() { return this.svc.listAccounts(); }
    add(b, a, m) { return this.svc.addAccount(a, m, b); }
    import(id, b, a, m) { return this.svc.importStatement(a, m, id, b.lines ?? []); }
    run(id, a, m) { return this.svc.reconcile(a, m, id); }
    exceptions(acct) { return this.svc.exceptions(acct); }
};
exports.TreasuryController = TreasuryController;
__decorate([
    (0, common_1.Get)('funding-sources'),
    (0, decorators_1.Permissions)('treasury:read'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "sources", null);
__decorate([
    (0, common_1.Post)('funding-sources'),
    (0, decorators_1.Permissions)('treasury:manage'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('liquidity'),
    (0, decorators_1.Permissions)('treasury:read'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "liquidity", null);
__decorate([
    (0, common_1.Get)('accounts'),
    (0, decorators_1.Permissions)('treasury:read'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "accounts", null);
__decorate([
    (0, common_1.Post)('accounts'),
    (0, decorators_1.Permissions)('treasury:manage'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "add", null);
__decorate([
    (0, common_1.Post)('accounts/:id/statement'),
    (0, decorators_1.Permissions)('reconciliation:run'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "import", null);
__decorate([
    (0, common_1.Post)('accounts/:id/reconcile'),
    (0, decorators_1.Permissions)('reconciliation:run'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "run", null);
__decorate([
    (0, common_1.Get)('exceptions'),
    (0, decorators_1.Permissions)('reconciliation:run'),
    __param(0, (0, common_1.Query)('account')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TreasuryController.prototype, "exceptions", null);
exports.TreasuryController = TreasuryController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/treasury'),
    __metadata("design:paramtypes", [treasury_service_1.TreasuryService])
], TreasuryController);
//# sourceMappingURL=treasury.controller.js.map