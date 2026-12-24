import { Global, Module } from '@nestjs/common';
import { CollateralService } from './collateral.service';
import { GuarantorsService } from './guarantors.service';
import { BusinessKybService } from './business-kyb.service';
import { FacilitiesService } from './facilities.service';
import { RatesService } from './rates.service';
import { StatementsService } from './statements.service';
import { NotificationTemplatesService } from './notification-templates.service';
import { ExtensionsController } from './extensions.controller';

/** Collateral registry, guarantors, business KYB/UBO, facilities (drawdown availability), variable-rate resets, PDF statements, notification templates. */
@Global()
@Module({
  providers: [CollateralService, GuarantorsService, BusinessKybService, FacilitiesService, RatesService, StatementsService, NotificationTemplatesService],
  controllers: [ExtensionsController],
  exports: [FacilitiesService, RatesService, CollateralService],
})
export class CreditExtensionsModule {}
