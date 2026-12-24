import { PrismaService } from '../../infrastructure/database/prisma.service';
import { FieldEncryption } from '../../infrastructure/encryption/field-encryption.service';
import { VaultService } from '../../infrastructure/encryption/vault.service';
import { AuditService } from '../audit/audit.service';
import { ModelsService } from './models.service';
import type { AuthContext, RequestMeta } from '../../common/types';
export declare class FraudService {
    private readonly prisma;
    private readonly fe;
    private readonly vault;
    private readonly audit;
    private readonly models;
    constructor(prisma: PrismaService, fe: FieldEncryption, vault: VaultService, audit: AuditService, models: ModelsService);
    /** Build blind-index fingerprints so duplicates can be found without decrypting anything. */
    fingerprint(applicationId: string, identifierBlindIdx?: string | null): Promise<{
        applicationId: string;
        customerId: string;
        identifierBlindIdx: string | null;
        emailHash: string;
        phoneHash: string | null;
        deviceHash: string | null;
        ipHash: string | null;
        nameHash: string;
        addressDobHash: string | null;
        docHashes: string[];
    }>;
    assess(applicationId: string): Promise<import("@lending/engine").FraudRiskResult>;
    alerts(q: {
        status?: string;
        take: number;
        skip: number;
    }): import(".prisma/client").Prisma.PrismaPromise<{
        status: string;
        id: string;
        createdAt: Date;
        score: number;
        customerId: string;
        band: string;
        outcome: string | null;
        closedAt: Date | null;
        applicationId: string | null;
        assignedToId: string | null;
        caseId: string | null;
        ruleHits: import("@prisma/client/runtime/library").JsonValue;
    }[]>;
    resolve(auth: AuthContext, meta: RequestMeta, id: string, outcome: 'CONFIRMED' | 'FALSE_POSITIVE', note: string): Promise<void>;
}
