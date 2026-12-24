import { Inject, Injectable, Logger } from '@nestjs/common';
import { maskIdentifier, normalizeIdentifier } from '@lending/shared';
import { CONFIG, AppConfig } from '../../config/config';
import { VaultPrismaService } from '../database/vault-prisma.service';
import { KMS, FieldEncryption } from './field-encryption.service';
import { EnvelopeCrypto, blindIndex } from './envelope';
import type { KmsProvider } from './kms';
import { DomainError } from '../../common/http';

export interface VaultActor { id: string; service: string }

/**
 * Tokenisation vault for highest-protection identifiers. Application tables only ever hold {token, mask}.
 * - separate database/role/credentials and a dedicated KMS key (KMS_KEY_ID_VAULT)
 * - AES-256-GCM envelope encryption, AAD = subject|type|country
 * - every create/reveal/destroy is logged IN THE VAULT too (independent of the main audit trail)
 * - `reveal` requires a consumed two-person approval id (enforced by the caller + recorded here)
 */
@Injectable()
export class VaultService {
  private readonly log = new Logger('Vault');
  private readonly crypto: EnvelopeCrypto;
  private readonly blindKey: Buffer;
  constructor(private readonly db: VaultPrismaService, @Inject(KMS) kms: KmsProvider, @Inject(CONFIG) private readonly cfg: AppConfig, _fe: FieldEncryption) {
    this.crypto = new EnvelopeCrypto(kms);
    this.blindKey = Buffer.from(cfg.BLIND_INDEX_KEY, 'utf8');
  }
  private aad(subjectId: string, idType: string, country: string) {
    return `${subjectId}|${idType}|${country}`;
  }

  async tokenize(a: { subjectId: string; country: string; idType: string; value: string; purpose: string; actor: VaultActor }): Promise<{ token: string; mask: string; blindIndex: string }> {
    const normalized = normalizeIdentifier(a.value);
    const enc = await this.crypto.encrypt(Buffer.from(normalized), this.cfg.KMS_KEY_ID_VAULT, this.aad(a.subjectId, a.idType, a.country));
    const bidx = blindIndex(this.blindKey, `id:${a.country}:${a.idType}`, normalized);
    const row = await this.db.protectedIdentifier.create({
      data: { subjectId: a.subjectId, country: a.country, idType: a.idType, purpose: a.purpose, ciphertext: enc.ciphertext, iv: enc.iv, authTag: enc.authTag, wrappedDek: enc.wrappedDek, keyId: enc.keyId, blindIndex: bidx },
    });
    await this.event(row.token, a.actor, 'CREATE', a.purpose, 'SUCCESS');
    return { token: row.token, mask: maskIdentifier(normalized), blindIndex: bidx };
  }

  /** Never log or cache the return value. Caller must have a consumed two-person approval for HIGHEST data. */
  async reveal(token: string, actor: VaultActor, reason: string, twoPersonRequestId: string): Promise<string> {
    const row = await this.db.protectedIdentifier.findUnique({ where: { token } });
    if (!row || row.destroyedAt) {
      await this.event(token, actor, 'REVEAL', reason, 'NOT_FOUND', twoPersonRequestId);
      throw new DomainError('NOT_FOUND', 'Identifier not available', 404);
    }
    try {
      const v = await this.crypto.decrypt({ ciphertext: row.ciphertext, iv: row.iv, authTag: row.authTag, wrappedDek: row.wrappedDek, keyId: row.keyId }, this.aad(row.subjectId, row.idType, row.country));
      await this.event(token, actor, 'REVEAL', reason, 'SUCCESS', twoPersonRequestId);
      return v.toString('utf8');
    } catch (e) {
      await this.event(token, actor, 'REVEAL', reason, 'DECRYPT_FAILURE', twoPersonRequestId);
      throw new DomainError('VAULT_ERROR', 'Identifier could not be decrypted', 500);
    }
  }

  /** Internal service use (e.g. credit bureau request with consent). Logged with the calling service name. */
  async useForService(token: string, actor: VaultActor, purpose: string): Promise<string> {
    const row = await this.db.protectedIdentifier.findUnique({ where: { token } });
    if (!row || row.destroyedAt) throw new DomainError('NOT_FOUND', 'Identifier not available', 404);
    const v = await this.crypto.decrypt({ ciphertext: row.ciphertext, iv: row.iv, authTag: row.authTag, wrappedDek: row.wrappedDek, keyId: row.keyId }, this.aad(row.subjectId, row.idType, row.country));
    await this.event(token, actor, 'REVEAL', `service:${purpose}`, 'SUCCESS');
    return v.toString('utf8');
  }

  async subjectsWithIdentifier(country: string, idType: string, value: string): Promise<string[]> {
    const bidx = blindIndex(this.blindKey, `id:${country}:${idType}`, normalizeIdentifier(value));
    return this.subjectsByBlindIndex(bidx);
  }
  async subjectsByBlindIndex(bidx: string): Promise<string[]> {
    const rows = await this.db.protectedIdentifier.findMany({ where: { blindIndex: bidx, destroyedAt: null }, select: { subjectId: true } });
    return [...new Set<string>(rows.map((r: { subjectId: string }) => r.subjectId))];
  }

  /** Crypto-shredding: destroys the wrapped DEK + ciphertext. Irreversible. Used by retention/erasure jobs. */
  async destroy(token: string, actor: VaultActor, reason: string): Promise<void> {
    await this.db.protectedIdentifier.update({ where: { token }, data: { ciphertext: '', wrappedDek: '', iv: '', authTag: '', destroyedAt: new Date() } });
    await this.event(token, actor, 'DESTROY', reason, 'SUCCESS');
  }

  async rotate(batch = 200): Promise<number> {
    const rows = await this.db.protectedIdentifier.findMany({ where: { destroyedAt: null, NOT: { keyId: this.cfg.KMS_KEY_ID_VAULT } }, take: batch });
    for (const r of rows) {
      const re = await this.crypto.rewrap({ ciphertext: r.ciphertext, iv: r.iv, authTag: r.authTag, wrappedDek: r.wrappedDek, keyId: r.keyId }, this.aad(r.subjectId, r.idType, r.country), this.cfg.KMS_KEY_ID_VAULT);
      await this.db.protectedIdentifier.update({ where: { token: r.token }, data: { ciphertext: re.ciphertext, iv: re.iv, authTag: re.authTag, wrappedDek: re.wrappedDek, keyId: re.keyId, rotatedAt: new Date() } });
      await this.event(r.token, { id: 'system', service: 'key-rotation' }, 'ROTATE', 'scheduled rotation', 'SUCCESS');
    }
    return rows.length;
  }

  private async event(token: string, actor: VaultActor, action: string, reason: string | null, result: string, twoPersonRequestId?: string) {
    try {
      await this.db.vaultAccessEvent.create({ data: { token, actorId: actor.id, actorService: actor.service, action, reason, result, twoPersonRequestId } });
    } catch (e) {
      this.log.error(`vault access event failed: ${(e as Error).message}`);
      throw e; // fail closed: no un-logged access to highest-protection data
    }
  }
}
