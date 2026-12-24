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
exports.DocumentService = exports.classify = void 0;
const common_1 = require("@nestjs/common");
const node_crypto_1 = require("node:crypto");
const shared_1 = require("@lending/shared");
const config_1 = require("../../config/config");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const object_storage_service_1 = require("../../infrastructure/storage/object-storage.service");
const field_encryption_service_1 = require("../../infrastructure/encryption/field-encryption.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const http_1 = require("../../common/http");
const file_safety_1 = require("./file-safety");
const classify = (kind) => (shared_1.HIGHEST_PROTECTION_DOCUMENTS.includes(kind) ? 'HIGHEST' : shared_1.RESTRICTED_DOCUMENTS.includes(kind) ? 'RESTRICTED' : 'PROTECTED');
exports.classify = classify;
let DocumentService = class DocumentService {
    prisma;
    storage;
    fe;
    audit;
    policy;
    cfg;
    constructor(prisma, storage, fe, audit, policy, cfg) {
        this.prisma = prisma;
        this.storage = storage;
        this.fe = fe;
        this.audit = audit;
        this.policy = policy;
        this.cfg = cfg;
    }
    async upload(auth, meta, a) {
        if (!a.file)
            throw new http_1.DomainError('NO_FILE', 'Please choose a file', 422);
        if (!shared_1.DOCUMENT_KINDS.includes(a.kind))
            throw new http_1.DomainError('INVALID_KIND', 'Unknown document type', 422);
        if (a.file.size > this.cfg.MAX_UPLOAD_MB * 1024 * 1024)
            throw new http_1.DomainError('FILE_TOO_LARGE', `Files must be under ${this.cfg.MAX_UPLOAD_MB} MB`, 413);
        const kind = (0, file_safety_1.sniff)(a.file.buffer);
        if (kind && a.kind === 'SELFIE_LIVENESS_VIDEO' && !kind.mime.startsWith('video/'))
            throw new http_1.DomainError('UNSUPPORTED_FILE', 'The liveness check must be a video recording', 415);
        if (!kind)
            throw new http_1.DomainError('UNSUPPORTED_FILE', 'Only PDF, JPEG, PNG (and selfie video) files are accepted', 415);
        let body = a.file.buffer;
        let sanitised = false;
        try {
            if (kind.ext === 'pdf') {
                const active = (0, file_safety_1.pdfActiveContent)(body);
                if (active.length)
                    throw new http_1.DomainError('ACTIVE_CONTENT', 'This PDF contains scripts or embedded content and cannot be accepted. Please upload a flattened/printed copy.', 422);
            }
            else if (kind.mime.startsWith('video/')) {
                if (a.kind !== 'SELFIE_LIVENESS_VIDEO')
                    throw new http_1.DomainError('UNSUPPORTED_FILE', 'Video is only accepted for the selfie liveness check', 415);
                // video is not re-encoded; it is still virus-scanned and envelope-encrypted like every other document
            }
            else {
                body = await (0, file_safety_1.sanitiseImage)(body, kind);
                sanitised = true;
            }
        }
        catch (e) {
            if (e instanceof http_1.DomainError)
                throw e;
            const m = e.message;
            throw new http_1.DomainError(m === 'IMAGE_TOO_SMALL' ? 'IMAGE_TOO_SMALL' : 'CORRUPT_FILE', m === 'IMAGE_TOO_SMALL' ? 'The image is too small to be legible. Please upload a clearer photo.' : 'This file could not be read. Please try another.', 422);
        }
        const scan = await (0, file_safety_1.clamScan)(this.cfg.CLAMAV_HOST, this.cfg.CLAMAV_PORT, body);
        if (scan.status === 'INFECTED') {
            await this.audit.record({ event: 'DOCUMENT_QUARANTINED', ...this.audit.fromAuth(auth, meta), customerId: a.ownerCustomerId, resource: 'document', action: 'UPLOAD', result: 'DENIED', details: { signature: scan.detail } });
            throw new http_1.DomainError('MALWARE_DETECTED', 'This file was blocked by our security checks', 422);
        }
        if (scan.status === 'ERROR' && this.cfg.MALWARE_SCAN_REQUIRED)
            throw new http_1.DomainError('SCAN_UNAVAILABLE', 'We cannot safely process uploads right now. Please try again shortly.', 503);
        const cls = (0, exports.classify)(a.kind);
        const documentId = a.replaces ?? (0, node_crypto_1.randomUUID)();
        const prior = a.replaces ? await this.prisma.document.findFirst({ where: { id: a.replaces, ownerCustomerId: a.ownerCustomerId } }) : null;
        const version = (prior?.currentVersion ?? 0) + 1;
        const blob = await this.fe.envelope.encrypt(body, this.cfg.KMS_KEY_ID_DOCUMENTS, `doc|${documentId}|${version}`);
        const storageKey = `docs/${a.country}/${new Date().getUTCFullYear()}/${(0, node_crypto_1.randomUUID)()}`;
        await this.storage.put(storageKey, Buffer.from(blob.ciphertext, 'base64url'), { contentType: 'application/octet-stream' });
        const doc = await this.prisma.$transaction(async (tx) => {
            const d = prior
                ? await tx.document.update({ where: { id: prior.id }, data: { currentVersion: version, status: 'CLEAN' } })
                : await tx.document.create({ data: { id: documentId, ownerCustomerId: a.ownerCustomerId, applicationId: a.applicationId, loanId: a.loanId, kind: a.kind, classification: cls, status: 'CLEAN' } });
            if (prior)
                await tx.documentVersion.updateMany({ where: { documentId: prior.id, supersededAt: null }, data: { supersededAt: new Date() } });
            await tx.documentVersion.create({ data: { documentId: d.id, version, storageKey, mimeType: kind.mime, sizeBytes: body.length, sha256: (0, envelope_1.sha256Hex)(body), iv: blob.iv, authTag: blob.authTag, wrappedDek: blob.wrappedDek, keyId: blob.keyId, scanStatus: scan.status === 'CLEAN' ? 'CLEAN' : 'ERROR', scannedAt: new Date(), sanitised, uploadedBy: auth.user.id } });
            await tx.documentAccessEvent.create({ data: { documentId: d.id, actorId: auth.user.id, actorType: auth.user.type, action: 'UPLOAD', ip: meta.ip, result: 'SUCCESS' } });
            if (a.applicationId)
                await tx.documentRequest.updateMany({ where: { applicationId: a.applicationId, kind: a.kind, status: 'OPEN' }, data: { status: 'FULFILLED', fulfilledByDocumentId: d.id } });
            return d;
        });
        await this.audit.record({ event: 'DOCUMENT_UPLOADED', ...this.audit.fromAuth(auth, meta), customerId: a.ownerCustomerId, resource: 'document', resourceId: doc.id, action: 'CREATE', details: { kind: a.kind, classification: cls, version, sanitised } });
        return { id: doc.id, kind: doc.kind, classification: cls, version, status: doc.status };
    }
    // ---- access control for reads
    async authorise(auth, docId, reason, forDownload = true) {
        const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
        if (!doc || doc.deletedAt || !doc.versions[0])
            throw (0, http_1.notFound)('Document');
        if (auth.user.type === 'CUSTOMER') {
            if (doc.ownerCustomerId !== auth.customerId)
                throw (0, http_1.notFound)('Document'); // do not reveal existence
            if (doc.classification === 'HIGHEST')
                throw (0, http_1.forbidden)('Identity evidence cannot be downloaded again. Upload a replacement if needed.', 'WRITE_ONLY_DOCUMENT');
            return doc;
        }
        const country = doc.applicationId ? (await this.prisma.application.findUnique({ where: { id: doc.applicationId }, select: { country: true } }))?.country : null;
        if (doc.classification === 'HIGHEST') {
            this.policy.assert(auth, 'document:download_sensitive', { country });
            if (!reason || reason.length < 10)
                throw new http_1.DomainError('REASON_REQUIRED', 'A reason is required to access identity evidence', 422);
        }
        else
            this.policy.assert(auth, 'document:read', { country });
        return doc;
    }
    async list(auth, q) {
        const where = { deletedAt: null, ...(q.applicationId ? { applicationId: q.applicationId } : {}), ...(q.loanId ? { loanId: q.loanId } : {}), ...(q.customerId ? { ownerCustomerId: q.customerId } : {}) };
        if (auth.user.type === 'CUSTOMER')
            where.ownerCustomerId = auth.customerId;
        else if (!auth.permissions.has('document:read'))
            throw (0, http_1.forbidden)();
        const rows = await this.prisma.document.findMany({ where, orderBy: { createdAt: 'desc' }, include: { versions: { orderBy: { version: 'desc' }, take: 1, select: { mimeType: true, sizeBytes: true, scanStatus: true, createdAt: true, sanitised: true } } }, take: 200 });
        return rows.map((d) => ({ id: d.id, kind: d.kind, classification: d.classification, status: d.status, version: d.currentVersion, applicationId: d.applicationId, loanId: d.loanId, createdAt: d.createdAt, file: d.versions[0] }));
    }
    /** API-signed, short-lived (default 60s), single-session-bound download token. The object in storage is ciphertext, so a
     *  raw storage URL would be useless — downloads are decrypted & integrity-checked by the API. */
    async issueDownloadToken(auth, meta, docId, reason) {
        const doc = await this.authorise(auth, docId, reason);
        const exp = Math.floor(Date.now() / 1000) + this.cfg.DOWNLOAD_URL_TTL_SEC;
        const payload = Buffer.from(JSON.stringify({ d: docId, v: doc.versions[0].version, u: auth.user.id, s: auth.session.id, e: exp, r: reason ?? null })).toString('base64url');
        const sig = (0, node_crypto_1.createHmac)('sha256', this.cfg.SESSION_SECRET).update(payload).digest('base64url');
        await this.audit.record({ event: 'DOCUMENT_DOWNLOAD_AUTHORISED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'VIEW', reason: reason ?? null, details: { classification: doc.classification } });
        await this.prisma.documentAccessEvent.create({ data: { documentId: docId, actorId: auth.user.id, actorType: auth.user.type, action: 'SIGNED_URL_ISSUED', reason, ip: meta.ip, result: 'SUCCESS' } });
        // staff downloads go through /admin/… so the guard resolves the STAFF session cookie (customer and staff sessions are separate audiences)
        return { url: `/api/v1${auth.user.type === 'STAFF' ? '/admin' : ''}/documents/download/${payload}.${sig}`, expiresInSec: this.cfg.DOWNLOAD_URL_TTL_SEC };
    }
    async download(auth, meta, token) {
        const [payload, sig] = token.split('.');
        const expect = (0, node_crypto_1.createHmac)('sha256', this.cfg.SESSION_SECRET).update(payload ?? '').digest('base64url');
        if (!payload || !sig || !(0, envelope_1.safeEqual)(sig, expect))
            throw (0, http_1.forbidden)('Invalid download link');
        const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
        if (p.e < Math.floor(Date.now() / 1000))
            throw new http_1.DomainError('LINK_EXPIRED', 'This download link has expired', 410);
        if (p.u !== auth.user.id || p.s !== auth.session.id)
            throw (0, http_1.forbidden)('This link was issued to a different session');
        const doc = await this.authorise(auth, p.d, p.r);
        const ver = await this.prisma.documentVersion.findUnique({ where: { documentId_version: { documentId: p.d, version: p.v } } });
        if (!ver)
            throw (0, http_1.notFound)('Document');
        // fail closed: record access BEFORE releasing bytes
        await this.audit.record({ event: 'DOCUMENT_DOWNLOADED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: doc.id, action: 'DOWNLOAD', reason: p.r, details: { classification: doc.classification, version: ver.version } });
        const cipher = await this.storage.get(ver.storageKey);
        const plain = await this.fe.envelope.decrypt({ ciphertext: cipher.toString('base64url'), iv: ver.iv, authTag: ver.authTag, wrappedDek: ver.wrappedDek, keyId: ver.keyId }, `doc|${doc.id}|${ver.version}`);
        if ((0, envelope_1.sha256Hex)(plain) !== ver.sha256) {
            await this.prisma.documentAccessEvent.create({ data: { documentId: doc.id, actorId: auth.user.id, actorType: auth.user.type, action: 'INTEGRITY_FAILURE', ip: meta.ip, result: 'FAILURE' } });
            await this.audit.record({ event: 'DOCUMENT_INTEGRITY_FAILURE', actorType: 'SYSTEM', resource: 'document', resourceId: doc.id, action: 'VERIFY', result: 'FAILURE' });
            throw new http_1.DomainError('INTEGRITY_FAILURE', 'This document failed an integrity check and has been flagged', 500);
        }
        await this.prisma.documentAccessEvent.create({ data: { documentId: doc.id, actorId: auth.user.id, actorType: auth.user.type, action: 'DOWNLOAD', reason: p.r, ip: meta.ip, result: 'SUCCESS' } });
        return { buffer: plain, mime: ver.mimeType, filename: `${doc.kind.toLowerCase()}-v${ver.version}.${ver.mimeType === 'application/pdf' ? 'pdf' : ver.mimeType === 'image/png' ? 'png' : 'jpg'}` };
    }
    /** Server-side read for internal engines (e.g. credit report archive) — logged as a service access. */
    async readForService(docId, service) {
        const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
        if (!doc?.versions[0])
            throw (0, http_1.notFound)('Document');
        const v = doc.versions[0];
        const cipher = await this.storage.get(v.storageKey);
        const plain = await this.fe.envelope.decrypt({ ciphertext: cipher.toString('base64url'), iv: v.iv, authTag: v.authTag, wrappedDek: v.wrappedDek, keyId: v.keyId }, `doc|${doc.id}|${v.version}`);
        await this.audit.record({ event: 'DOCUMENT_SERVICE_READ', actorType: 'SERVICE', actorId: service, customerId: doc.ownerCustomerId, resource: 'document', resourceId: doc.id, action: 'VIEW' });
        return plain;
    }
    /** Store a server-generated file (agreements, statements, exports) encrypted, as a document owned by a customer. */
    async storeGenerated(a) {
        const id = (0, node_crypto_1.randomUUID)();
        const blob = await this.fe.envelope.encrypt(a.content, this.cfg.KMS_KEY_ID_DOCUMENTS, `doc|${id}|1`);
        const key = `docs/${a.country}/${new Date().getUTCFullYear()}/${(0, node_crypto_1.randomUUID)()}`;
        await this.storage.put(key, Buffer.from(blob.ciphertext, 'base64url'));
        await this.prisma.document.create({ data: { id, ownerCustomerId: a.ownerCustomerId, applicationId: a.applicationId, loanId: a.loanId, kind: a.kind, title: a.title, classification: 'RESTRICTED', status: 'CLEAN', versions: { create: { version: 1, storageKey: key, mimeType: a.mime, sizeBytes: a.content.length, sha256: (0, envelope_1.sha256Hex)(a.content), iv: blob.iv, authTag: blob.authTag, wrappedDek: blob.wrappedDek, keyId: blob.keyId, scanStatus: 'CLEAN', scannedAt: new Date(), uploadedBy: a.uploadedBy } } } });
        return id;
    }
    async review(auth, meta, docId, accepted, reason) {
        const doc = await this.prisma.document.findUnique({ where: { id: docId } });
        if (!doc)
            throw (0, http_1.notFound)('Document');
        this.policy.assert(auth, 'document:review');
        await this.prisma.document.update({ where: { id: docId }, data: { status: accepted ? 'CLEAN' : 'REJECTED' } });
        if (!accepted && doc.applicationId)
            await this.prisma.documentRequest.create({ data: { applicationId: doc.applicationId, kind: doc.kind, reason, requestedBy: auth.user.id } });
        await this.audit.record({ event: accepted ? 'DOCUMENT_ACCEPTED' : 'DOCUMENT_REJECTED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'REVIEW', reason });
    }
};
exports.DocumentService = DocumentService;
exports.DocumentService = DocumentService = __decorate([
    (0, common_1.Injectable)(),
    __param(5, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, object_storage_service_1.ObjectStorage, field_encryption_service_1.FieldEncryption, audit_service_1.AuditService, policy_service_1.PolicyService, Object])
], DocumentService);
//# sourceMappingURL=document.service.js.map