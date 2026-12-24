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
exports.NotificationController = void 0;
const common_1 = require("@nestjs/common");
const decorators_1 = require("../../common/decorators");
const notification_service_1 = require("./notification.service");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
let NotificationController = class NotificationController {
    svc;
    prisma;
    constructor(svc, prisma) {
        this.svc = svc;
        this.prisma = prisma;
    }
    list(a) { return this.svc.list(a.user.id); }
    readAll(a) { return this.svc.markAllRead(a.user.id).then(() => ({ ok: true })); }
    read(id, a) { return this.svc.markRead(a.user.id, id).then(() => ({ ok: true })); }
    prefs(a) { return this.prisma.notificationPreference.findMany({ where: { userId: a.user.id } }); }
    async setPref(b, a) {
        // SECURITY notifications cannot be disabled
        return this.prisma.notificationPreference.upsert({ where: { userId_channel_category: { userId: a.user.id, channel: b.channel, category: b.category } }, update: { enabled: !!b.enabled }, create: { userId: a.user.id, channel: b.channel, category: b.category, enabled: !!b.enabled } });
    }
    async push(b, a) {
        await this.prisma.pushToken.upsert({ where: { token: b.token }, update: { userId: a.user.id }, create: { userId: a.user.id, token: b.token, platform: b.platform } });
        return { ok: true };
    }
};
exports.NotificationController = NotificationController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('read-all'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "readAll", null);
__decorate([
    (0, common_1.Post)(':id/read'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "read", null);
__decorate([
    (0, common_1.Get)('preferences'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], NotificationController.prototype, "prefs", null);
__decorate([
    (0, common_1.Put)('preferences'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "setPref", null);
__decorate([
    (0, common_1.Post)('push-token'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], NotificationController.prototype, "push", null);
exports.NotificationController = NotificationController = __decorate([
    (0, common_1.Controller)('me/notifications'),
    __metadata("design:paramtypes", [notification_service_1.NotificationService, prisma_service_1.PrismaService])
], NotificationController);
//# sourceMappingURL=notification.controller.js.map