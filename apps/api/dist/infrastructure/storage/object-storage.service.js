"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ObjectStorage = void 0;
const common_1 = require("@nestjs/common");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const config_1 = require("../../config/config");
/**
 * Private object storage on Backblaze B2, accessed through B2's S3-compatible API (so the standard AWS SDK is used).
 * Buckets MUST be private. Objects are ALSO encrypted application-side with per-object DEKs before upload, so Backblaze
 * only ever sees ciphertext. Keys never contain user-supplied names. `STORAGE_PROVIDER=local` writes to disk (dev only).
 */
let ObjectStorage = class ObjectStorage {
    cfg;
    log = new common_1.Logger('Storage');
    s3;
    constructor(cfg) {
        this.cfg = cfg;
    }
    /** B2 endpoints look like https://s3.us-west-004.backblazeb2.com → region us-west-004 */
    region() {
        if (this.cfg.B2_REGION)
            return this.cfg.B2_REGION;
        const m = /s3\.([a-z0-9-]+)\.backblazeb2\.com/i.exec(this.cfg.B2_ENDPOINT ?? '');
        return m?.[1] ?? 'us-west-004';
    }
    async client() {
        if (!this.s3) {
            const { S3Client } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
            this.s3 = new S3Client({
                region: this.region(),
                endpoint: this.cfg.B2_ENDPOINT,
                forcePathStyle: true,
                credentials: { accessKeyId: this.cfg.B2_KEY_ID, secretAccessKey: this.cfg.B2_APPLICATION_KEY },
                // Newer AWS SDK releases add CRC32 checksums to every request; B2 only supports them where required.
                requestChecksumCalculation: 'WHEN_REQUIRED',
                responseChecksumValidation: 'WHEN_REQUIRED',
            });
        }
        return this.s3;
    }
    localPath(bucket, key) {
        const safe = (0, node_path_1.normalize)(key).replace(/^(\.\.(\/|\\|$))+/, '');
        return (0, node_path_1.join)(this.cfg.LOCAL_STORAGE_DIR, bucket, safe);
    }
    get local() { return this.cfg.STORAGE_PROVIDER === 'local'; }
    async put(key, body, opts = {}) {
        const bucket = opts.bucket ?? this.cfg.B2_BUCKET_DOCUMENTS;
        if (this.local) {
            const p = this.localPath(bucket, key);
            await (0, promises_1.mkdir)((0, node_path_1.dirname)(p), { recursive: true });
            await (0, promises_1.writeFile)(p, body, { mode: 0o600 });
            return;
        }
        const { PutObjectCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
        const lock = opts.objectLock && this.cfg.B2_AUDIT_LOCK_DAYS > 0
            ? { ObjectLockMode: 'COMPLIANCE', ObjectLockRetainUntilDate: new Date(Date.now() + this.cfg.B2_AUDIT_LOCK_DAYS * 86_400_000) }
            : {};
        await (await this.client()).send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: opts.contentType ?? 'application/octet-stream', ServerSideEncryption: 'AES256', ...lock }));
    }
    async get(key, bucket = this.cfg.B2_BUCKET_DOCUMENTS) {
        if (this.local)
            return (0, promises_1.readFile)(this.localPath(bucket, key));
        const { GetObjectCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
        const out = await (await this.client()).send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        const chunks = [];
        for await (const c of out.Body)
            chunks.push(Buffer.from(c));
        return Buffer.concat(chunks);
    }
    async delete(key, bucket = this.cfg.B2_BUCKET_DOCUMENTS) {
        if (this.local)
            return (0, promises_1.rm)(this.localPath(bucket, key), { force: true });
        const { DeleteObjectCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
        await (await this.client()).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    }
    async exists(key, bucket = this.cfg.B2_BUCKET_DOCUMENTS) {
        try {
            if (this.local) {
                await (0, promises_1.access)(this.localPath(bucket, key));
                return true;
            }
            const { HeadObjectCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
            await (await this.client()).send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
            return true;
        }
        catch {
            return false;
        }
    }
    /** Startup/health probe: confirms the bucket is reachable with the configured credentials. */
    async healthy() {
        if (this.local)
            return true;
        try {
            const { HeadBucketCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-s3')));
            await (await this.client()).send(new HeadBucketCommand({ Bucket: this.cfg.B2_BUCKET_DOCUMENTS }));
            return true;
        }
        catch (e) {
            this.log.error(`B2 health check failed: ${e.message}`);
            return false;
        }
    }
};
exports.ObjectStorage = ObjectStorage;
exports.ObjectStorage = ObjectStorage = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [Object])
], ObjectStorage);
//# sourceMappingURL=object-storage.service.js.map