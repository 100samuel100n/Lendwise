import type { KmsProvider } from './kms';
/**
 * Envelope encryption with AES-256-GCM (authenticated). A fresh data key (DEK) per record; the DEK is wrapped by
 * the KMS. AAD binds ciphertext to its context (record id / purpose) so blobs cannot be swapped between records.
 */
export interface EncryptedBlob {
    ciphertext: string;
    iv: string;
    authTag: string;
    wrappedDek: string;
    keyId: string;
}
export declare class EnvelopeCrypto {
    private readonly kms;
    constructor(kms: KmsProvider);
    encrypt(plaintext: Buffer, keyId: string, aad: string): Promise<EncryptedBlob>;
    decrypt(blob: EncryptedBlob, aad: string): Promise<Buffer>;
    /** Re-wrap the DEK under a new KMS key without touching the ciphertext (key rotation). */
    rewrap(blob: EncryptedBlob, aad: string, newKeyId: string): Promise<EncryptedBlob>;
    encryptString(value: string, keyId: string, aad: string): Promise<string>;
    decryptString(packed: string, aad: string): Promise<string>;
}
/** Keyed blind index: deterministic, non-reversible lookup value (duplicate detection) using a dedicated HMAC key. */
export declare function blindIndex(key: Buffer, purpose: string, normalizedValue: string): string;
export declare function sha256Hex(data: Buffer | string): string;
export declare function safeEqual(a: string, b: string): boolean;
export declare function randomToken(bytes?: number): string;
export declare function referenceCode(prefix: string, length?: number): string;
