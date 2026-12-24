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
exports.AccountingController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const ledger_service_1 = require("./ledger.service");
let AccountingController = class AccountingController {
    ledger;
    constructor(ledger) {
        this.ledger = ledger;
    }
    tb(e, asOf) { return this.ledger.trialBalance(e, asOf); }
    entries(q) { const p = (0, http_1.pageParams)(q); return this.ledger.entries({ loanId: q.loanId, take: p.take, skip: p.skip }); }
    reconcile(id) { return this.ledger.reconcileLoan(id); }
};
exports.AccountingController = AccountingController;
__decorate([
    (0, common_1.Get)('trial-balance'),
    (0, decorators_1.Permissions)('ledger:read'),
    __param(0, (0, common_1.Query)('entity')),
    __param(1, (0, common_1.Query)('asOf')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AccountingController.prototype, "tb", null);
__decorate([
    (0, common_1.Get)('entries'),
    (0, decorators_1.Permissions)('ledger:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AccountingController.prototype, "entries", null);
__decorate([
    (0, common_1.Get)('loans/:id/reconcile'),
    (0, decorators_1.Permissions)('ledger:read'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AccountingController.prototype, "reconcile", null);
exports.AccountingController = AccountingController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/ledger'),
    __metadata("design:paramtypes", [ledger_service_1.LedgerService])
], AccountingController);
//# sourceMappingURL=accounting.controller.js.map