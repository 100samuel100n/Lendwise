import { Global, Module } from '@nestjs/common';
import { UnderwritingService } from './underwriting.service';
import { UnderwritingController } from './underwriting.controller';
@Global()
@Module({ providers: [UnderwritingService], controllers: [UnderwritingController], exports: [UnderwritingService] })
export class UnderwritingModule {}
