import { OnModuleInit } from '@nestjs/common';
import { OnGatewayConnection } from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import Redis from 'ioredis';
import { PrismaService } from '../database/prisma.service';
import { AppConfig } from '../../config/config';
/** WebSocket gateway: authenticates the socket with the same httpOnly session cookie; rooms: user:{id}, role:{ROLE}. */
export declare class EventsGateway implements OnGatewayConnection, OnModuleInit {
    private readonly prisma;
    private readonly redis;
    private readonly cfg;
    server: Server;
    private readonly log;
    constructor(prisma: PrismaService, redis: Redis, cfg: AppConfig);
    onModuleInit(): void;
    handleConnection(client: Socket): Promise<Socket<import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, import("socket.io").DefaultEventsMap, any> | undefined>;
}
