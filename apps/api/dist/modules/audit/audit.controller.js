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
exports.AuditController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const audit_service_1 = require("./audit.service");
const http_1 = require("../../common/http");
let AuditController = class AuditController {
    audit;
    constructor(audit) {
        this.audit = audit;
    }
    async events(q, auth, meta) {
        const p = (0, http_1.pageParams)(q);
        const out = await this.audit.search({ customerId: q.customerId, actorId: q.actorId, event: q.event, resource: q.resource, from: q.from, to: q.to, take: p.take, skip: p.skip });
        await this.audit.record({ event: 'AUDIT_LOG_QUERIED', ...this.audit.fromAuth(auth, meta), resource: 'audit_log', action: 'VIEW', details: { filters: Object.keys(q) } });
        return out;
    }
    verify(from, limit) {
        return this.audit.verifyChain(BigInt(from ?? 0), Math.min(Number(limit) || 5000, 50_000));
    }
};
exports.AuditController = AuditController;
__decorate([
    (0, common_1.Get)('events'),
    (0, decorators_1.Permissions)('audit:read'),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", Promise)
], AuditController.prototype, "events", null);
__decorate([
    (0, common_1.Get)('verify-chain'),
    (0, decorators_1.Permissions)('audit:verify'),
    __param(0, (0, common_1.Query)('from')),
    __param(1, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AuditController.prototype, "verify", null);
exports.AuditController = AuditController = __decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, common_1.Controller)('admin/audit'),
    __metadata("design:paramtypes", [audit_service_1.AuditService])
], AuditController);
//# sourceMappingURL=audit.controller.js.map