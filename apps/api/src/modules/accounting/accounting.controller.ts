import { Controller, Get, Param, Query } from '@nestjs/common';
import { Audience, Permissions } from '../../common/decorators';
import { pageParams } from '../../common/http';
import { LedgerService } from './ledger.service';

@Audience('STAFF')
@Controller('admin/ledger')
export class AccountingController {
  constructor(private readonly ledger: LedgerService) {}
  @Get('trial-balance') @Permissions('ledger:read') tb(@Query('entity') e?: string, @Query('asOf') asOf?: string) { return this.ledger.trialBalance(e, asOf); }
  @Get('entries') @Permissions('ledger:read') entries(@Query() q: any) { const p = pageParams(q); return this.ledger.entries({ loanId: q.loanId, take: p.take, skip: p.skip }); }
  @Get('loans/:id/reconcile') @Permissions('ledger:read') reconcile(@Param('id') id: string) { return this.ledger.reconcileLoan(id); }
}
