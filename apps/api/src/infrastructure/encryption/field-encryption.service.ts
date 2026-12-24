import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, AppConfig } from '../../config/config';
import { AwsKmsProvider, KmsProvider, LocalKmsProvider } from './kms';
import { EnvelopeCrypto, blindIndex } from './envelope';

export const KMS = Symbol('KMS');

export function createKms(c: AppConfig): KmsProvider {
  if (c.KMS_PROVIDER === 'aws') {
    if (!c.AWS_REGION) throw new Error('AWS_REGION required for aws KMS');
    return new AwsKmsProvider(c.AWS_REGION, {
      [c.KMS_KEY_ID_DOCUMENTS]: process.env.KMS_ARN_DOCUMENTS ?? c.KMS_KEY_ID_DOCUMENTS,
      [c.KMS_KEY_ID_FIELDS]: process.env.KMS_ARN_FIELDS ?? c.KMS_KEY_ID_FIELDS,
      [c.KMS_KEY_ID_VAULT]: process.env.KMS_ARN_VAULT ?? c.KMS_KEY_ID_VAULT,
    });
  }
  return new LocalKmsProvider(c.LOCAL_KMS_MASTER_KEY!);
}

/** Field-level authenticated encryption for RESTRICTED data kept in the main DB (bank accounts, TOTP secrets). */
@Injectable()
export class FieldEncryption {
  readonly envelope: EnvelopeCrypto;
  private readonly blindKey: Buffer;
  constructor(@Inject(KMS) kms: KmsProvider, @Inject(CONFIG) private readonly cfg: AppConfig) {
    this.envelope = new EnvelopeCrypto(kms);
    this.blindKey = Buffer.from(cfg.BLIND_INDEX_KEY, 'utf8');
  }
  encrypt(value: string, aad: string): Promise<string> {
    return this.envelope.encryptString(value, this.cfg.KMS_KEY_ID_FIELDS, aad);
  }
  decrypt(packed: string, aad: string): Promise<string> {
    return this.envelope.decryptString(packed, aad);
  }
  blind(purpose: string, value: string): string {
    return blindIndex(this.blindKey, purpose, value);
  }
}
