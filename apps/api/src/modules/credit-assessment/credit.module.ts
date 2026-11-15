import { Global, Module } from '@nestjs/common';
import { CreditService } from './credit.service';
import { AffordabilityService } from './affordability.service';
@Global()
@Module({ providers: [CreditService, AffordabilityService], exports: [CreditService, AffordabilityService] })
export class CreditModule {}
