import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { loadConfig } from './config/config';
import { startWorkers } from './worker-runtime';

// Money columns are BigInt minor units: serialise as strings in JSON (never lose precision, never use floats).
(BigInt.prototype as any).toJSON = function () { return this.toString(); };

async function bootstrap() {
  const cfg = loadConfig(); // fail fast on unsafe/invalid configuration
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, bufferLogs: false });
  app.set('trust proxy', cfg.TRUST_PROXY);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } }, hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true }, referrerPolicy: { policy: 'no-referrer' }, crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '1mb' });
  app.enableCors({ origin: [cfg.PUBLIC_WEB_URL], credentials: true, methods: ['GET', 'POST', 'PUT', 'DELETE'], allowedHeaders: ['content-type', 'x-csrf-token', 'x-device-id', 'x-request-id', 'x-client-tz', 'x-client-lang'], maxAge: 600 });
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  await app.listen(cfg.PORT, '0.0.0.0');
  if (cfg.RUN_WORKER) { // background jobs in the same process (no separate worker service needed)
    const stop = await startWorkers(app);
    process.once('SIGTERM', () => { void stop(); });
  }
  new Logger('Bootstrap').log(`API listening on :${cfg.PORT} (${cfg.APP_ENV}, kms=${cfg.KMS_PROVIDER}, storage=${cfg.STORAGE_PROVIDER})`);
}
bootstrap().catch((e) => { console.error(e); process.exit(1); });
