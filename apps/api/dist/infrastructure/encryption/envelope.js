"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EnvelopeCrypto = void 0;
exports.blindIndex = blindIndex;
exports.sha256Hex = sha256Hex;
exports.safeEqual = safeEqual;
exports.randomToken = randomToken;
exports.referenceCode = referenceCode;
const node_crypto_1 = require("node:crypto");
class EnvelopeCrypto {
    kms;
    constructor(kms) {
        this.kms = kms;
    }
    async encrypt(plaintext, keyId, aad) {
        const dek = await this.kms.generateDataKey(keyId, { aad: sha(aad) });
        try {
            const iv = (0, node_crypto_1.randomBytes)(12);
            const c = (0, node_crypto_1.createCipheriv)('aes-256-gcm', dek.plaintext, iv);
            c.setAAD(Buffer.from(aad));
            const ct = Buffer.concat([c.update(plaintext), c.final()]);
            return { ciphertext: ct.toString('base64url'), iv: iv.toString('base64url'), authTag: c.getAuthTag().toString('base64url'), wrappedDek: dek.wrapped, keyId };
        }
        finally {
            dek.plaintext.fill(0);
        }
    }
    async decrypt(blob, aad) {
        const dek = await this.kms.decryptDataKey(blob.wrappedDek, blob.keyId, { aad: sha(aad) });
        try {
            const d = (0, node_crypto_1.createDecipheriv)('aes-256-gcm', dek, Buffer.from(blob.iv, 'base64url'));
            d.setAAD(Buffer.from(aad));
            d.setAuthTag(Buffer.from(blob.authTag, 'base64url'));
            return Buffer.concat([d.update(Buffer.from(blob.ciphertext, 'base64url')), d.final()]);
        }
        finally {
            dek.fill(0);
        }
    }
    /** Re-wrap the DEK under a new KMS key without touching the ciphertext (key rotation). */
    async rewrap(blob, aad, newKeyId) {
        const dek = await this.kms.decryptDataKey(blob.wrappedDek, blob.keyId, { aad: sha(aad) });
        try {
            // generate a new wrapper by encrypting the existing DEK is not possible with GenerateDataKey,
            // so rotation re-encrypts the (small) payload under a fresh DEK.
            const plain = await this.decrypt(blob, aad);
            return await this.encrypt(plain, newKeyId, aad);
        }
        finally {
            dek.fill(0);
        }
    }
    // ---- compact string form for DB columns: v1.<keyId>.<iv>.<tag>.<wrappedDek>.<ct>
    async encryptString(value, keyId, aad) {
        const b = await this.encrypt(Buffer.from(value, 'utf8'), keyId, aad);
        return ['v1', Buffer.from(b.keyId).toString('base64url'), b.iv, b.authTag, Buffer.from(b.wrappedDek).toString('base64url'), b.ciphertext].join('.');
    }
    async decryptString(packed, aad) {
        const [v, k, iv, tag, w, ct] = packed.split('.');
        if (v !== 'v1' || !ct)
            throw new Error('Unsupported encrypted field format');
        const out = await this.decrypt({ keyId: Buffer.from(k, 'base64url').toString(), iv, authTag: tag, wrappedDek: Buffer.from(w, 'base64url').toString(), ciphertext: ct }, aad);
        return out.toString('utf8');
    }
}
exports.EnvelopeCrypto = EnvelopeCrypto;
const sha = (s) => (0, node_crypto_1.createHash)('sha256').update(s).digest('hex').slice(0, 32);
/** Keyed blind index: deterministic, non-reversible lookup value (duplicate detection) using a dedicated HMAC key. */
function blindIndex(key, purpose, normalizedValue) {
    return (0, node_crypto_1.createHmac)('sha256', key).update(`${purpose}\u0000${normalizedValue}`).digest('base64url');
}
function sha256Hex(data) {
    return (0, node_crypto_1.createHash)('sha256').update(data).digest('hex');
}
function safeEqual(a, b) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && (0, node_crypto_1.timingSafeEqual)(x, y);
}
function randomToken(bytes = 32) {
    return (0, node_crypto_1.randomBytes)(bytes).toString('base64url');
}
/** Crockford-base32 reference generator (no I, L, O, U): non-guessable, human-friendly, with a check character. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function referenceCode(prefix, length = 8) {
    const bytes = (0, node_crypto_1.randomBytes)(length);
    let s = '';
    for (const b of bytes)
        s += ALPHABET[b % 32];
    const check = ALPHABET[[...s].reduce((a, c) => (a * 31 + ALPHABET.indexOf(c)) % 32, 7)];
    return `${prefix}-${s.slice(0, 4)}-${s.slice(4)}${check}`;
}
//# sourceMappingURL=envelope.js.map