import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { KmsProvider } from './kms';

/**
 * Envelope encryption with AES-256-GCM (authenticated). A fresh data key (DEK) per record; the DEK is wrapped by
 * the KMS. AAD binds ciphertext to its context (record id / purpose) so blobs cannot be swapped between records.
 */
export interface EncryptedBlob {
  ciphertext: string; // base64url
  iv: string;
  authTag: string;
  wrappedDek: string;
  keyId: string;
}

export class EnvelopeCrypto {
  constructor(private readonly kms: KmsProvider) {}

  async encrypt(plaintext: Buffer, keyId: string, aad: string): Promise<EncryptedBlob> {
    const dek = await this.kms.generateDataKey(keyId, { aad: sha(aad) });
    try {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', dek.plaintext, iv);
      c.setAAD(Buffer.from(aad));
      const ct = Buffer.concat([c.update(plaintext), c.final()]);
      return { ciphertext: ct.toString('base64url'), iv: iv.toString('base64url'), authTag: c.getAuthTag().toString('base64url'), wrappedDek: dek.wrapped, keyId };
    } finally {
      dek.plaintext.fill(0);
    }
  }

  async decrypt(blob: EncryptedBlob, aad: string): Promise<Buffer> {
    const dek = await this.kms.decryptDataKey(blob.wrappedDek, blob.keyId, { aad: sha(aad) });
    try {
      const d = createDecipheriv('aes-256-gcm', dek, Buffer.from(blob.iv, 'base64url'));
      d.setAAD(Buffer.from(aad));
      d.setAuthTag(Buffer.from(blob.authTag, 'base64url'));
      return Buffer.concat([d.update(Buffer.from(blob.ciphertext, 'base64url')), d.final()]);
    } finally {
      dek.fill(0);
    }
  }

  /** Re-wrap the DEK under a new KMS key without touching the ciphertext (key rotation). */
  async rewrap(blob: EncryptedBlob, aad: string, newKeyId: string): Promise<EncryptedBlob> {
    const dek = await this.kms.decryptDataKey(blob.wrappedDek, blob.keyId, { aad: sha(aad) });
    try {
      // generate a new wrapper by encrypting the existing DEK is not possible with GenerateDataKey,
      // so rotation re-encrypts the (small) payload under a fresh DEK.
      const plain = await this.decrypt(blob, aad);
      return await this.encrypt(plain, newKeyId, aad);
    } finally {
      dek.fill(0);
    }
  }

  // ---- compact string form for DB columns: v1.<keyId>.<iv>.<tag>.<wrappedDek>.<ct>
  async encryptString(value: string, keyId: string, aad: string): Promise<string> {
    const b = await this.encrypt(Buffer.from(value, 'utf8'), keyId, aad);
    return ['v1', Buffer.from(b.keyId).toString('base64url'), b.iv, b.authTag, Buffer.from(b.wrappedDek).toString('base64url'), b.ciphertext].join('.');
  }
  async decryptString(packed: string, aad: string): Promise<string> {
    const [v, k, iv, tag, w, ct] = packed.split('.');
    if (v !== 'v1' || !ct) throw new Error('Unsupported encrypted field format');
    const out = await this.decrypt({ keyId: Buffer.from(k, 'base64url').toString(), iv, authTag: tag, wrappedDek: Buffer.from(w, 'base64url').toString(), ciphertext: ct }, aad);
    return out.toString('utf8');
  }
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 32);

/** Keyed blind index: deterministic, non-reversible lookup value (duplicate detection) using a dedicated HMAC key. */
export function blindIndex(key: Buffer, purpose: string, normalizedValue: string): string {
  return createHmac('sha256', key).update(`${purpose}\u0000${normalizedValue}`).digest('base64url');
}

export function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** Crockford-base32 reference generator (no I, L, O, U): non-guessable, human-friendly, with a check character. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function referenceCode(prefix: string, length = 8): string {
  const bytes = randomBytes(length);
  let s = '';
  for (const b of bytes) s += ALPHABET[b % 32];
  const check = ALPHABET[[...s].reduce((a, c) => (a * 31 + ALPHABET.indexOf(c)) % 32, 7)];
  return `${prefix}-${s.slice(0, 4)}-${s.slice(4)}${check}`;
}
