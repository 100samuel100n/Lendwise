import { Global, Module } from '@nestjs/common';
import { AmlService } from './aml.service';
import { AmlController } from './aml.controller';
@Global()
@Module({ providers: [AmlService], controllers: [AmlController], exports: [AmlService] })
export class AmlModule {}
