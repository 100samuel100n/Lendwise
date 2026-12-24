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
exports.RateLimitMiddleware = void 0;
const common_1 = require("@nestjs/common");
const redis_module_1 = require("../infrastructure/redis/redis.module");
/** Baseline per-IP request limiter in front of everything (auth endpoints have stricter limits in AuthService). */
let RateLimitMiddleware = class RateLimitMiddleware {
    limiter;
    constructor(limiter) {
        this.limiter = limiter;
    }
    async use(req, res, next) {
        if (req.path.startsWith('/api/v1/health'))
            return next();
        const r = await this.limiter.hit(`ip:${req.ip}`, 600, 60);
        res.setHeader('X-RateLimit-Remaining', String(r.remaining));
        if (!r.allowed) {
            res.setHeader('Retry-After', String(r.retryAfterSec));
            return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait and try again.' } });
        }
        next();
    }
};
exports.RateLimitMiddleware = RateLimitMiddleware;
exports.RateLimitMiddleware = RateLimitMiddleware = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [redis_module_1.RateLimiter])
], RateLimitMiddleware);
//# sourceMappingURL=rate-limit.middleware.js.map