/**
 * Key-management abstraction. The application never holds long-lived key-encryption keys:
 *  - production: AWS KMS (or HSM-backed equivalent) — KEKs never leave the KMS; keys are managed, rotated and
 *    access-controlled independently of application servers and the application database.
 *  - development/tests: LocalKms (HKDF-derived KEKs from an env master key). NOT for production (config refuses it).
 */
export interface DataKey {
    plaintext: Buffer;
    wrapped: string;
    keyId: string;
}
export interface KmsProvider {
    readonly name: string;
    generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey>;
    decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer>;
}
export declare class LocalKmsProvider implements KmsProvider {
    readonly name = "local";
    private readonly master;
    constructor(masterKeyB64: string);
    private kek;
    generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey>;
    decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer>;
}
export declare class AwsKmsProvider implements KmsProvider {
    private readonly region;
    private readonly keyAliases;
    readonly name = "aws";
    private client;
    constructor(region: string, keyAliases: Record<string, string>);
    private kms;
    private arn;
    generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey>;
    decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer>;
}
