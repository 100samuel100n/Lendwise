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
exports.EventsGateway = void 0;
const common_1 = require("@nestjs/common");
const websockets_1 = require("@nestjs/websockets");
const ioredis_1 = __importDefault(require("ioredis"));
const node_crypto_1 = require("node:crypto");
const redis_module_1 = require("../redis/redis.module");
const prisma_service_1 = require("../database/prisma.service");
const config_1 = require("../../config/config");
const realtime_service_1 = require("./realtime.service");
function parseCookies(h) {
    const out = {};
    (h ?? '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0)
        out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
    return out;
}
/** WebSocket gateway: authenticates the socket with the same httpOnly session cookie; rooms: user:{id}, role:{ROLE}. */
let EventsGateway = class EventsGateway {
    prisma;
    redis;
    cfg;
    server;
    log = new common_1.Logger('Realtime');
    constructor(prisma, redis, cfg) {
        this.prisma = prisma;
        this.redis = redis;
        this.cfg = cfg;
    }
    onModuleInit() {
        const sub = this.redis.duplicate();
        sub.subscribe(realtime_service_1.RT_CHANNEL).catch((e) => this.log.error(e));
        sub.on('message', (_c, msg) => {
            try {
                const { room, event, payload } = JSON.parse(msg);
                this.server?.to(room).emit(event, payload);
            }
            catch { /* ignore */ }
        });
    }
    async handleConnection(client) {
        try {
            const cookies = parseCookies(client.handshake.headers.cookie);
            const p = this.cfg.COOKIE_PREFIX;
            const raw = cookies[`${p}cust_sid`] ?? cookies[`${p}staff_sid`];
            if (!raw)
                return client.disconnect(true);
            const s = await this.prisma.session.findUnique({ where: { tokenHash: (0, node_crypto_1.createHash)('sha256').update(raw).digest('hex') }, include: { user: { include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } } } } } });
            if (!s || s.revokedAt || s.expiresAt < new Date() || s.idleExpiresAt < new Date() || s.user.status !== 'ACTIVE')
                return client.disconnect(true);
            client.join(`user:${s.userId}`);
            s.user.staffProfile?.roles.forEach((r) => client.join(`role:${r.role}`));
        }
        catch {
            client.disconnect(true);
        }
    }
};
exports.EventsGateway = EventsGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", Function)
], EventsGateway.prototype, "server", void 0);
exports.EventsGateway = EventsGateway = __decorate([
    (0, websockets_1.WebSocketGateway)({ path: '/ws', cors: { origin: true, credentials: true } }),
    __param(1, (0, common_1.Inject)(redis_module_1.REDIS)),
    __param(2, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, ioredis_1.default, Object])
], EventsGateway);
//# sourceMappingURL=events.gateway.js.map