import { Global, Module } from '@nestjs/common';
import { OriginationService } from './origination.service';
import { OriginationController } from './origination.controller';
@Global()
@Module({ providers: [OriginationService], controllers: [OriginationController], exports: [OriginationService] })
export class LoanOriginationModule {}
