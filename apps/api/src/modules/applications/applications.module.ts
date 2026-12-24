import { Global, Module } from '@nestjs/common';
import { ApplicationsService } from './applications.service';
import { ApplicationPipeline } from './pipeline.service';
import { ApplicationsController } from './applications.controller';
import { ScreeningService } from '../aml-compliance/screening.service';
@Global()
@Module({ providers: [ApplicationsService, ApplicationPipeline, ScreeningService], controllers: [ApplicationsController], exports: [ApplicationsService, ApplicationPipeline, ScreeningService] })
export class ApplicationsModule {}
