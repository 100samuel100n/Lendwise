import { Global, Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { LoansService } from '../loan-servicing/loans.service';
import { ServicingJobs } from '../loan-servicing/servicing.jobs';
@Global()
@Module({ providers: [PaymentsService, LoansService, ServicingJobs], controllers: [PaymentsController], exports: [PaymentsService, LoansService, ServicingJobs] })
export class RepaymentModule {}
