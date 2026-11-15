import { Global, Module } from '@nestjs/common';
import { ModelsService } from './models.service';
import { FraudService } from './fraud.service';
import { RiskController } from './risk.controller';
@Global()
@Module({ providers: [ModelsService, FraudService], controllers: [RiskController], exports: [ModelsService, FraudService] })
export class RiskModule {}
