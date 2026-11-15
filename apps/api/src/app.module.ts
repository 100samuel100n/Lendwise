import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/http';
import { RateLimitMiddleware } from './common/rate-limit.middleware';
import { FEATURE_MODULES } from './feature.modules';
import { GatewayModule } from './infrastructure/realtime/realtime.module';

@Module({ imports: [...FEATURE_MODULES, GatewayModule], providers: [{ provide: APP_FILTER, useClass: AllExceptionsFilter }] })
export class AppModule implements NestModule {
  configure(c: MiddlewareConsumer) { c.apply(RateLimitMiddleware).forRoutes('*'); }
}
