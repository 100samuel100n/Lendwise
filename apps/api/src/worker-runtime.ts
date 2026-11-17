import 'reflect-metadata';
import { INestApplicationContext, Logger } from '@nestjs/common';
import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { QueueService, QUEUES } from './infrastructure/queue/queue.service';
import { ApplicationPipeline } from './modules/applications/pipeline.service';
import { ServicingJobs } from './modules/loan-servicing/servicing.jobs';
import { AmlService } from './modules/aml-compliance/aml.service';
import { ReportingService } from './modules/reporting/reporting.service';
import { AuditService } from './modules/audit/audit.service';
import { PrivacyService } from './modules/privacy/privacy.service';
import { VaultService } from './infrastructure/encryption/vault.service';
import { RatesService } from './modules/credit-extensions/rates.service';
import { ModelsService } from './modules/risk-management/models.service';
import { PrismaService } from './infrastructure/database/prisma.service';
import { loadConfig } from './config/config';


/**
 * Background jobs — the "transaction processing" tier: application pipeline, daily servicing (accrual, due dates, penalties, status/DPD,
 * reminders, variable-rate reset proposals), AML monitoring, rescreening, outbox relay, audit anchoring, retention, key rotation, model monitoring.
 * Runs INSIDE the API process by default (RUN_WORKER=true) so a small deployment needs no extra service; for scale set RUN_WORKER=false on the
 * API and run `node dist/worker.js` as its own service. Jobs are idempotent and serialised per loan with advisory locks, so replicas are safe.
 */
export async function startWorkers(app: INestApplicationContext): Promise<() => Promise<void>> {
  const cfg = loadConfig();
  const log = new Logger('Worker');
  const q = app.get(QueueService);
  const conn = () => new Redis(cfg.REDIS_URL, { maxRetriesPerRequest: null });
  const inMemory = !cfg.REDIS_URL;
  const workers: Worker[] = [];
  const mk = (name: string, handler: (job: { name: string; data: any }) => Promise<unknown>, concurrency = 4) => {
    if (inMemory) { q.registerHandler(name as any, handler); return undefined as unknown as Worker; }
    const w = new Worker(name, async (job) => { const t = Date.now(); try { const r = await handler(job); log.log(`${name}/${job.name} ok ${Date.now() - t}ms`); return r; } catch (e) { log.error(`${name}/${job.name} failed: ${(e as Error).message}`); throw e; } }, { connection: conn(), concurrency });
    workers.push(w);
    return w;
  };

  mk(QUEUES.COMPLIANCE, async (j) => {
    if (j.name === 'application.pipeline') return app.get(ApplicationPipeline).run(j.data.applicationId);
    if (j.name === 'aml.monitor') return app.get(AmlService).monitor();
    if (j.name === 'aml.rescreen') return app.get(AmlService).rescreenActive();
  });
  mk(QUEUES.SERVICING, async (j) => {
    if (j.name === 'daily') { const r = await app.get(ServicingJobs).runDaily(); const rates = await app.get(RatesService).planResets(); return { ...r, rateResets: rates }; }
  }, 1);
  mk(QUEUES.OUTBOX, async (j) => { if (j.name === 'relay') return app.get(ReportingService).relayOutbox(); if (j.name === 'audit-anchor') return app.get(AuditService).anchorAndArchive(); }, 1);
  mk(QUEUES.PRIVACY, async (j) => { if (j.name === 'retention') return app.get(PrivacyService).runRetention(); if (j.name === 'vault-rotate') return app.get(VaultService).rotate(); }, 1);
  mk(QUEUES.MODELS, async (j) => {
    if (j.name !== 'monitor') return;
    const prisma = app.get(PrismaService); const models = app.get(ModelsService);
    for (const m of await prisma.riskModel.findMany({ where: { kind: 'CREDIT', status: 'APPROVED' } })) {
      const cfgm = m.config as any; if (!cfgm?.baselineProportions || !cfgm?.monitoringBins) continue;
      const rows = await prisma.creditAssessment.findMany({ where: { modelId: m.id, createdAt: { gt: new Date(Date.now() - 30 * 86_400_000) } }, select: { score: true } });
      if (rows.length >= 30) await models.snapshot(m.id, rows.map((r) => r.score), cfgm.baselineProportions, cfgm.monitoringBins);
    }
  }, 1);

  // schedules (UTC)
  await q.repeat(QUEUES.SERVICING, 'daily', '0 2 * * *');
  await q.repeat(QUEUES.COMPLIANCE, 'aml.monitor', '30 3 * * *');
  await q.repeat(QUEUES.COMPLIANCE, 'aml.rescreen', '0 4 * * *');
  await q.repeat(QUEUES.OUTBOX, 'relay', '* * * * *');
  await q.repeat(QUEUES.OUTBOX, 'audit-anchor', '5 * * * *');
  await q.repeat(QUEUES.PRIVACY, 'retention', '0 5 * * 0');
  await q.repeat(QUEUES.PRIVACY, 'vault-rotate', '0 6 * * 0');
  await q.repeat(QUEUES.MODELS, 'monitor', '0 7 1 * *');
  log.log('Worker ready');
  log.log('Background workers ready');
  return async () => { await Promise.all(workers.map((w) => w.close())); };
}
