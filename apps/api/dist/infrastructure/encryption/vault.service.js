"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VaultService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const config_1 = require("../../config/config");
const vault_prisma_service_1 = require("../database/vault-prisma.service");
const field_encryption_service_1 = require("./field-encryption.service");
const envelope_1 = require("./envelope");
const http_1 = require("../../common/http");
/**
 * Tokenisation vault for highest-protection identifiers. Application tables only ever hold {token, mask}.
 * - separate database/role/credentials and a dedicated KMS key (KMS_KEY_ID_VAULT)
 * - AES-256-GCM envelope encryption, AAD = subject|type|country
 * - every create/reveal/destroy is logged IN THE VAULT too (independent of the main audit trail)
 * - `reveal` requires a consumed two-person approval id (enforced by the caller + recorded here)
 */
let VaultService = class VaultService {
    db;
    cfg;
    log = new common_1.Logger('Vault');
    crypto;
    blindKey;
    constructor(db, kms, cfg, _fe) {
        this.db = db;
        this.cfg = cfg;
        this.crypto = new envelope_1.EnvelopeCrypto(kms);
        this.blindKey = Buffer.from(cfg.BLIND_INDEX_KEY, 'utf8');
    }
    aad(subjectId, idType, country) {
        return `${subjectId}|${idType}|${country}`;
    }
    async tokenize(a) {
        const normalized = (0, shared_1.normalizeIdentifier)(a.value);
        const enc = await this.crypto.encrypt(Buffer.from(normalized), this.cfg.KMS_KEY_ID_VAULT, this.aad(a.subjectId, a.idType, a.country));
        const bidx = (0, envelope_1.blindIndex)(this.blindKey, `id:${a.country}:${a.idType}`, normalized);
        const row = await this.db.protectedIdentifier.create({
            data: { subjectId: a.subjectId, country: a.country, idType: a.idType, purpose: a.purpose, ciphertext: enc.ciphertext, iv: enc.iv, authTag: enc.authTag, wrappedDek: enc.wrappedDek, keyId: enc.keyId, blindIndex: bidx },
        });
        await this.event(row.token, a.actor, 'CREATE', a.purpose, 'SUCCESS');
        return { token: row.token, mask: (0, shared_1.maskIdentifier)(normalized), blindIndex: bidx };
    }
    /** Never log or cache the return value. Caller must have a consumed two-person approval for HIGHEST data. */
    async reveal(token, actor, reason, twoPersonRequestId) {
        const row = await this.db.protectedIdentifier.findUnique({ where: { token } });
        if (!row || row.destroyedAt) {
            await this.event(token, actor, 'REVEAL', reason, 'NOT_FOUND', twoPersonRequestId);
            throw new http_1.DomainError('NOT_FOUND', 'Identifier not available', 404);
        }
        try {
            const v = await this.crypto.decrypt({ ciphertext: row.ciphertext, iv: row.iv, authTag: row.authTag, wrappedDek: row.wrappedDek, keyId: row.keyId }, this.aad(row.subjectId, row.idType, row.country));
            await this.event(token, actor, 'REVEAL', reason, 'SUCCESS', twoPersonRequestId);
            return v.toString('utf8');
        }
        catch (e) {
            await this.event(token, actor, 'REVEAL', reason, 'DECRYPT_FAILURE', twoPersonRequestId);
            throw new http_1.DomainError('VAULT_ERROR', 'Identifier could not be decrypted', 500);
        }
    }
    /** Internal service use (e.g. credit bureau request with consent). Logged with the calling service name. */
    async useForService(token, actor, purpose) {
        const row = await this.db.protectedIdentifier.findUnique({ where: { token } });
        if (!row || row.destroyedAt)
            throw new http_1.DomainError('NOT_FOUND', 'Identifier not available', 404);
        const v = await this.crypto.decrypt({ ciphertext: row.ciphertext, iv: row.iv, authTag: row.authTag, wrappedDek: row.wrappedDek, keyId: row.keyId }, this.aad(row.subjectId, row.idType, row.country));
        await this.event(token, actor, 'REVEAL', `service:${purpose}`, 'SUCCESS');
        return v.toString('utf8');
    }
    async subjectsWithIdentifier(country, idType, value) {
        const bidx = (0, envelope_1.blindIndex)(this.blindKey, `id:${country}:${idType}`, (0, shared_1.normalizeIdentifier)(value));
        return this.subjectsByBlindIndex(bidx);
    }
    async subjectsByBlindIndex(bidx) {
        const rows = await this.db.protectedIdentifier.findMany({ where: { blindIndex: bidx, destroyedAt: null }, select: { subjectId: true } });
        return [...new Set(rows.map((r) => r.subjectId))];
    }
    /** Crypto-shredding: destroys the wrapped DEK + ciphertext. Irreversible. Used by retention/erasure jobs. */
    async destroy(token, actor, reason) {
        await this.db.protectedIdentifier.update({ where: { token }, data: { ciphertext: '', wrappedDek: '', iv: '', authTag: '', destroyedAt: new Date() } });
        await this.event(token, actor, 'DESTROY', reason, 'SUCCESS');
    }
    async rotate(batch = 200) {
        const rows = await this.db.protectedIdentifier.findMany({ where: { destroyedAt: null, NOT: { keyId: this.cfg.KMS_KEY_ID_VAULT } }, take: batch });
        for (const r of rows) {
            const re = await this.crypto.rewrap({ ciphertext: r.ciphertext, iv: r.iv, authTag: r.authTag, wrappedDek: r.wrappedDek, keyId: r.keyId }, this.aad(r.subjectId, r.idType, r.country), this.cfg.KMS_KEY_ID_VAULT);
            await this.db.protectedIdentifier.update({ where: { token: r.token }, data: { ciphertext: re.ciphertext, iv: re.iv, authTag: re.authTag, wrappedDek: re.wrappedDek, keyId: re.keyId, rotatedAt: new Date() } });
            await this.event(r.token, { id: 'system', service: 'key-rotation' }, 'ROTATE', 'scheduled rotation', 'SUCCESS');
        }
        return rows.length;
    }
    async event(token, actor, action, reason, result, twoPersonRequestId) {
        try {
            await this.db.vaultAccessEvent.create({ data: { token, actorId: actor.id, actorService: actor.service, action, reason, result, twoPersonRequestId } });
        }
        catch (e) {
            this.log.error(`vault access event failed: ${e.message}`);
            throw e; // fail closed: no un-logged access to highest-protection data
        }
    }
};
exports.VaultService = VaultService;
exports.VaultService = VaultService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Inject)(field_encryption_service_1.KMS)),
    __param(2, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [vault_prisma_service_1.VaultPrismaService, Object, Object, field_encryption_service_1.FieldEncryption])
], VaultService);
//# sourceMappingURL=vault.service.js.map