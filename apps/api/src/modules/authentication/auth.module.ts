import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthController } from './auth.controller';
import { GoogleAuthController } from './google-auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthService } from './google-auth.service';
import { MfaService } from './mfa.service';
import { SessionService } from './session.service';
import { AuthGuard, PermissionsGuard } from './auth.guard';

@Global()
@Module({
  controllers: [AuthController, GoogleAuthController],
  providers: [AuthService, GoogleAuthService, MfaService, SessionService, { provide: APP_GUARD, useClass: AuthGuard }, { provide: APP_GUARD, useClass: PermissionsGuard }],
  exports: [AuthService, MfaService, SessionService],
})
export class AuthModule {}