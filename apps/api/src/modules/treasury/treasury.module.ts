import { Global, Module } from '@nestjs/common';
import { TreasuryService } from './treasury.service';
import { TreasuryController } from './treasury.controller';
@Global()
@Module({ providers: [TreasuryService], controllers: [TreasuryController], exports: [TreasuryService] })
export class TreasuryModule {}
