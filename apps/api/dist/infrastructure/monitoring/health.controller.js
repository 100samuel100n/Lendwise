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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HealthController = void 0;
const common_1 = require("@nestjs/common");
const ioredis_1 = __importDefault(require("ioredis"));
const decorators_1 = require("../../common/decorators");
const prisma_service_1 = require("../database/prisma.service");
const vault_prisma_service_1 = require("../database/vault-prisma.service");
const redis_module_1 = require("../redis/redis.module");
const object_storage_service_1 = require("../storage/object-storage.service");
let HealthController = class HealthController {
    db;
    vault;
    redis;
    storage;
    constructor(db, vault, redis, storage) {
        this.db = db;
        this.vault = vault;
        this.redis = redis;
        this.storage = storage;
    }
    live() { return { status: 'ok' }; }
    async ready() {
        const checks = {};
        await Promise.all([
            this.db.$queryRaw `SELECT 1`.then(() => (checks.database = 'ok')).catch(() => (checks.database = 'down')),
            this.vault.$queryRaw `SELECT 1`.then(() => (checks.vault = 'ok')).catch(() => (checks.vault = 'down')),
            this.storage.healthy().then((ok) => (checks.storage = ok ? 'ok' : 'down')),
            this.redis.ping().then(() => (checks.redis = 'ok')).catch(() => (checks.redis = 'down')),
        ]);
        if (Object.values(checks).some((v) => v !== 'ok'))
            throw new common_1.ServiceUnavailableException({ code: 'NOT_READY', checks });
        return { status: 'ready', checks };
    }
};
exports.HealthController = HealthController;
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('live'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], HealthController.prototype, "live", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.Get)('ready'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], HealthController.prototype, "ready", null);
exports.HealthController = HealthController = __decorate([
    (0, common_1.Controller)('health'),
    __param(2, (0, common_1.Inject)(redis_module_1.REDIS)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, vault_prisma_service_1.VaultPrismaService, ioredis_1.default, object_storage_service_1.ObjectStorage])
], HealthController);
//# sourceMappingURL=health.controller.js.map