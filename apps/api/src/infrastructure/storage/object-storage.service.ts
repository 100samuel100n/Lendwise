import { Inject, Injectable, Logger } from '@nestjs/common';
import { mkdir, readFile, rm, writeFile, access } from 'node:fs/promises';
import { dirname, join, normalize } from 'node:path';
import { CONFIG, AppConfig } from '../../config/config';

/**
 * Private object storage on Backblaze B2, accessed through B2's S3-compatible API (so the standard AWS SDK is used).
 * Buckets MUST be private. Objects are ALSO encrypted application-side with per-object DEKs before upload, so Backblaze
 * only ever sees ciphertext. Keys never contain user-supplied names. `STORAGE_PROVIDER=local` writes to disk (dev only).
 */
@Injectable()
export class ObjectStorage {
  private readonly log = new Logger('Storage');
  private s3?: any;
  constructor(@Inject(CONFIG) private readonly cfg: AppConfig) {}

  /** B2 endpoints look like https://s3.us-west-004.backblazeb2.com → region us-west-004 */
  private region(): string {
    if (this.cfg.B2_REGION) return this.cfg.B2_REGION;
    const m = /s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(this.cfg.B2_ENDPOINT ?? '');
    return m?.[1] ?? 'us-west-004';
  }

  private async client() {
    if (!this.s3) {
      const { S3Client } = await import('@aws-sdk/client-s3');
      this.s3 = new S3Client({
        region: this.region(),
        endpoint: this.cfg.B2_ENDPOINT,
        forcePathStyle: true,
        credentials: { accessKeyId: this.cfg.B2_KEY_ID!, secretAccessKey: this.cfg.B2_APPLICATION_KEY! },
        // Newer AWS SDK releases add CRC32 checksums to every request; B2 only supports them where required.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      });
    }
    return this.s3;
  }
  private localPath(bucket: string, key: string) {
    const safe = normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    return join(this.cfg.LOCAL_STORAGE_DIR, bucket, safe);
  }
  private get local() { return this.cfg.STORAGE_PROVIDER === 'local'; }

  async put(key: string, body: Buffer, opts: { bucket?: string; contentType?: string; objectLock?: boolean } = {}): Promise<void> {
    const bucket = opts.bucket ?? this.cfg.B2_BUCKET_DOCUMENTS;
    if (this.local) {
      const p = this.localPath(bucket, key);
      await mkdir(dirname(p), { recursive: true });
      await writeFile(p, body, { mode: 0o600 });
      return;
    }
    const { PutObjectCommand } = await import('@aws-sdk/client-s3');
    const lock = opts.objectLock && this.cfg.B2_AUDIT_LOCK_DAYS > 0
      ? { ObjectLockMode: 'COMPLIANCE' as const, ObjectLockRetainUntilDate: new Date(Date.now() + this.cfg.B2_AUDIT_LOCK_DAYS * 86_400_000) }
      : {};
    await (await this.client()).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: opts.contentType ?? 'application/octet-stream', ServerSideEncryption: 'AES256', ...lock }));
  }

  async get(key: string, bucket = this.cfg.B2_BUCKET_DOCUMENTS): Promise<Buffer> {
    if (this.local) return readFile(this.localPath(bucket, key));
    const { GetObjectCommand } = await import('@aws-sdk/client-s3');
    const out = await (await this.client()).send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    const chunks: Buffer[] = [];
    for await (const c of out.Body as AsyncIterable<Buffer>) chunks.push(Buffer.from(c));
    return Buffer.concat(chunks);
  }

  async delete(key: string, bucket = this.cfg.B2_BUCKET_DOCUMENTS): Promise<void> {
    if (this.local) return rm(this.localPath(bucket, key), { force: true });
    const { DeleteObjectCommand } = await import('@aws-sdk/client-s3');
    await (await this.client()).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  async exists(key: string, bucket = this.cfg.B2_BUCKET_DOCUMENTS): Promise<boolean> {
    try {
      if (this.local) { await access(this.localPath(bucket, key)); return true; }
      const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
      await (await this.client()).send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return true;
    } catch { return false; }
  }

  /** Startup/health probe: confirms the bucket is reachable with the configured credentials. */
  async healthy(): Promise<boolean> {
    if (this.local) return true;
    try {
      const { HeadBucketCommand } = await import('@aws-sdk/client-s3');
      await (await this.client()).send(new HeadBucketCommand({ Bucket: this.cfg.B2_BUCKET_DOCUMENTS }));
      return true;
    } catch (e) { this.log.error(`B2 health check failed: ${(e as Error).message}`); return false; }
  }
}
