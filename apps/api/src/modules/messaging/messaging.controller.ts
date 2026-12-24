import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { MessageSchema } from '@lending/shared';
import { Audience, Auth, Permissions } from '../../common/decorators';
import { z$ } from '../../common/http';
import { MessagingService } from './messaging.service';
import type { AuthContext } from '../../common/types';

@Controller()
export class MessagingController {
  constructor(private readonly svc: MessagingService) {}
  @Audience('CUSTOMER') @Get('me/messages') threads(@Auth() a: AuthContext) { return this.svc.threads(a.customerId!); }
  @Audience('CUSTOMER') @Get('me/messages/:id') thread(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.thread(a.customerId!, id); }
  @Audience('CUSTOMER') @Post('me/messages') send(@Body(z$(MessageSchema)) b: any, @Auth() a: AuthContext) { return this.svc.customerSend(a, b); }
  @Audience('STAFF') @Permissions('support:read') @Get('admin/messages') inbox(@Auth() a: AuthContext, @Query('mine') mine?: string) { return this.svc.inbox(a, mine === 'true'); }
  @Audience('STAFF') @Permissions('support:read') @Get('admin/messages/:id') staffThread(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.staffThread(a, id); }
  @Audience('STAFF') @Permissions('support:message') @Post('admin/messages/:id/reply') reply(@Param('id') id: string, @Body() b: { body: string }, @Auth() a: AuthContext) { return this.svc.staffReply(a, id, b.body); }
  @Audience('STAFF') @Permissions('support:message') @Post('admin/messages/:id/close') close(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.close(a, id); }
}
