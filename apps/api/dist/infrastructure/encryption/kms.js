"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.AwsKmsProvider = exports.LocalKmsProvider = void 0;
const node_crypto_1 = require("node:crypto");
const b64u = (b) => b.toString('base64url');
const fromB64u = (s) => Buffer.from(s, 'base64url');
const ctxAad = (ctx) => Buffer.from(JSON.stringify(Object.keys(ctx).sort().map((k) => [k, ctx[k]])));
class LocalKmsProvider {
    name = 'local';
    master;
    constructor(masterKeyB64) {
        this.master = Buffer.from(masterKeyB64, 'base64');
        if (this.master.length < 32)
            throw new Error('LOCAL_KMS_MASTER_KEY must decode to at least 32 bytes');
    }
    kek(keyId) {
        return Buffer.from((0, node_crypto_1.hkdfSync)('sha256', this.master, Buffer.alloc(0), Buffer.from(`kek:${keyId}`), 32));
    }
    async generateDataKey(keyId, context) {
        const plaintext = (0, node_crypto_1.randomBytes)(32);
        const iv = (0, node_crypto_1.randomBytes)(12);
        const c = (0, node_crypto_1.createCipheriv)('aes-256-gcm', this.kek(keyId), iv);
        c.setAAD(ctxAad(context));
        const ct = Buffer.concat([c.update(plaintext), c.final()]);
        return { plaintext, keyId, wrapped: `local.${b64u(iv)}.${b64u(c.getAuthTag())}.${b64u(ct)}` };
    }
    async decryptDataKey(wrapped, keyId, context) {
        const [tag, ivS, tagS, ctS] = wrapped.split('.');
        if (tag !== 'local' || !ctS)
            throw new Error('Malformed wrapped key');
        const d = (0, node_crypto_1.createDecipheriv)('aes-256-gcm', this.kek(keyId), fromB64u(ivS));
        d.setAAD(ctxAad(context));
        d.setAuthTag(fromB64u(tagS));
        return Buffer.concat([d.update(fromB64u(ctS)), d.final()]);
    }
}
exports.LocalKmsProvider = LocalKmsProvider;
class AwsKmsProvider {
    region;
    keyAliases;
    name = 'aws';
    client;
    constructor(region, keyAliases) {
        this.region = region;
        this.keyAliases = keyAliases;
    }
    async kms() {
        if (!this.client) {
            const { KMSClient } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-kms')));
            this.client = new KMSClient({ region: this.region });
        }
        return this.client;
    }
    arn(keyId) {
        return this.keyAliases[keyId] ?? keyId; // logical id -> KMS key ARN/alias from config
    }
    async generateDataKey(keyId, context) {
        const { GenerateDataKeyCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-kms')));
        const out = await (await this.kms()).send(new GenerateDataKeyCommand({ KeyId: this.arn(keyId), KeySpec: 'AES_256', EncryptionContext: context }));
        return { plaintext: Buffer.from(out.Plaintext), keyId, wrapped: `aws.${Buffer.from(out.CiphertextBlob).toString('base64url')}` };
    }
    async decryptDataKey(wrapped, keyId, context) {
        const { DecryptCommand } = await Promise.resolve().then(() => __importStar(require('@aws-sdk/client-kms')));
        const [tag, blob] = wrapped.split('.');
        if (tag !== 'aws' || !blob)
            throw new Error('Malformed wrapped key');
        const out = await (await this.kms()).send(new DecryptCommand({ CiphertextBlob: fromB64u(blob), KeyId: this.arn(keyId), EncryptionContext: context }));
        return Buffer.from(out.Plaintext);
    }
}
exports.AwsKmsProvider = AwsKmsProvider;
//# sourceMappingURL=kms.js.map