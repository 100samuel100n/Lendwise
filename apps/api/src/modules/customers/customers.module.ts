import { Global, Module } from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CustomersController } from './customers.controller';
@Global()
@Module({ providers: [CustomersService], controllers: [CustomersController], exports: [CustomersService] })
export class CustomersModule {}
