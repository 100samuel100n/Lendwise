"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuditService = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const object_storage_service_1 = require("../../infrastructure/storage/object-storage.service");
const config_1 = require("../../config/config");
const GENESIS = '0'.repeat(64);
const canonical = (v) => JSON.stringify(v, (_k, val) => (val && typeof val === 'object' && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : typeof val === 'bigint' ? val.toString() : val));
/**
 * Tamper-evident audit trail:
 *  - append-only table (DB triggers + revoked UPDATE/DELETE) with a SHA-256 hash chain (each row commits to the previous)
 *  - never contains secrets: details pass through the redactor (SSNs, passwords, tokens, document numbers, OTPs ... are dropped)
 *  - periodic anchors are shipped to a SEPARATE object-locked (WORM) bucket with independent retention
 * Sensitive operations call `record` BEFORE returning data and fail closed if the audit write fails.
 */
let AuditService = class AuditService {
    prisma;
    storage;
    cfg;
    log = new common_1.Logger('Audit');
    constructor(prisma, storage, cfg) {
        this.prisma = prisma;
        this.storage = storage;
        this.cfg = cfg;
    }
    fromAuth(auth, meta) {
        return {
            actorType: auth ? (auth.user.type === 'STAFF' ? 'STAFF' : 'CUSTOMER') : 'SYSTEM',
            actorId: auth?.user.id ?? null,
            actorRole: auth?.roles?.join(',') || null,
            sessionId: auth?.session.id ?? null,
            ip: meta?.ip ?? auth?.session.ip ?? null,
            deviceHash: meta?.deviceHash ?? auth?.session.deviceHash ?? null,
        };
    }
    async record(e, tx) {
        const run = async (t) => {
            await t.$executeRaw `SELECT pg_advisory_xact_lock(hashtext('audit-chain'))`;
            const last = await t.auditEvent.findFirst({ orderBy: { seq: 'desc' }, select: { hash: true } });
            const prevHash = last?.hash ?? GENESIS;
            const id = (0, node_crypto_1.randomUUID)();
            const ts = new Date();
            const details = e.details ? (0, shared_1.redact)(e.details) : undefined;
            const result = e.result ?? 'SUCCESS';
            const hash = (0, node_crypto_1.createHash)('sha256')
                .update([prevHash, id, ts.toISOString(), e.event, e.actorType, e.actorId ?? '', e.resource, e.resourceId ?? '', e.action, result, e.customerId ?? '', canonical(details ?? null)].join('|'))
                .digest('hex');
            await t.auditEvent.create({
                data: { id, ts, event: e.event, actorType: e.actorType, actorId: e.actorId ?? null, actorRole: e.actorRole ?? null, customerId: e.customerId ?? null, resource: e.resource, resourceId: e.resourceId ?? null, action: e.action, reason: e.reason ?? null, result, ip: e.ip ?? null, deviceHash: e.deviceHash ?? null, sessionId: e.sessionId ?? null, details: details, prevHash, hash },
            });
        };
        if (tx)
            return run(tx);
        await this.prisma.$transaction(run, { timeout: 10_000 });
    }
    /** Best-effort variant for non-sensitive events (never throws). */
    async recordSafe(e) {
        try {
            await this.record(e);
        }
        catch (err) {
            this.log.error(`audit write failed for ${e.event}: ${err.message}`);
        }
    }
    async verifyChain(fromSeq = 0n, limit = 5000) {
        const rows = await this.prisma.auditEvent.findMany({ where: { seq: { gte: fromSeq } }, orderBy: { seq: 'asc' }, take: limit });
        let prev = null;
        if (fromSeq > 0n) {
            const before = await this.prisma.auditEvent.findFirst({ where: { seq: { lt: fromSeq } }, orderBy: { seq: 'desc' }, select: { hash: true } });
            prev = before?.hash ?? GENESIS;
        }
        else
            prev = GENESIS;
        for (const r of rows) {
            if (r.prevHash !== prev)
                return { ok: false, checked: rows.length, brokenAtSeq: r.seq.toString(), reason: 'prevHash mismatch (row removed or reordered)' };
            const expected = (0, node_crypto_1.createHash)('sha256')
                .update([r.prevHash, r.id, r.ts.toISOString(), r.event, r.actorType, r.actorId ?? '', r.resource, r.resourceId ?? '', r.action, r.result, r.customerId ?? '', canonical(r.details ?? null)].join('|'))
                .digest('hex');
            if (expected !== r.hash)
                return { ok: false, checked: rows.length, brokenAtSeq: r.seq.toString(), reason: 'hash mismatch (row altered)' };
            prev = r.hash;
        }
        return { ok: true, checked: rows.length };
    }
    /** Anchor the latest range and ship it to the independent WORM bucket (object-lock + separate retention + separate credentials). */
    async anchorAndArchive() {
        const last = await this.prisma.auditAnchor.findFirst({ orderBy: { toSeq: 'desc' } });
        const from = (last?.toSeq ?? 0n) + 1n;
        const rows = await this.prisma.auditEvent.findMany({ where: { seq: { gte: from } }, orderBy: { seq: 'asc' }, take: 10_000 });
        if (!rows.length)
            return null;
        const rootHash = (0, node_crypto_1.createHash)('sha256').update(rows.map((r) => r.hash).join('')).digest('hex');
        const key = `audit/${rows[0].seq}-${rows[rows.length - 1].seq}.jsonl`;
        const body = Buffer.from(rows.map((r) => canonical({ ...r, seq: r.seq.toString() })).join('\n'));
        await this.storage.put(key, body, { bucket: this.cfg.B2_BUCKET_AUDIT_ARCHIVE, contentType: 'application/x-ndjson', objectLock: true });
        await this.prisma.auditAnchor.create({ data: { fromSeq: rows[0].seq, toSeq: rows[rows.length - 1].seq, rootHash, archiveKey: key, archivedAt: new Date() } });
        return { anchored: rows.length };
    }
    async search(q) {
        const where = {};
        if (q.customerId)
            where.customerId = q.customerId;
        if (q.actorId)
            where.actorId = q.actorId;
        if (q.event)
            where.event = q.event;
        if (q.resource)
            where.resource = q.resource;
        if (q.from || q.to)
            where.ts = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(q.to) } : {}) };
        const [rows, total] = await Promise.all([this.prisma.auditEvent.findMany({ where, orderBy: { seq: 'desc' }, take: q.take, skip: q.skip }), this.prisma.auditEvent.count({ where })]);
        return { rows: rows.map((r) => ({ ...r, seq: r.seq.toString() })), total };
    }
};
exports.AuditService = AuditService;
exports.AuditService = AuditService = __decorate([
    (0, common_1.Injectable)(),
    __param(2, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, object_storage_service_1.ObjectStorage, Object])
], AuditService);
//# sourceMappingURL=audit.service.js.map