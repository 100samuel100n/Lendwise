import { Inject, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RateLimiter } from '../infrastructure/redis/redis.module';

/** Baseline per-IP request limiter in front of everything (auth endpoints have stricter limits in AuthService). */
@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  constructor(private readonly limiter: RateLimiter) {}
  async use(req: Request, res: Response, next: NextFunction) {
    if (req.path.startsWith('/api/v1/health')) return next();
    const r = await this.limiter.hit(`ip:${req.ip}`, 600, 60);
    res.setHeader('X-RateLimit-Remaining', String(r.remaining));
    if (!r.allowed) { res.setHeader('Retry-After', String(r.retryAfterSec)); return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait and try again.' } }); }
    next();
  }
}
