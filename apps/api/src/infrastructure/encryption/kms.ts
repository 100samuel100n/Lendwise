import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Key-management abstraction. The application never holds long-lived key-encryption keys:
 *  - production: AWS KMS (or HSM-backed equivalent) — KEKs never leave the KMS; keys are managed, rotated and
 *    access-controlled independently of application servers and the application database.
 *  - development/tests: LocalKms (HKDF-derived KEKs from an env master key). NOT for production (config refuses it).
 */
export interface DataKey {
  plaintext: Buffer; // 32 bytes — wipe after use
  wrapped: string; // opaque wrapped DEK, safe to store beside the ciphertext
  keyId: string;
}

export interface KmsProvider {
  readonly name: string;
  generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey>;
  decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer>;
}

const b64u = (b: Buffer) => b.toString('base64url');
const fromB64u = (s: string) => Buffer.from(s, 'base64url');
const ctxAad = (ctx: Record<string, string>) => Buffer.from(JSON.stringify(Object.keys(ctx).sort().map((k) => [k, ctx[k]])));

export class LocalKmsProvider implements KmsProvider {
  readonly name = 'local';
  private readonly master: Buffer;
  constructor(masterKeyB64: string) {
    this.master = Buffer.from(masterKeyB64, 'base64');
    if (this.master.length < 32) throw new Error('LOCAL_KMS_MASTER_KEY must decode to at least 32 bytes');
  }
  private kek(keyId: string): Buffer {
    return Buffer.from(hkdfSync('sha256', this.master, Buffer.alloc(0), Buffer.from(`kek:${keyId}`), 32));
  }
  async generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey> {
    const plaintext = randomBytes(32);
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.kek(keyId), iv);
    c.setAAD(ctxAad(context));
    const ct = Buffer.concat([c.update(plaintext), c.final()]);
    return { plaintext, keyId, wrapped: `local.${b64u(iv)}.${b64u(c.getAuthTag())}.${b64u(ct)}` };
  }
  async decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer> {
    const [tag, ivS, tagS, ctS] = wrapped.split('.');
    if (tag !== 'local' || !ctS) throw new Error('Malformed wrapped key');
    const d = createDecipheriv('aes-256-gcm', this.kek(keyId), fromB64u(ivS));
    d.setAAD(ctxAad(context));
    d.setAuthTag(fromB64u(tagS));
    return Buffer.concat([d.update(fromB64u(ctS)), d.final()]);
  }
}

export class AwsKmsProvider implements KmsProvider {
  readonly name = 'aws';
  private client: any;
  constructor(private readonly region: string, private readonly keyAliases: Record<string, string>) {}
  private async kms() {
    if (!this.client) {
      const { KMSClient } = await import('@aws-sdk/client-kms');
      this.client = new KMSClient({ region: this.region });
    }
    return this.client;
  }
  private arn(keyId: string): string {
    return this.keyAliases[keyId] ?? keyId; // logical id -> KMS key ARN/alias from config
  }
  async generateDataKey(keyId: string, context: Record<string, string>): Promise<DataKey> {
    const { GenerateDataKeyCommand } = await import('@aws-sdk/client-kms');
    const out = await (await this.kms()).send(new GenerateDataKeyCommand({ KeyId: this.arn(keyId), KeySpec: 'AES_256', EncryptionContext: context }));
    return { plaintext: Buffer.from(out.Plaintext as Uint8Array), keyId, wrapped: `aws.${Buffer.from(out.CiphertextBlob as Uint8Array).toString('base64url')}` };
  }
  async decryptDataKey(wrapped: string, keyId: string, context: Record<string, string>): Promise<Buffer> {
    const { DecryptCommand } = await import('@aws-sdk/client-kms');
    const [tag, blob] = wrapped.split('.');
    if (tag !== 'aws' || !blob) throw new Error('Malformed wrapped key');
    const out = await (await this.kms()).send(new DecryptCommand({ CiphertextBlob: fromB64u(blob), KeyId: this.arn(keyId), EncryptionContext: context }));
    return Buffer.from(out.Plaintext as Uint8Array);
  }
}
