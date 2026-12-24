"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startWorkers = startWorkers;
require("reflect-metadata");
const common_1 = require("@nestjs/common");
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const queue_service_1 = require("./infrastructure/queue/queue.service");
const pipeline_service_1 = require("./modules/applications/pipeline.service");
const servicing_jobs_1 = require("./modules/loan-servicing/servicing.jobs");
const aml_service_1 = require("./modules/aml-compliance/aml.service");
const reporting_service_1 = require("./modules/reporting/reporting.service");
const audit_service_1 = require("./modules/audit/audit.service");
const privacy_service_1 = require("./modules/privacy/privacy.service");
const vault_service_1 = require("./infrastructure/encryption/vault.service");
const rates_service_1 = require("./modules/credit-extensions/rates.service");
const models_service_1 = require("./modules/risk-management/models.service");
const prisma_service_1 = require("./infrastructure/database/prisma.service");
const config_1 = require("./config/config");
/**
 * Background jobs — the "transaction processing" tier: application pipeline, daily servicing (accrual, due dates, penalties, status/DPD,
 * reminders, variable-rate reset proposals), AML monitoring, rescreening, outbox relay, audit anchoring, retention, key rotation, model monitoring.
 * Runs INSIDE the API process by default (RUN_WORKER=true) so a small deployment needs no extra service; for scale set RUN_WORKER=false on the
 * API and run `node dist/worker.js` as its own service. Jobs are idempotent and serialised per loan with advisory locks, so replicas are safe.
 */
async function startWorkers(app) {
    const cfg = (0, config_1.loadConfig)();
    const log = new common_1.Logger('Worker');
    const q = app.get(queue_service_1.QueueService);
    const conn = () => new ioredis_1.default(cfg.REDIS_URL, { maxRetriesPerRequest: null });
    const inMemory = !cfg.REDIS_URL;
    const workers = [];
    const mk = (name, handler, concurrency = 4) => {
        if (inMemory) {
            q.registerHandler(name, handler);
            return undefined;
        }
        const w = new bullmq_1.Worker(name, async (job) => { const t = Date.now(); try {
            const r = await handler(job);
            log.log(`${name}/${job.name} ok ${Date.now() - t}ms`);
            return r;
        }
        catch (e) {
            log.error(`${name}/${job.name} failed: ${e.message}`);
            throw e;
        } }, { connection: conn(), concurrency });
        workers.push(w);
        return w;
    };
    mk(queue_service_1.QUEUES.COMPLIANCE, async (j) => {
        if (j.name === 'application.pipeline')
            return app.get(pipeline_service_1.ApplicationPipeline).run(j.data.applicationId);
        if (j.name === 'aml.monitor')
            return app.get(aml_service_1.AmlService).monitor();
        if (j.name === 'aml.rescreen')
            return app.get(aml_service_1.AmlService).rescreenActive();
    });
    mk(queue_service_1.QUEUES.SERVICING, async (j) => {
        if (j.name === 'daily') {
            const r = await app.get(servicing_jobs_1.ServicingJobs).runDaily();
            const rates = await app.get(rates_service_1.RatesService).planResets();
            return { ...r, rateResets: rates };
        }
    }, 1);
    mk(queue_service_1.QUEUES.OUTBOX, async (j) => { if (j.name === 'relay')
        return app.get(reporting_service_1.ReportingService).relayOutbox(); if (j.name === 'audit-anchor')
        return app.get(audit_service_1.AuditService).anchorAndArchive(); }, 1);
    mk(queue_service_1.QUEUES.PRIVACY, async (j) => { if (j.name === 'retention')
        return app.get(privacy_service_1.PrivacyService).runRetention(); if (j.name === 'vault-rotate')
        return app.get(vault_service_1.VaultService).rotate(); }, 1);
    mk(queue_service_1.QUEUES.MODELS, async (j) => {
        if (j.name !== 'monitor')
            return;
        const prisma = app.get(prisma_service_1.PrismaService);
        const models = app.get(models_service_1.ModelsService);
        for (const m of await prisma.riskModel.findMany({ where: { kind: 'CREDIT', status: 'APPROVED' } })) {
            const cfgm = m.config;
            if (!cfgm?.baselineProportions || !cfgm?.monitoringBins)
                continue;
            const rows = await prisma.creditAssessment.findMany({ where: { modelId: m.id, createdAt: { gt: new Date(Date.now() - 30 * 86_400_000) } }, select: { score: true } });
            if (rows.length >= 30)
                await models.snapshot(m.id, rows.map((r) => r.score), cfgm.baselineProportions, cfgm.monitoringBins);
        }
    }, 1);
    // schedules (UTC)
    await q.repeat(queue_service_1.QUEUES.SERVICING, 'daily', '0 2 * * *');
    await q.repeat(queue_service_1.QUEUES.COMPLIANCE, 'aml.monitor', '30 3 * * *');
    await q.repeat(queue_service_1.QUEUES.COMPLIANCE, 'aml.rescreen', '0 4 * * *');
    await q.repeat(queue_service_1.QUEUES.OUTBOX, 'relay', '* * * * *');
    await q.repeat(queue_service_1.QUEUES.OUTBOX, 'audit-anchor', '5 * * * *');
    await q.repeat(queue_service_1.QUEUES.PRIVACY, 'retention', '0 5 * * 0');
    await q.repeat(queue_service_1.QUEUES.PRIVACY, 'vault-rotate', '0 6 * * 0');
    await q.repeat(queue_service_1.QUEUES.MODELS, 'monitor', '0 7 1 * *');
    log.log('Worker ready');
    log.log('Background workers ready');
    return async () => { await Promise.all(workers.map((w) => w.close())); };
}
//# sourceMappingURL=worker-runtime.js.map