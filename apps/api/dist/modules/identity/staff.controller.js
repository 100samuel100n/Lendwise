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
exports.StaffController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const zod_1 = require("zod");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const staff_service_1 = require("./staff.service");
const auth_guard_1 = require("../authentication/auth.guard");
const BreakGlass = zod_1.z.object({ reason: zod_1.z.string().min(20).max(500), incidentRef: zod_1.z.string().min(3).max(60), permissions: zod_1.z.array(zod_1.z.string()).min(1).max(8) });
let StaffController = class StaffController {
    staff;
    constructor(staff) {
        this.staff = staff;
    }
    list(q) { return this.staff.list(q); }
    create(b, a, m) { return this.staff.create(a, b, m); }
    grant(id, b, a, m) { return this.staff.grantRole(a, id, b.role, m); }
    revoke(id, role, a, m) { return this.staff.revokeRole(a, id, role, m).then(() => ({ ok: true })); }
    scope(id, b, a, m) { return this.staff.updateScope(a, id, b, m).then(() => ({ ok: true })); }
    offboard(id, b, a, m) { return this.staff.offboard(a, id, b.reason ?? 'offboarding', m).then(() => ({ ok: true })); }
    start(b, a, m) {
        return this.staff.startBreakGlass(a, { ...b, permissions: b.permissions.filter((p) => auth_guard_1.BREAK_GLASS_ALLOWED.includes(p)) }, m);
    }
    end(id, a) { return this.staff.endBreakGlass(a, id).then(() => ({ ok: true })); }
    bgList() { return this.staff.breakGlassSessions(); }
    bgReview(id, b, a, m) { return this.staff.reviewBreakGlass(a, id, b.outcome, m).then(() => ({ ok: true })); }
    reviews() { return this.staff.accessReviews(); }
    startReview(b, a) { return this.staff.startAccessReview(a, b.name, b.dueInDays ?? 14); }
    decide(id, b, a) { return this.staff.decideReviewItem(a, id, b.decision, b.comment).then(() => ({ ok: true })); }
};
exports.StaffController = StaffController;
__decorate([
    (0, common_1.Get)('staff'),
    (0, decorators_1.Permissions)('iam:read'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('staff'),
    (0, decorators_1.Permissions)('iam:manage_users'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.StaffCreateSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('staff/:id/roles'),
    (0, decorators_1.Permissions)('iam:manage_roles'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "grant", null);
__decorate([
    (0, common_1.Delete)('staff/:id/roles/:role'),
    (0, decorators_1.Permissions)('iam:manage_roles'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('role')),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "revoke", null);
__decorate([
    (0, common_1.Put)('staff/:id/scope'),
    (0, decorators_1.Permissions)('iam:manage_users'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "scope", null);
__decorate([
    (0, common_1.Post)('staff/:id/offboard'),
    (0, decorators_1.Permissions)('iam:offboard'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "offboard", null);
__decorate([
    (0, common_1.Post)('break-glass'),
    (0, decorators_1.StepUp)(120),
    __param(0, (0, common_1.Body)((0, http_1.z$)(BreakGlass))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "start", null);
__decorate([
    (0, common_1.Post)('break-glass/:id/end'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "end", null);
__decorate([
    (0, common_1.Get)('break-glass'),
    (0, decorators_1.Permissions)('iam:break_glass_review'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "bgList", null);
__decorate([
    (0, common_1.Post)('break-glass/:id/review'),
    (0, decorators_1.Permissions)('iam:break_glass_review'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "bgReview", null);
__decorate([
    (0, common_1.Get)('access-reviews'),
    (0, decorators_1.Permissions)('iam:review_access'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "reviews", null);
__decorate([
    (0, common_1.Post)('access-reviews'),
    (0, decorators_1.Permissions)('iam:review_access'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "startReview", null);
__decorate([
    (0, common_1.Post)('access-reviews/items/:id'),
    (0, decorators_1.Permissions)('iam:review_access'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], StaffController.prototype, "decide", null);
exports.StaffController = StaffController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/iam'),
    __metadata("design:paramtypes", [staff_service_1.StaffService])
], StaffController);
//# sourceMappingURL=staff.controller.js.map