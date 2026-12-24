import { AppConfig } from '../../config/config';
import { KmsProvider } from './kms';
import { EnvelopeCrypto } from './envelope';
export declare const KMS: unique symbol;
export declare function createKms(c: AppConfig): KmsProvider;
/** Field-level authenticated encryption for RESTRICTED data kept in the main DB (bank accounts, TOTP secrets). */
export declare class FieldEncryption {
    private readonly cfg;
    readonly envelope: EnvelopeCrypto;
    private readonly blindKey;
    constructor(kms: KmsProvider, cfg: AppConfig);
    encrypt(value: string, aad: string): Promise<string>;
    decrypt(packed: string, aad: string): Promise<string>;
    blind(purpose: string, value: string): string;
}
