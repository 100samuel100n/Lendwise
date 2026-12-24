import { Global, Module } from '@nestjs/common';
import { EventsGateway } from './events.gateway';
import { RealtimePublisher } from './realtime.service';

/** Publisher is available to every process (API + worker). The Socket.IO gateway only runs in the HTTP API process. */
@Global()
@Module({ providers: [RealtimePublisher], exports: [RealtimePublisher] })
export class RealtimeModule {}

@Module({ providers: [EventsGateway] })
export class GatewayModule {}
