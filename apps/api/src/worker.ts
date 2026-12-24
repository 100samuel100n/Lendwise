import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { FEATURE_MODULES } from './feature.modules';
import { startWorkers } from './worker-runtime';

(BigInt.prototype as any).toJSON = function () { return this.toString(); };

@Module({ imports: [...FEATURE_MODULES] })
class WorkerModule {}

/** Stand-alone worker process (only needed when the API runs with RUN_WORKER=false). */
async function main() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const close = await startWorkers(app);
  process.on('SIGTERM', async () => { await close(); await app.close(); process.exit(0); });
}
main().catch((e) => { console.error(e); process.exit(1); });
