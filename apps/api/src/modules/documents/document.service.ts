import { Inject, Injectable, Logger } from '@nestjs/common';
import { createHmac, randomUUID } from 'node:crypto';
import { DOCUMENT_KINDS, HIGHEST_PROTECTION_DOCUMENTS, RESTRICTED_DOCUMENTS } from '@lending/shared';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { sha256Hex, safeEqual } from '../../infrastructure/encryption/envelope';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { DomainError, forbidden, notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';
import { clamScan, pdfActiveContent, sanitiseImage, sniff } from './file-safety';

type Cls = 'PROTECTED' | 'RESTRICTED' | 'HIGHEST';
export const classify = (kind: string): Cls => ((HIGHEST_PROTECTION_DOCUMENTS as string[]).includes(kind) ? 'HIGHEST' : (RESTRICTED_DOCUMENTS as string[]).includes(kind) ? 'RESTRICTED' : 'PROTECTED');

@Injectable()
export class DocumentService {
  private readonly log = new Logger('DocumentService');
  constructor(private readonly prisma: PrismaService, private readonly storage: ObjectStorage, private readonly fe: FieldEncryption, private readonly audit: AuditService, private readonly policy: PolicyService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  async upload(auth: AuthContext, meta: RequestMeta, a: { file: Express.Multer.File | undefined; kind: string; ownerCustomerId: string; applicationId?: string; loanId?: string; country: string; replaces?: string }) {
    if (!a.file) throw new DomainError('NO_FILE', 'Please choose a file', 422);
    if (!(DOCUMENT_KINDS as readonly string[]).includes(a.kind)) throw new DomainError('INVALID_KIND', 'Unknown document type', 422);
    if (a.file.size > this.cfg.MAX_UPLOAD_MB * 1024 * 1024) throw new DomainError('FILE_TOO_LARGE', `Files must be under ${this.cfg.MAX_UPLOAD_MB} MB`, 413);
    if (a.kind === 'SELFIE_LIVENESS' || a.kind === 'SELFIE_LIVENESS_VIDEO') {
      // the facial check is only ever recorded after explicit biometric consent
      const consented = await this.prisma.consentRecord.findFirst({ where: { customerId: a.ownerCustomerId, purpose: 'BIOMETRIC_LIVENESS', granted: true, withdrawnAt: null } });
      if (!consented) throw new DomainError('BIOMETRIC_CONSENT_REQUIRED', 'Please consent to the facial check before recording it', 422);
    }
    const kind = sniff(a.file.buffer);
    if (kind && a.kind === 'SELFIE_LIVENESS_VIDEO' && !kind.mime.startsWith('video/')) throw new DomainError('UNSUPPORTED_FILE', 'The liveness check must be a video recording', 415);
    if (!kind) throw new DomainError('UNSUPPORTED_FILE', 'Only PDF, JPEG, PNG (and selfie video) files are accepted', 415);
    let body = a.file.buffer;
    let sanitised = false;
    try {
      if (kind.ext === 'pdf') {
        const active = pdfActiveContent(body);
        if (active.length) throw new DomainError('ACTIVE_CONTENT', 'This PDF contains scripts or embedded content and cannot be accepted. Please upload a flattened/printed copy.', 422);
      } else if (kind.mime.startsWith('video/')) {
        if (a.kind !== 'SELFIE_LIVENESS_VIDEO') throw new DomainError('UNSUPPORTED_FILE', 'Video is only accepted for the selfie liveness check', 415);
        // video is not re-encoded; it is still virus-scanned and envelope-encrypted like every other document
      } else { body = await sanitiseImage(body, kind); sanitised = true; }
    } catch (e) {
      if (e instanceof DomainError) throw e;
      const m = (e as Error).message;
      throw new DomainError(m === 'IMAGE_TOO_SMALL' ? 'IMAGE_TOO_SMALL' : 'CORRUPT_FILE', m === 'IMAGE_TOO_SMALL' ? 'The image is too small to be legible. Please upload a clearer photo.' : 'This file could not be read. Please try another.', 422);
    }
    const scan = this.cfg.MALWARE_SCAN_REQUIRED
  ? await clamScan(this.cfg.CLAMAV_HOST, this.cfg.CLAMAV_PORT, body)
  : { status: 'CLEAN' as const };

    const cls = classify(a.kind);
    const documentId = a.replaces ?? randomUUID();
    const prior = a.replaces ? await this.prisma.document.findFirst({ where: { id: a.replaces, ownerCustomerId: a.ownerCustomerId } }) : null;
    const version = (prior?.currentVersion ?? 0) + 1;
    const blob = await this.fe.envelope.encrypt(body, this.cfg.KMS_KEY_ID_DOCUMENTS, `doc|${documentId}|${version}`);
    const storageKey = `docs/${a.country}/${new Date().getUTCFullYear()}/${randomUUID()}`;
    await this.storage.put(storageKey, Buffer.from(blob.ciphertext, 'base64url'), { contentType: 'application/octet-stream' });

    const doc = await this.prisma.$transaction(async (tx) => {
      const d = prior
        ? await tx.document.update({ where: { id: prior.id }, data: { currentVersion: version, status: 'CLEAN' } })
        : await tx.document.create({ data: { id: documentId, ownerCustomerId: a.ownerCustomerId, applicationId: a.applicationId, loanId: a.loanId, kind: a.kind, classification: cls, status: 'CLEAN' } });
      if (prior) await tx.documentVersion.updateMany({ where: { documentId: prior.id, supersededAt: null }, data: { supersededAt: new Date() } });
      await tx.documentVersion.create({ data: { documentId: d.id, version, storageKey, mimeType: kind.mime, sizeBytes: body.length, sha256: sha256Hex(body), iv: blob.iv, authTag: blob.authTag, wrappedDek: blob.wrappedDek, keyId: blob.keyId, scanStatus: scan.status === 'CLEAN' ? 'CLEAN' : 'ERROR', scannedAt: new Date(), sanitised, uploadedBy: auth.user.id } });
      await tx.documentAccessEvent.create({ data: { documentId: d.id, actorId: auth.user.id, actorType: auth.user.type, action: 'UPLOAD', ip: meta.ip, result: 'SUCCESS' } });
      if (a.applicationId) await tx.documentRequest.updateMany({ where: { applicationId: a.applicationId, kind: a.kind, status: 'OPEN' }, data: { status: 'FULFILLED', fulfilledByDocumentId: d.id } });
      return d;
    });
    await this.audit.record({ event: 'DOCUMENT_UPLOADED', ...this.audit.fromAuth(auth, meta), customerId: a.ownerCustomerId, resource: 'document', resourceId: doc.id, action: 'CREATE', details: { kind: a.kind, classification: cls, version, sanitised } });
    return { id: doc.id, kind: doc.kind, classification: cls, version, status: doc.status };
  }

  // ---- access control for reads
  // Staff no longer have to type a reason to open a document: the permission check is unchanged and every view / download is still
  // written to the audit trail and the document access log with the staff member, IP and time. A reason may still be supplied (optional).
  private async authorise(auth: AuthContext, docId: string) {
    const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
    if (!doc || doc.deletedAt || !doc.versions[0]) throw notFound('Document');
    if (auth.user.type === 'CUSTOMER') {
      if (doc.ownerCustomerId !== auth.customerId) throw notFound('Document'); // do not reveal existence
      if (doc.classification === 'HIGHEST') throw forbidden('Identity evidence cannot be downloaded again. Upload a replacement if needed.', 'WRITE_ONLY_DOCUMENT');
      return doc;
    }
    const country = doc.applicationId ? (await this.prisma.application.findUnique({ where: { id: doc.applicationId }, select: { country: true } }))?.country : null;
    if (doc.classification === 'HIGHEST') this.policy.assert(auth, 'document:download_sensitive', { country });
    else this.policy.assert(auth, 'document:read', { country });
    return doc;
  }

  /**
   * Customers only ever see files they uploaded themselves. Identity evidence (ID photos, facial-check screenshots and recordings) and
   * server-generated files (agreements, statements) are never listed here — generated files have their own list on the Documents page.
   * Staff see everything they are permitted to read.
   */
  async list(auth: AuthContext, q: { applicationId?: string; loanId?: string; customerId?: string }) {
    const where: any = { deletedAt: null, status: { not: 'DELETED' }, ...(q.applicationId ? { applicationId: q.applicationId } : {}), ...(q.loanId ? { loanId: q.loanId } : {}), ...(q.customerId ? { ownerCustomerId: q.customerId } : {}) };
    const customer = auth.user.type === 'CUSTOMER';
    if (customer) { where.ownerCustomerId = auth.customerId; where.classification = { not: 'HIGHEST' }; where.title = null; }
    else if (!auth.permissions.has('document:read')) throw forbidden();
    const rows = await this.prisma.document.findMany({ where, orderBy: { createdAt: 'desc' }, include: { versions: { orderBy: { version: 'desc' }, take: 1, select: { mimeType: true, sizeBytes: true, scanStatus: true, createdAt: true, sanitised: true } } }, take: 200 });
    const canDelete = !customer && auth.permissions.has('document:delete');
    return rows.map((d) => ({ id: d.id, kind: d.kind, classification: d.classification, status: d.status, version: d.currentVersion, applicationId: d.applicationId, loanId: d.loanId, createdAt: d.createdAt, legalHold: d.legalHold, canDelete: customer ? d.classification !== 'HIGHEST' && !d.legalHold : canDelete && !d.legalHold, file: d.versions[0] }));
  }

  /** API-signed, short-lived (default 60s), single-session-bound download token. The object in storage is ciphertext, so a
   *  raw storage URL would be useless — downloads are decrypted & integrity-checked by the API.
   *  `disposition` decides what the browser does with the bytes: 'inline' (default) opens the file in the browser tab;
   *  'attachment' saves it to disk. */
  async issueDownloadToken(auth: AuthContext, meta: RequestMeta, docId: string, opts: { reason?: string; disposition?: 'inline' | 'attachment' } = {}) {
    const disposition = opts.disposition === 'attachment' ? 'attachment' : 'inline';
    const doc = await this.authorise(auth, docId);
    const exp = Math.floor(Date.now() / 1000) + this.cfg.DOWNLOAD_URL_TTL_SEC;
    const payload = Buffer.from(JSON.stringify({ d: docId, v: doc.versions[0].version, u: auth.user.id, s: auth.session.id, e: exp, r: opts.reason ?? null, m: disposition })).toString('base64url');
    const sig = createHmac('sha256', this.cfg.SESSION_SECRET).update(payload).digest('base64url');
    await this.audit.record({ event: 'DOCUMENT_DOWNLOAD_AUTHORISED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'VIEW', reason: opts.reason ?? null, details: { classification: doc.classification, disposition } });
    await this.prisma.documentAccessEvent.create({ data: { documentId: docId, actorId: auth.user.id, actorType: auth.user.type, action: 'SIGNED_URL_ISSUED', reason: opts.reason, ip: meta.ip, result: 'SUCCESS' } });
    // staff downloads go through /admin/… so the guard resolves the STAFF session cookie (customer and staff sessions are separate audiences)
    return { url: `/api/v1${auth.user.type === 'STAFF' ? '/admin' : ''}/documents/download/${payload}.${sig}`, expiresInSec: this.cfg.DOWNLOAD_URL_TTL_SEC, disposition };
  }

  async download(auth: AuthContext, meta: RequestMeta, token: string) {
    const [payload, sig] = token.split('.');
    const expect = createHmac('sha256', this.cfg.SESSION_SECRET).update(payload ?? '').digest('base64url');
    if (!payload || !sig || !safeEqual(sig, expect)) throw forbidden('Invalid download link');
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (p.e < Math.floor(Date.now() / 1000)) throw new DomainError('LINK_EXPIRED', 'This download link has expired', 410);
    if (p.u !== auth.user.id || p.s !== auth.session.id) throw forbidden('This link was issued to a different session');
    const doc = await this.authorise(auth, p.d);
    const ver = await this.prisma.documentVersion.findUnique({ where: { documentId_version: { documentId: p.d, version: p.v } } });
    if (!ver) throw notFound('Document');
    // fail closed: record access BEFORE releasing bytes
    await this.audit.record({ event: 'DOCUMENT_DOWNLOADED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: doc.id, action: p.m === 'attachment' ? 'DOWNLOAD' : 'VIEW', reason: p.r, details: { classification: doc.classification, version: ver.version, disposition: p.m ?? 'attachment' } });
    const cipher = await this.storage.get(ver.storageKey);
    const plain = await this.fe.envelope.decrypt({ ciphertext: cipher.toString('base64url'), iv: ver.iv, authTag: ver.authTag, wrappedDek: ver.wrappedDek, keyId: ver.keyId }, `doc|${doc.id}|${ver.version}`);
    if (sha256Hex(plain) !== ver.sha256) {
      await this.prisma.documentAccessEvent.create({ data: { documentId: doc.id, actorId: auth.user.id, actorType: auth.user.type, action: 'INTEGRITY_FAILURE', ip: meta.ip, result: 'FAILURE' } });
      await this.audit.record({ event: 'DOCUMENT_INTEGRITY_FAILURE', actorType: 'SYSTEM', resource: 'document', resourceId: doc.id, action: 'VERIFY', result: 'FAILURE' });
      throw new DomainError('INTEGRITY_FAILURE', 'This document failed an integrity check and has been flagged', 500);
    }
    await this.prisma.documentAccessEvent.create({ data: { documentId: doc.id, actorId: auth.user.id, actorType: auth.user.type, action: 'DOWNLOAD', reason: p.r, ip: meta.ip, result: 'SUCCESS' } });
    const ext = ({ 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'video/webm': 'webm', 'video/mp4': 'mp4' } as Record<string, string>)[ver.mimeType] ?? 'bin';
    return { buffer: plain, mime: ver.mimeType, disposition: (p.m === 'attachment' ? 'attachment' : 'inline') as 'inline' | 'attachment', filename: `${doc.kind.toLowerCase()}-v${ver.version}.${ext}` };
  }

  /**
   * Permanently deletes a document everywhere: every version's ciphertext is removed from object storage (all B2 versions and hide markers,
   * verified gone) and the version rows holding the wrapped encryption keys are erased, so the file cannot be recovered. A tombstone row
   * (no content) is kept because the access log is append-only and references it; the audit trail records who deleted what and when.
   * Storage is deleted FIRST: if B2 refuses, nothing is changed in the database and the caller gets an error rather than a false "deleted".
   */
  async remove(auth: AuthContext, meta: RequestMeta, docId: string, reason?: string) {
    const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: true } });
    if (!doc || doc.deletedAt) throw notFound('Document');
    const customer = auth.user.type === 'CUSTOMER';
    let country: string | null = null;
    if (doc.applicationId) { const app = await this.prisma.application.findUnique({ where: { id: doc.applicationId }, select: { country: true, status: true } }); country = app?.country ?? null; if (customer && app && app.status !== 'DRAFT') throw new DomainError('APPLICATION_LOCKED', 'This file belongs to a submitted application and can no longer be deleted. Message us if it is wrong.', 409); }
    if (customer) {
      if (doc.ownerCustomerId !== auth.customerId) throw notFound('Document');
      if (doc.classification === 'HIGHEST') throw forbidden('Identity evidence is managed by the verification process. Redo the step to replace it.', 'WRITE_ONLY_DOCUMENT');
    } else this.policy.assert(auth, 'document:delete', { country });
    if (doc.legalHold) throw new DomainError('LEGAL_HOLD', 'This document is under legal hold and cannot be deleted.', 409);
    if (!customer && doc.retentionUntil && doc.retentionUntil > new Date() && !reason) throw new DomainError('RETENTION_ACTIVE', `This document is inside its retention period (until ${doc.retentionUntil.toISOString().slice(0, 10)}). Give a reason to delete it anyway.`, 409);
    const signed = await this.prisma.generatedDocument.findFirst({ where: { storedDocumentId: docId, status: 'SIGNED' }, select: { id: true } });
    if (signed) throw new DomainError('SIGNED_AGREEMENT', 'Signed agreements are legal records and cannot be deleted.', 409);

    const keys = doc.versions.map((v) => v.storageKey);
    const res = await this.storage.deleteMany(keys);
    if (res.failed.length) {
      await this.audit.record({ event: 'DOCUMENT_DELETE_FAILED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'DELETE', result: 'FAILURE', details: { failed: res.failed.length } });
      throw new DomainError('STORAGE_DELETE_FAILED', 'The file could not be removed from storage, so nothing was deleted. Please try again.', 502);
    }
    await this.prisma.$transaction([
      this.prisma.documentVersion.deleteMany({ where: { documentId: docId } }),
      this.prisma.document.update({ where: { id: docId }, data: { deletedAt: new Date(), status: 'DELETED' } }),
      this.prisma.documentRequest.updateMany({ where: { fulfilledByDocumentId: docId }, data: { status: 'OPEN', fulfilledByDocumentId: null } }),
    ]);
    await this.prisma.documentAccessEvent.create({ data: { documentId: docId, actorId: auth.user.id, actorType: auth.user.type, action: 'DELETE', reason, ip: meta.ip, result: 'SUCCESS' } });
    await this.audit.record({ event: 'DOCUMENT_DELETED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'DELETE', reason: reason ?? null, details: { kind: doc.kind, classification: doc.classification, versionsRemoved: keys.length } });
    return { ok: true, versionsRemoved: keys.length };
  }

  /** Internal permanent delete (no per-request permission check — callers have already authorised it, e.g. deleting the asset the file belongs to). Same guarantees as remove(). */
  async purge(docId: string, by: { id: string; type: string }, why: string) {
    const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: true } });
    if (!doc || doc.deletedAt || doc.legalHold) return { ok: false };
    const res = await this.storage.deleteMany(doc.versions.map((v) => v.storageKey));
    if (res.failed.length) throw new DomainError('STORAGE_DELETE_FAILED', 'A file could not be removed from storage, so nothing was deleted. Please try again.', 502);
    await this.prisma.$transaction([this.prisma.documentVersion.deleteMany({ where: { documentId: docId } }), this.prisma.document.update({ where: { id: docId }, data: { deletedAt: new Date(), status: 'DELETED' } })]);
    await this.prisma.documentAccessEvent.create({ data: { documentId: docId, actorId: by.id, actorType: by.type, action: 'DELETE', reason: why, result: 'SUCCESS' } });
    await this.audit.record({ event: 'DOCUMENT_DELETED', actorType: by.type as any, actorId: by.id, customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'DELETE', reason: why, details: { kind: doc.kind, versionsRemoved: doc.versions.length } });
    return { ok: true };
  }

  /** Server-side read for internal engines (e.g. credit report archive) — logged as a service access. */
  async readForService(docId: string, service: string): Promise<Buffer> {
    const doc = await this.prisma.document.findUnique({ where: { id: docId }, include: { versions: { orderBy: { version: 'desc' }, take: 1 } } });
    if (!doc?.versions[0]) throw notFound('Document');
    const v = doc.versions[0];
    const cipher = await this.storage.get(v.storageKey);
    const plain = await this.fe.envelope.decrypt({ ciphertext: cipher.toString('base64url'), iv: v.iv, authTag: v.authTag, wrappedDek: v.wrappedDek, keyId: v.keyId }, `doc|${doc.id}|${v.version}`);
    await this.audit.record({ event: 'DOCUMENT_SERVICE_READ', actorType: 'SERVICE', actorId: service, customerId: doc.ownerCustomerId, resource: 'document', resourceId: doc.id, action: 'VIEW' });
    return plain;
  }

  /** Store a server-generated file (agreements, statements, exports) encrypted, as a document owned by a customer. */
  async storeGenerated(a: { ownerCustomerId: string; kind: string; title: string; content: Buffer; mime: string; country: string; applicationId?: string; loanId?: string; uploadedBy: string }) {
    const id = randomUUID();
    const blob = await this.fe.envelope.encrypt(a.content, this.cfg.KMS_KEY_ID_DOCUMENTS, `doc|${id}|1`);
    const key = `docs/${a.country}/${new Date().getUTCFullYear()}/${randomUUID()}`;
    await this.storage.put(key, Buffer.from(blob.ciphertext, 'base64url'));
    await this.prisma.document.create({ data: { id, ownerCustomerId: a.ownerCustomerId, applicationId: a.applicationId, loanId: a.loanId, kind: a.kind, title: a.title, classification: 'RESTRICTED', status: 'CLEAN', versions: { create: { version: 1, storageKey: key, mimeType: a.mime, sizeBytes: a.content.length, sha256: sha256Hex(a.content), iv: blob.iv, authTag: blob.authTag, wrappedDek: blob.wrappedDek, keyId: blob.keyId, scanStatus: 'CLEAN', scannedAt: new Date(), uploadedBy: a.uploadedBy } } } });
    return id;
  }

  async review(auth: AuthContext, meta: RequestMeta, docId: string, accepted: boolean, reason: string) {
    const doc = await this.prisma.document.findUnique({ where: { id: docId } });
    if (!doc) throw notFound('Document');
    this.policy.assert(auth, 'document:review');
    await this.prisma.document.update({ where: { id: docId }, data: { status: accepted ? 'CLEAN' : 'REJECTED' } });
    if (!accepted && doc.applicationId) await this.prisma.documentRequest.create({ data: { applicationId: doc.applicationId, kind: doc.kind, reason, requestedBy: auth.user.id } });
    await this.audit.record({ event: accepted ? 'DOCUMENT_ACCEPTED' : 'DOCUMENT_REJECTED', ...this.audit.fromAuth(auth, meta), customerId: doc.ownerCustomerId, resource: 'document', resourceId: docId, action: 'REVIEW', reason });
  }
}