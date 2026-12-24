import { Global, Module } from '@nestjs/common';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
@Global()
@Module({ providers: [ProductsService], controllers: [ProductsController], exports: [ProductsService] })
export class ProductsModule {}
