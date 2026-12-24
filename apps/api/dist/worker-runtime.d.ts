import 'reflect-metadata';
import { INestApplicationContext } from '@nestjs/common';
/**
 * Background jobs — the "transaction processing" tier: application pipeline, daily servicing (accrual, due dates, penalties, status/DPD,
 * reminders, variable-rate reset proposals), AML monitoring, rescreening, outbox relay, audit anchoring, retention, key rotation, model monitoring.
 * Runs INSIDE the API process by default (RUN_WORKER=true) so a small deployment needs no extra service; for scale set RUN_WORKER=false on the
 * API and run `node dist/worker.js` as its own service. Jobs are idempotent and serialised per loan with advisory locks, so replicas are safe.
 */
export declare function startWorkers(app: INestApplicationContext): Promise<() => Promise<void>>;
