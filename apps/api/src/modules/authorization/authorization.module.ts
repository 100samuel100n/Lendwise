import { Global, Module } from '@nestjs/common';
import { PolicyService } from './policy.service';
import { TwoPersonService } from './two-person.service';
import { AuthorizationController } from './authorization.controller';
@Global()
@Module({ providers: [PolicyService, TwoPersonService], controllers: [AuthorizationController], exports: [PolicyService, TwoPersonService] })
export class AuthorizationModule {}
