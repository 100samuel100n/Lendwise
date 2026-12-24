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
exports.DocumentController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const multer_1 = require("multer");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const document_service_1 = require("./document.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const redis_module_1 = require("../../infrastructure/redis/redis.module");
const upload = (0, platform_express_1.FileInterceptor)('file', { storage: (0, multer_1.memoryStorage)(), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });
let DocumentController = class DocumentController {
    docs;
    prisma;
    limiter;
    constructor(docs, prisma, limiter) {
        this.docs = docs;
        this.prisma = prisma;
        this.limiter = limiter;
    }
    // ---- customer
    async customerUpload(file, b, a, m) {
        const rl = await this.limiter.hit(`upload:${a.user.id}`, 150, 3600);
        if (!rl.allowed)
            throw new http_1.DomainError('RATE_LIMITED', 'Too many uploads. Please wait.', 429);
        if (b.applicationId) {
            const app = await this.prisma.application.findFirst({ where: { id: b.applicationId, customerId: a.customerId }, select: { country: true } });
            if (!app)
                throw new http_1.DomainError('NOT_FOUND', 'Application not found', 404);
            return this.docs.upload(a, m, { file, kind: b.kind, ownerCustomerId: a.customerId, applicationId: b.applicationId, country: app.country, replaces: b.replaces });
        }
        return this.docs.upload(a, m, { file, kind: b.kind, ownerCustomerId: a.customerId, country: a.user.country ?? 'XX', replaces: b.replaces });
    }
    myDocs(a, q) { return this.docs.list(a, { applicationId: q.applicationId, loanId: q.loanId }); }
    myUrl(id, a, m) { return this.docs.issueDownloadToken(a, m, id); }
    // ---- staff
    staffList(a, q) { return this.docs.list(a, { applicationId: q.applicationId, loanId: q.loanId, customerId: q.customerId }); }
    staffUrl(id, b, a, m) { return this.docs.issueDownloadToken(a, m, id, b.reason); }
    review(id, b, a, m) { return this.docs.review(a, m, id, !!b.accepted, b.reason ?? '').then(() => ({ ok: true })); }
    // ---- shared download endpoint (token + session + authorization all re-verified)
    async download(token, a, m, res) {
        const f = await this.docs.download(a, m, token);
        res.set({ 'Content-Type': f.mime, 'Content-Disposition': `attachment; filename="${f.filename}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store, max-age=0', 'Content-Security-Policy': "default-src 'none'; sandbox" });
        res.send(f.buffer);
    }
};
exports.DocumentController = DocumentController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/documents'),
    (0, common_1.UseInterceptors)(upload),
    __param(0, (0, common_1.UploadedFile)()),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentController.prototype, "customerUpload", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/documents'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentController.prototype, "myDocs", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/documents/:id/download-url'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentController.prototype, "myUrl", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('document:read'),
    (0, common_1.Get)('admin/documents'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentController.prototype, "staffList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('document:read'),
    (0, common_1.Post)('admin/documents/:id/download-url'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentController.prototype, "staffUrl", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('document:review'),
    (0, common_1.Post)('admin/documents/:id/review'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], DocumentController.prototype, "review", null);
__decorate([
    (0, common_1.Get)(['documents/download/:token', 'admin/documents/download/:token']),
    __param(0, (0, common_1.Param)('token')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __param(3, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", Promise)
], DocumentController.prototype, "download", null);
exports.DocumentController = DocumentController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [document_service_1.DocumentService, prisma_service_1.PrismaService, redis_module_1.RateLimiter])
], DocumentController);
//# sourceMappingURL=document.controller.js.map