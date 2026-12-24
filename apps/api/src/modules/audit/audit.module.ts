import { Global, Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { OutboxService } from './outbox.service';
import { AuditController } from './audit.controller';
@Global()
@Module({ providers: [AuditService, OutboxService], controllers: [AuditController], exports: [AuditService, OutboxService] })
export class AuditModule {}
