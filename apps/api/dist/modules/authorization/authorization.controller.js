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
exports.AuthorizationController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const two_person_service_1 = require("./two-person.service");
const APPROVER_PERMISSION = {
    IDENTIFIER_REVEAL: 'identifier:reveal', BANK_DETAILS_CHANGE: 'treasury:manage', HIGH_VALUE_DISBURSEMENT: 'disbursement:high_value_authorize',
    LOAN_BALANCE_ADJUSTMENT: 'loan:adjust_balance', LOAN_TERMS_MODIFICATION: 'loan:modify_terms', SENSITIVE_EXPORT: 'report:export_sensitive',
    PRIVILEGED_ROLE_GRANT: 'iam:manage_roles', MARKET_ACTIVATION: 'country:approve_activation', PRODUCT_ACTIVATION: 'product:approve', LEGAL_HOLD_RELEASE: 'privacy:legal_hold',
};
let AuthorizationController = class AuthorizationController {
    twoPerson;
    constructor(twoPerson) {
        this.twoPerson = twoPerson;
    }
    pending(auth) {
        // Only requests the caller could actually approve are shown
        return this.twoPerson.pending(auth.user.id).then((rows) => rows.filter((r) => auth.permissions.has(APPROVER_PERMISSION[r.action])));
    }
    decide(id, body, auth) {
        return this.twoPerson.pending(auth.user.id).then(async (rows) => {
            const r = rows.find((x) => x.id === id);
            const perm = APPROVER_PERMISSION[r?.action ?? ''] ?? 'iam:manage_roles';
            return this.twoPerson.decide(auth, id, body.approve, perm, body.comment);
        });
    }
    roles() {
        return Object.keys(shared_1.ROLE_PERMISSIONS).map((r) => ({ role: r, description: shared_1.ROLE_DESCRIPTIONS[r], permissions: shared_1.ROLE_PERMISSIONS[r] }));
    }
};
exports.AuthorizationController = AuthorizationController;
__decorate([
    (0, common_1.Get)('pending'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AuthorizationController.prototype, "pending", null);
__decorate([
    (0, common_1.Post)(':id/decision'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(shared_1.TwoPersonDecisionSchema))),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], AuthorizationController.prototype, "decide", null);
__decorate([
    (0, common_1.Get)('roles'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AuthorizationController.prototype, "roles", null);
exports.AuthorizationController = AuthorizationController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/approvals'),
    __metadata("design:paramtypes", [two_person_service_1.TwoPersonService])
], AuthorizationController);
//# sourceMappingURL=authorization.controller.js.map