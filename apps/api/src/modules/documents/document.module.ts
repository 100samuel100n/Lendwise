import { Global, Module } from '@nestjs/common';
import { DocumentService } from './document.service';
import { DocumentController } from './document.controller';
@Global()
@Module({ providers: [DocumentService], controllers: [DocumentController], exports: [DocumentService] })
export class DocumentModule {}
