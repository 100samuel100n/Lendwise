import type { Response } from 'express';
import { DocumentService } from './document.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RateLimiter } from '../../infrastructure/redis/redis.module';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class DocumentController {
    private readonly docs;
    private readonly prisma;
    private readonly limiter;
    constructor(docs: DocumentService, prisma: PrismaService, limiter: RateLimiter);
    customerUpload(file: Express.Multer.File, b: {
        kind: string;
        applicationId?: string;
        replaces?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        id: string;
        kind: string;
        classification: "PROTECTED" | "RESTRICTED" | "HIGHEST";
        version: number;
        status: import(".prisma/client").$Enums.DocumentStatus;
    }>;
    myDocs(a: AuthContext, q: any): Promise<{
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
    myUrl(id: string, a: AuthContext, m: RequestMeta): Promise<{
        url: string;
        expiresInSec: number;
    }>;
    staffList(a: AuthContext, q: any): Promise<{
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
    staffUrl(id: string, b: {
        reason?: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        url: string;
        expiresInSec: number;
    }>;
    review(id: string, b: {
        accepted: boolean;
        reason: string;
    }, a: AuthContext, m: RequestMeta): Promise<{
        ok: boolean;
    }>;
    download(token: string, a: AuthContext, m: RequestMeta, res: Response): Promise<void>;
}
