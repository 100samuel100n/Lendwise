import { NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { RateLimiter } from '../infrastructure/redis/redis.module';
/** Baseline per-IP request limiter in front of everything (auth endpoints have stricter limits in AuthService). */
export declare class RateLimitMiddleware implements NestMiddleware {
    private readonly limiter;
    constructor(limiter: RateLimiter);
    use(req: Request, res: Response, next: NextFunction): Promise<void | Response<any, Record<string, any>>>;
}
