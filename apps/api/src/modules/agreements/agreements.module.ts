import { Global, Module } from '@nestjs/common';
import { AgreementsService } from './agreements.service';
import { AgreementsController } from './agreements.controller';
@Global()
@Module({ providers: [AgreementsService], controllers: [AgreementsController], exports: [AgreementsService] })
export class AgreementsModule {}
