import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { Auth } from '../../common/decorators';
import { NotificationService } from './notification.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext } from '../../common/types';

@Controller('me/notifications')
export class NotificationController {
  constructor(private readonly svc: NotificationService, private readonly prisma: PrismaService) {}
  @Get() list(@Auth() a: AuthContext) { return this.svc.list(a.user.id); }
  @Post('read-all') readAll(@Auth() a: AuthContext) { return this.svc.markAllRead(a.user.id).then(() => ({ ok: true })); }
  @Post(':id/read') read(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.markRead(a.user.id, id).then(() => ({ ok: true })); }
  @Get('preferences') prefs(@Auth() a: AuthContext) { return this.prisma.notificationPreference.findMany({ where: { userId: a.user.id } }); }
  @Put('preferences')
  async setPref(@Body() b: { channel: 'EMAIL' | 'SMS' | 'PUSH'; category: 'SERVICE' | 'MARKETING'; enabled: boolean }, @Auth() a: AuthContext) {
    // SECURITY notifications cannot be disabled
    return this.prisma.notificationPreference.upsert({ where: { userId_channel_category: { userId: a.user.id, channel: b.channel, category: b.category } }, update: { enabled: !!b.enabled }, create: { userId: a.user.id, channel: b.channel, category: b.category, enabled: !!b.enabled } });
  }
  @Post('push-token')
  async push(@Body() b: { token: string; platform: string }, @Auth() a: AuthContext) {
    await this.prisma.pushToken.upsert({ where: { token: b.token }, update: { userId: a.user.id }, create: { userId: a.user.id, token: b.token, platform: b.platform } });
    return { ok: true };
  }
}
