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
exports.OutboxService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
/** Transactional outbox: domain events written in the SAME transaction as the state change, relayed by a worker. */
const ALLOWED_PAYLOAD_KEYS = new Set(['id', 'status', 'fromStatus', 'toStatus', 'country', 'region', 'currency', 'category', 'productCode', 'amountMinor', 'termPeriods', 'dpd', 'band', 'outcome', 'kind', 'at']);
let OutboxService = class OutboxService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async add(topic, aggregateType, aggregateId, payload, tx) {
        // allow-list: analytics/warehouse events must never carry personal or sensitive data
        const safe = Object.fromEntries(Object.entries(payload).filter(([k]) => ALLOWED_PAYLOAD_KEYS.has(k)).map(([k, v]) => [k, typeof v === 'bigint' ? v.toString() : v]));
        await (tx ?? this.prisma).outboxEvent.create({ data: { topic, aggregateType, aggregateId, payload: safe } });
    }
};
exports.OutboxService = OutboxService;
exports.OutboxService = OutboxService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], OutboxService);
//# sourceMappingURL=outbox.service.js.map