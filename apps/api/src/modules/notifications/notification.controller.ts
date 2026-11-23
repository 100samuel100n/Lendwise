import { Body, Controller, Delete, Get, Param, Post, Put, Query } from '@nestjs/common';
import { Auth } from '../../common/decorators';
import { NotificationService } from './notification.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext } from '../../common/types';

@Controller('me/notifications')
export class NotificationController {
  constructor(private readonly svc: NotificationService, private readonly prisma: PrismaService) {}
  @Get() list(@Auth() a: AuthContext, @Query() q: { take?: string; skip?: string; filter?: string; q?: string }) { return this.svc.list(a.user.id, { take: Number(q.take) || undefined, skip: Number(q.skip) || 0, filter: q.filter, q: q.q?.slice(0, 80) }); }
  @Get('summary') summary(@Auth() a: AuthContext) { return this.svc.summary(a.user.id); }
  @Post('delete') removeMany(@Body() b: { ids: string[] }, @Auth() a: AuthContext) { return this.svc.removeMany(a.user.id, Array.isArray(b?.ids) ? b.ids.map(String) : []); }
  @Post('clear') clear(@Body() b: { scope?: 'read' | 'all' }, @Auth() a: AuthContext) { return this.svc.clear(a.user.id, b?.scope === 'all' ? 'all' : 'read'); }
  @Post(':id/unread') unread(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.markUnread(a.user.id, id).then(() => ({ ok: true })); }
  @Delete(':id') remove(@Param('id') id: string, @Auth() a: AuthContext) { return this.svc.remove(a.user.id, id); }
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