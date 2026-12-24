import { AppConfig } from '../../config/config';
import { VaultPrismaService } from '../database/vault-prisma.service';
import { FieldEncryption } from './field-encryption.service';
import type { KmsProvider } from './kms';
export interface VaultActor {
    id: string;
    service: string;
}
/**
 * Tokenisation vault for highest-protection identifiers. Application tables only ever hold {token, mask}.
 * - separate database/role/credentials and a dedicated KMS key (KMS_KEY_ID_VAULT)
 * - AES-256-GCM envelope encryption, AAD = subject|type|country
 * - every create/reveal/destroy is logged IN THE VAULT too (independent of the main audit trail)
 * - `reveal` requires a consumed two-person approval id (enforced by the caller + recorded here)
 */
export declare class VaultService {
    private readonly db;
    private readonly cfg;
    private readonly log;
    private readonly crypto;
    private readonly blindKey;
    constructor(db: VaultPrismaService, kms: KmsProvider, cfg: AppConfig, _fe: FieldEncryption);
    private aad;
    tokenize(a: {
        subjectId: string;
        country: string;
        idType: string;
        value: string;
        purpose: string;
        actor: VaultActor;
    }): Promise<{
        token: string;
        mask: string;
        blindIndex: string;
    }>;
    /** Never log or cache the return value. Caller must have a consumed two-person approval for HIGHEST data. */
    reveal(token: string, actor: VaultActor, reason: string, twoPersonRequestId: string): Promise<string>;
    /** Internal service use (e.g. credit bureau request with consent). Logged with the calling service name. */
    useForService(token: string, actor: VaultActor, purpose: string): Promise<string>;
    subjectsWithIdentifier(country: string, idType: string, value: string): Promise<string[]>;
    subjectsByBlindIndex(bidx: string): Promise<string[]>;
    /** Crypto-shredding: destroys the wrapped DEK + ciphertext. Irreversible. Used by retention/erasure jobs. */
    destroy(token: string, actor: VaultActor, reason: string): Promise<void>;
    rotate(batch?: number): Promise<number>;
    private event;
}
