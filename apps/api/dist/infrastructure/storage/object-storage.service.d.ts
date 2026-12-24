import { AppConfig } from '../../config/config';
/**
 * Private object storage on Backblaze B2, accessed through B2's S3-compatible API (so the standard AWS SDK is used).
 * Buckets MUST be private. Objects are ALSO encrypted application-side with per-object DEKs before upload, so Backblaze
 * only ever sees ciphertext. Keys never contain user-supplied names. `STORAGE_PROVIDER=local` writes to disk (dev only).
 */
export declare class ObjectStorage {
    private readonly cfg;
    private readonly log;
    private s3?;
    constructor(cfg: AppConfig);
    /** B2 endpoints look like https://s3.us-west-004.backblazeb2.com → region us-west-004 */
    private region;
    private client;
    private localPath;
    private get local();
    put(key: string, body: Buffer, opts?: {
        bucket?: string;
        contentType?: string;
        objectLock?: boolean;
    }): Promise<void>;
    get(key: string, bucket?: string): Promise<Buffer>;
    delete(key: string, bucket?: string): Promise<void>;
    exists(key: string, bucket?: string): Promise<boolean>;
    /** Startup/health probe: confirms the bucket is reachable with the configured credentials. */
    healthy(): Promise<boolean>;
}
