import { Global, Module } from '@nestjs/common';
import { CollectionsService } from './collections.service';
import { CollectionsController } from './collections.controller';
@Global()
@Module({ providers: [CollectionsService], controllers: [CollectionsController], exports: [CollectionsService] })
export class CollectionsModule {}
