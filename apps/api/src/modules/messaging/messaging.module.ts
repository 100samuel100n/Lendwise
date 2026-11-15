import { Global, Module } from '@nestjs/common';
import { MessagingService } from './messaging.service';
import { MessagingController } from './messaging.controller';
@Global()
@Module({ providers: [MessagingService], controllers: [MessagingController], exports: [MessagingService] })
export class MessagingModule {}
