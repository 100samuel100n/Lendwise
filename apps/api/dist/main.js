"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const core_1 = require("@nestjs/core");
const helmet_1 = __importDefault(require("helmet"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const common_1 = require("@nestjs/common");
const app_module_1 = require("./app.module");
const config_1 = require("./config/config");
const worker_runtime_1 = require("./worker-runtime");
// Money columns are BigInt minor units: serialise as strings in JSON (never lose precision, never use floats).
BigInt.prototype.toJSON = function () { return this.toString(); };
async function bootstrap() {
    const cfg = (0, config_1.loadConfig)(); // fail fast on unsafe/invalid configuration
    const app = await core_1.NestFactory.create(app_module_1.AppModule, { rawBody: true, bufferLogs: false });
    app.set('trust proxy', cfg.TRUST_PROXY);
    app.disable('x-powered-by');
    app.use((0, helmet_1.default)({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true }, referrerPolicy: { policy: 'no-referrer' }, crossOriginResourcePolicy: { policy: 'same-site' } }));
    app.use((0, cookie_parser_1.default)());
    app.useBodyParser('json', { limit: '1mb' });
    app.enableCors({ origin: [cfg.PUBLIC_WEB_URL], credentials: true, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['content-type', 'x-csrf-token', 'x-device-id', 'x-request-id', 'x-client-tz', 'x-client-lang'], maxAge: 600 });
    app.setGlobalPrefix('api/v1');
    app.enableShutdownHooks();
    await app.listen(cfg.PORT, '0.0.0.0');
    if (cfg.RUN_WORKER) { // background jobs in the same process (no separate worker service needed)
        const stop = await (0, worker_runtime_1.startWorkers)(app);
        process.once('SIGTERM', () => { void stop(); });
    }
    new common_1.Logger('Bootstrap').log(`API listening on :${cfg.PORT} (${cfg.APP_ENV}, kms=${cfg.KMS_PROVIDER}, storage=${cfg.STORAGE_PROVIDER})`);
}
bootstrap().catch((e) => { console.error(e); process.exit(1); });
//# sourceMappingURL=main.js.map