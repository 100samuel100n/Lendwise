import { Inject, Logger, OnModuleInit } from '@nestjs/common';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import Redis from 'ioredis';
import { createHash } from 'node:crypto';
import { REDIS } from '../redis/redis.module';
import { PrismaService } from '../database/prisma.service';
import { CONFIG, AppConfig } from '../../config/config';
import { RT_CHANNEL } from './realtime.service';

function parseCookies(h?: string): Record<string, string> {
  const out: Record<string, string> = {};
  (h ?? '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}

/** WebSocket gateway: authenticates the socket with the same httpOnly session cookie; rooms: user:{id}, role:{ROLE}. */
@WebSocketGateway({ path: '/ws', cors: { origin: true, credentials: true } })
export class EventsGateway implements OnGatewayConnection, OnModuleInit {
  @WebSocketServer() server!: Server;
  private readonly log = new Logger('Realtime');
  constructor(private readonly prisma: PrismaService, @Inject(REDIS) private readonly redis: Redis, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  onModuleInit() {
    const sub = this.redis.duplicate();
    sub.subscribe(RT_CHANNEL).catch((e) => this.log.error(e));
    sub.on('message', (_c, msg) => {
      try { const { room, event, payload } = JSON.parse(msg); this.server?.to(room).emit(event, payload); } catch { /* ignore */ }
    });
  }

  async handleConnection(client: Socket) {
    try {
      const cookies = parseCookies(client.handshake.headers.cookie);
      const p = this.cfg.COOKIE_PREFIX;
      const raw = cookies[`${p}cust_sid`] ?? cookies[`${p}staff_sid`];
      if (!raw) return client.disconnect(true);
      const s = await this.prisma.session.findUnique({ where: { tokenHash: createHash('sha256').update(raw).digest('hex') }, include: { user: { include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } } } } } });
      if (!s || s.revokedAt || s.expiresAt < new Date() || s.idleExpiresAt < new Date() || s.user.status !== 'ACTIVE') return client.disconnect(true);
      client.join(`user:${s.userId}`);
      s.user.staffProfile?.roles.forEach((r) => client.join(`role:${r.role}`));
    } catch { client.disconnect(true); }
  }
}
