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
Object.defineProperty(exports, "__esModule", { value: true });
exports.VaultPrismaService = void 0;
const common_1 = require("@nestjs/common");
// Generated from prisma/vault/schema.prisma (separate database, role and credentials)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PrismaClient: VaultClient } = require('../../generated/vault-client');
let VaultPrismaService = class VaultPrismaService extends VaultClient {
    constructor() {
        super({ datasources: { db: { url: process.env.VAULT_DATABASE_URL } }, log: ['error'] });
    }
    async onModuleInit() {
        await this.$connect();
    }
    async onModuleDestroy() {
        await this.$disconnect();
    }
};
exports.VaultPrismaService = VaultPrismaService;
exports.VaultPrismaService = VaultPrismaService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], VaultPrismaService);
//# sourceMappingURL=vault-prisma.service.js.map