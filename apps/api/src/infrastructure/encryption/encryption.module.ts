import { Global, Module } from '@nestjs/common';
import { CONFIG, AppConfig } from '../../config/config';
import { FieldEncryption, KMS, createKms } from './field-encryption.service';
import { VaultService } from './vault.service';

@Global()
@Module({
  providers: [{ provide: KMS, inject: [CONFIG], useFactory: (c: AppConfig) => createKms(c) }, FieldEncryption, VaultService],
  exports: [KMS, FieldEncryption, VaultService],
})
export class EncryptionModule {}
