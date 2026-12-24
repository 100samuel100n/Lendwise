import { AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ObjectStorage } from '../../infrastructure/storage/object-storage.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import type { AuthContext, RequestMeta } from '../../common/types';
type Cls = 'PROTECTED' | 'RESTRICTED' | 'HIGHEST';
export declare const classify: (kind: string) => Cls;
export declare class DocumentService {
    private readonly prisma;
    private readonly storage;
    private readonly fe;
    private readonly audit;
    private readonly policy;
    private readonly cfg;
    constructor(prisma: PrismaService, storage: ObjectStorage, fe: FieldEncryption, audit: AuditService, policy: PolicyService, cfg: AppConfig);
    upload(auth: AuthContext, meta: RequestMeta, a: {
        file: Express.Multer.File | undefined;
        kind: string;
        ownerCustomerId: string;
        applicationId?: string;
        loanId?: string;
        country: string;
        replaces?: string;
    }): Promise<{
        id: string;
        kind: string;
        classification: Cls;
        version: number;
        status: import(".prisma/client").$Enums.DocumentStatus;
    }>;
    private authorise;
    list(auth: AuthContext, q: {
        applicationId?: string;
        loanId?: string;
        customerId?: string;
    }): Promise<{
        id: string;
        kind: string;
        classification: import(".prisma/client").$Enums.DataClass;
        status: import(".prisma/client").$Enums.DocumentStatus;
        version: number;
        applicationId: string | null;
        loanId: string | null;
        createdAt: Date;
        file: {
            createdAt: Date;
            sanitised: boolean;
            mimeType: string;
            sizeBytes: number;
            scanStatus: string;
        };
    }[]>;
    /** API-signed, short-lived (default 60s), single-session-bound download token. The object in storage is ciphertext, so a
     *  raw storage URL would be useless — downloads are decrypted & integrity-checked by the API. */
    issueDownloadToken(auth: AuthContext, meta: RequestMeta, docId: string, reason?: string): Promise<{
        url: string;
        expiresInSec: number;
    }>;
    download(auth: AuthContext, meta: RequestMeta, token: string): Promise<{
        buffer: Buffer<ArrayBufferLike>;
        mime: string;
        filename: string;
    }>;
    /** Server-side read for internal engines (e.g. credit report archive) — logged as a service access. */
    readForService(docId: string, service: string): Promise<Buffer>;
    /** Store a server-generated file (agreements, statements, exports) encrypted, as a document owned by a customer. */
    storeGenerated(a: {
        ownerCustomerId: string;
        kind: string;
        title: string;
        content: Buffer;
        mime: string;
        country: string;
        applicationId?: string;
        loanId?: string;
        uploadedBy: string;
    }): Promise<`${string}-${string}-${string}-${string}-${string}`>;
    review(auth: AuthContext, meta: RequestMeta, docId: string, accepted: boolean, reason: string): Promise<void>;
}
export {};
