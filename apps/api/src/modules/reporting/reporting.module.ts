import { Global, Module } from '@nestjs/common';
import { ReportingService } from './reporting.service';
import { ReportingController } from './reporting.controller';
import { DashboardService } from './dashboard.service';
@Global()
@Module({ providers: [ReportingService, DashboardService], controllers: [ReportingController], exports: [ReportingService] })
export class ReportingModule {}