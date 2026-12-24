import { RedisModule } from './infrastructure/redis/redis.module';
/** Everything both the HTTP API and the background worker need (modular monolith; modules are separately deployable via the worker/API split). */
export declare const FEATURE_MODULES: (typeof RedisModule)[];
