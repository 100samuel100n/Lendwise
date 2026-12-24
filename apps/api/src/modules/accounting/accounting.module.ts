import { Global, Module } from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { AccountingController } from './accounting.controller';
@Global()
@Module({ providers: [LedgerService], controllers: [AccountingController], exports: [LedgerService] })
export class AccountingModule {}
