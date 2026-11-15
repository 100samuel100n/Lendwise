import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { Audience, Auth, Meta, Permissions, StepUp } from '../../common/decorators';
import { TreasuryService } from './treasury.service';
import type { AuthContext, RequestMeta } from '../../common/types';

@Audience('STAFF')
@Controller('admin/treasury')
export class TreasuryController {
  constructor(private readonly svc: TreasuryService) {}
  @Get('funding-sources') @Permissions('treasury:read') sources() { return this.svc.listSources(); }
  @Post('funding-sources') @Permissions('treasury:manage') @StepUp() create(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.createSource(a, m, b); }
  @Get('liquidity') @Permissions('treasury:read') liquidity() { return this.svc.liquidity(); }
  @Get('accounts') @Permissions('treasury:read') accounts() { return this.svc.listAccounts(); }
  @Post('accounts') @Permissions('treasury:manage') @StepUp() add(@Body() b: any, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.addAccount(a, m, b); }
  @Post('accounts/:id/statement') @Permissions('reconciliation:run') import(@Param('id') id: string, @Body() b: { lines: any[] }, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.importStatement(a, m, id, b.lines ?? []); }
  @Post('accounts/:id/reconcile') @Permissions('reconciliation:run') run(@Param('id') id: string, @Auth() a: AuthContext, @Meta() m: RequestMeta) { return this.svc.reconcile(a, m, id); }
  @Get('exceptions') @Permissions('reconciliation:run') exceptions(@Query('account') acct?: string) { return this.svc.exceptions(acct); }
}
