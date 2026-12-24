import { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission } from '@lending/shared';
import { SessionService } from './session.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { PolicyService } from '../authorization/policy.service';
import { AppConfig } from '../../config/config';
export declare const BREAK_GLASS_ALLOWED: Permission[];
export declare class AuthGuard implements CanActivate {
    private readonly reflector;
    private readonly sessions;
    private readonly prisma;
    private readonly policy;
    private readonly cfg;
    constructor(reflector: Reflector, sessions: SessionService, prisma: PrismaService, policy: PolicyService, cfg: AppConfig);
    canActivate(ctx: ExecutionContext): Promise<boolean>;
}
export declare class PermissionsGuard implements CanActivate {
    private readonly reflector;
    private readonly cfg;
    constructor(reflector: Reflector, cfg: AppConfig);
    canActivate(ctx: ExecutionContext): boolean;
}
