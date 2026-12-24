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
exports.CustomersController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const zod_1 = require("zod");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const customers_service_1 = require("./customers.service");
const BankSchema = zod_1.z.object({ holderName: zod_1.z.string().min(2).max(120), country: zod_1.z.string().length(2), currency: zod_1.z.string().length(3), accountIdentifier: zod_1.z.string().min(5).max(40), routing: zod_1.z.string().max(20).optional(), bankName: zod_1.z.string().max(100).optional(), email: zod_1.z.string().email().max(160).optional() });
const BusinessSchema = zod_1.z.object({ legalName: zod_1.z.string().min(2).max(200), tradingName: zod_1.z.string().max(200).optional(), registrationNumber: zod_1.z.string().min(2).max(40), country: zod_1.z.string().length(2), region: zod_1.z.string().max(8).optional(), legalForm: zod_1.z.string().max(60).optional(), incorporationDate: zod_1.z.string().optional(), industry: zod_1.z.string().max(100).optional(), address: zod_1.z.any().optional() });
const MemberSchema = zod_1.z.object({ email: zod_1.z.string().email(), role: zod_1.z.enum(['DIRECTOR', 'BENEFICIAL_OWNER', 'AUTHORISED_REPRESENTATIVE', 'COMPANY_SECRETARY', 'ACCOUNTANT']), ownershipPct: zod_1.z.number().min(0).max(100).optional(), isControlPerson: zod_1.z.boolean().optional() });
let CustomersController = class CustomersController {
    svc;
    constructor(svc) {
        this.svc = svc;
    }
    // ---------------- customer self-service ----------------
    profile(a) { return this.svc.profile(a.customerId); }
    update(b, a, m) { return this.svc.updateProfile(a, m, a.customerId, b); }
    banks(a) { return this.svc.listBankAccounts(a.customerId); }
    addBank(b, a, m) { return this.svc.addBankAccount(a, m, a.customerId, b); }
    rmBank(id, a, m) { return this.svc.removeBankAccount(a, m, a.customerId, id).then(() => ({ ok: true })); }
    biz(a) { return this.svc.myBusinesses(a.customerId); }
    createBiz(b, a, m) { return this.svc.createBusiness(a, m, a.customerId, b); }
    member(id, b, a) { return this.svc.addBusinessMember(a, id, b); }
    // ---------------- staff ----------------
    search(q, a) { return this.svc.search(a, q ?? '', 25); }
    view(id, a, m) { return this.svc.staffView(a, m, id); }
    reveal(id, rid, b, a, m) { return this.svc.revealIdentifier(a, m, id, rid, b.reason, b.note); }
    vuln(id, b, a, m) {
        if (b.active && !b.category)
            throw new http_1.DomainError('CATEGORY_REQUIRED', 'Choose a category (do not record medical detail)', 422);
        return this.svc.setVulnerability(a, m, id, b).then(() => ({ ok: true }));
    }
};
exports.CustomersController = CustomersController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/profile'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "profile", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Put)('me/profile'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.PersonalProfileSchema.partial()))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "update", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/bank-accounts'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "banks", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/bank-accounts'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(BankSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "addBank", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Delete)('me/bank-accounts/:id'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "rmBank", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/businesses'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "biz", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/businesses'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(BusinessSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "createBiz", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/businesses/:id/members'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(MemberSchema))),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "member", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('customer:read'),
    (0, common_1.Get)('admin/customers'),
    __param(0, (0, common_1.Query)('q')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "search", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('customer:read'),
    (0, common_1.Get)('admin/customers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "view", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('identifier:reveal'),
    (0, common_1.Post)('admin/customers/:id/identity/:recordId/reveal'),
    (0, decorators_1.StepUp)(120),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('recordId')),
    __param(2, (0, common_1.Body)((0, http_1.z$)(shared_1.RevealSchema))),
    __param(3, (0, decorators_1.Auth)()),
    __param(4, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "reveal", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('customer:update'),
    (0, common_1.Post)('admin/customers/:id/vulnerability'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "vuln", null);
exports.CustomersController = CustomersController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [customers_service_1.CustomersService])
], CustomersController);
//# sourceMappingURL=customers.controller.js.map