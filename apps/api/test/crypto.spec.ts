import { randomBytes } from 'node:crypto';
import { LocalKmsProvider } from '../src/infrastructure/encryption/kms';
import { EnvelopeCrypto, blindIndex, referenceCode } from '../src/infrastructure/encryption/envelope';

const kms = new LocalKmsProvider(randomBytes(32).toString('base64'));
const env = new EnvelopeCrypto(kms);

describe('envelope encryption', () => {
  it('round-trips and binds ciphertext to its AAD', async () => {
    const blob = await env.encrypt(Buffer.from('123-45-6789'), 'vault-v1', 'cust1|SSN|US');
    expect(blob.ciphertext).not.toContain('123');
    expect((await env.decrypt(blob, 'cust1|SSN|US')).toString()).toBe('123-45-6789');
    await expect(env.decrypt(blob, 'cust2|SSN|US')).rejects.toBeTruthy(); // swapped context fails
  });
  it('detects tampering', async () => {
    const blob = await env.encrypt(Buffer.from('secret'), 'fields-v1', 'a');
    const bad = { ...blob, ciphertext: Buffer.from('x'.repeat(6)).toString('base64url') };
    await expect(env.decrypt(bad, 'a')).rejects.toBeTruthy();
  });
  it('uses a fresh DEK/IV per record', async () => {
    const a = await env.encrypt(Buffer.from('same'), 'k', 'x');
    const b = await env.encrypt(Buffer.from('same'), 'k', 'x');
    expect(a.ciphertext).not.toEqual(b.ciphertext);
    expect(a.wrappedDek).not.toEqual(b.wrappedDek);
  });
  it('string form round-trips and rewraps under a new key id', async () => {
    const s = await env.encryptString('GB29NWBK60161331926819', 'fields-v1', 'bank|1');
    expect(await env.decryptString(s, 'bank|1')).toBe('GB29NWBK60161331926819');
    const blob = await env.encrypt(Buffer.from('abc'), 'fields-v1', 'z');
    const re = await env.rewrap(blob, 'z', 'fields-v2');
    expect(re.keyId).toBe('fields-v2');
    expect((await env.decrypt(re, 'z')).toString()).toBe('abc');
  });
  it('blind index is deterministic per key and purpose', () => {
    const k = randomBytes(32);
    expect(blindIndex(k, 'ssn', '123456789')).toBe(blindIndex(k, 'ssn', '123456789'));
    expect(blindIndex(k, 'ssn', '123456789')).not.toBe(blindIndex(k, 'sin', '123456789'));
    expect(blindIndex(randomBytes(32), 'ssn', '123456789')).not.toBe(blindIndex(k, 'ssn', '123456789'));
  });
  it('reference codes are well-formed and unique', () => {
    const set = new Set(Array.from({ length: 500 }, () => referenceCode('APP')));
    expect(set.size).toBe(500);
    expect([...set][0]).toMatch(/^APP-[0-9A-Z]{4}-[0-9A-Z]{5}$/);
  });
});
