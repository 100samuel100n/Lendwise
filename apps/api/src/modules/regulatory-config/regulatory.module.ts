import { Global, Module } from '@nestjs/common';
import { ComplianceService } from './compliance.service';
import { RegulatoryController } from './regulatory.controller';
@Global()
@Module({ providers: [ComplianceService], controllers: [RegulatoryController], exports: [ComplianceService] })
export class RegulatoryConfigModule {}
