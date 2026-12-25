import { Module } from '@nestjs/common';
import { AutosaveController } from './autosave.controller';
import { AutosaveService } from './autosave.service';

@Module({ controllers: [AutosaveController], providers: [AutosaveService], exports: [AutosaveService] })
export class AutosaveModule {}
