import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import { Permission, StaffRole } from '@lending/shared';
import { AUDIENCE, ANY_PERMS, IS_PUBLIC, PERMS, STEP_UP } from '../../common/decorators';
import type { AuthedRequest } from '../../common/types';
import { DomainError, forbidden } from '../../common/http';
import { SessionService, sha } from './session.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { PolicyService } from '../authorization/policy.service';
import { CONFIG, AppConfig } from '../../config/config';
import { safeEqual } from '../../infrastructure/encryption/envelope';

export const BREAK_GLASS_ALLOWED: Permission[] = ['customer:read', 'application:read', 'loan:read', 'payment:read', 'ledger:read', 'document:read', 'verification:read', 'audit:read'];

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly sessions: SessionService, private readonly prisma: PrismaService, private readonly policy: PolicyService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    req.requestId = (req.headers['x-request-id'] as string) || randomUUID();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const audience = this.reflector.getAllAndOverride<'CUSTOMER' | 'STAFF'>(AUDIENCE, [ctx.getHandler(), ctx.getClass()]) ?? (req.path.includes('/admin/') ? 'STAFF' : 'CUSTOMER');
    const names = this.sessions.cookieNames(audience);
    const token = (req as any).cookies?.[names.sid];
    if (!token) throw new DomainError('UNAUTHENTICATED', 'Please sign in', 401);
    const s = await this.sessions.resolve(token, audience);
    if (!s) throw new DomainError('SESSION_EXPIRED', 'Your session has expired. Please sign in again.', 401);

    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const csrf = req.headers['x-csrf-token'];
      if (typeof csrf !== 'string' || !safeEqual(sha(csrf), s.csrfHash)) throw new DomainError('CSRF_FAILED', 'Request could not be verified. Refresh and try again.', 403);
    }

    const user = await this.prisma.user.findUnique({ where: { id: s.userId }, include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } }, customerProfile: { select: { id: true } } } });
        // A session whose user no longer exists (e.g. the database was reset) is simply an expired session.
    if (!user) throw new DomainError('SESSION_EXPIRED', 'Your session has expired. Please sign in again.', 401);
    if (user.status !== 'ACTIVE') throw new DomainError('ACCOUNT_DISABLED', `Your account status is ${user.status}; it must be ACTIVE.`, 403);
    if (audience === 'STAFF') {
      // ANY active staff member may enter the console. Roles/levels only decide what they can DO once inside (see permissions below).
      if (user.type !== 'STAFF') throw new DomainError('NOT_STAFF', 'This account is not a staff account.', 403);
      if (!user.staffProfile) throw new DomainError('STAFF_PROFILE_MISSING', 'This staff account has no staff profile.', 403);
      if (user.staffProfile.status !== 'ACTIVE') throw new DomainError('STAFF_INACTIVE', `Your staff profile status is ${user.staffProfile.status}; it must be ACTIVE.`, 403);
    }
    
    const roles = (user.staffProfile?.roles.map((r) => r.role) ?? []) as StaffRole[];
    let permissions = this.policy.permissionsFor(roles);
    let staffScope = user.staffProfile ? { countries: user.staffProfile.countries, specialisms: user.staffProfile.specialisms, fullName: user.staffProfile.fullName } : undefined;
    if (audience === 'STAFF') {
      // Break-glass: time-boxed, READ-ONLY emergency widening; separately alerted and reviewed afterwards
      const bg = await this.prisma.breakGlassSession.findFirst({ where: { staffUserId: user.id, endedAt: null, expiresAt: { gt: new Date() } } });
      if (bg) {
        permissions = new Set([...permissions, ...(((bg.scope as any)?.permissions ?? []) as Permission[]).filter((x) => BREAK_GLASS_ALLOWED.includes(x))]);
        if (staffScope) staffScope = { ...staffScope, countries: ['*'] };
      }
    }
    req.auth = {
      user: { id: user.id, type: user.type, email: user.email, country: user.country },
      session: { id: s.id, mfaVerifiedAt: s.mfaVerifiedAt, stepUpAt: s.stepUpAt, breakGlass: s.breakGlass, ip: s.ip, deviceHash: s.deviceHash },
      roles, permissions, staff: staffScope,
      customerId: user.customerProfile?.id,
    };
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Inject(CONFIG) private readonly cfg: AppConfig) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()])) return true;
    const auth = req.auth;
    if (!auth) throw new DomainError('UNAUTHENTICATED', 'Please sign in', 401);
    const audience = this.reflector.getAllAndOverride<string>(AUDIENCE, [ctx.getHandler(), ctx.getClass()]);
    if (audience && auth.user.type !== audience) throw forbidden('Wrong account type for this resource');

    const all = this.reflector.getAllAndOverride<Permission[]>(PERMS, [ctx.getHandler(), ctx.getClass()]);
    if (all?.length) for (const p of all) if (!auth.permissions.has(p)) throw forbidden(`Missing permission: ${p}`);
    const any = this.reflector.getAllAndOverride<Permission[]>(ANY_PERMS, [ctx.getHandler(), ctx.getClass()]);
    if (any?.length && !any.some((p) => auth.permissions.has(p))) throw forbidden('Missing permission');

    const stepUp = this.reflector.getAllAndOverride<true | number>(STEP_UP, [ctx.getHandler(), ctx.getClass()]);
    if (stepUp) {
      const maxAge = (typeof stepUp === 'number' ? stepUp : this.cfg.STEP_UP_MAX_AGE_SEC) * 1000;
      if (!auth.session.stepUpAt || Date.now() - auth.session.stepUpAt.getTime() > maxAge) {
        throw new DomainError('STEP_UP_REQUIRED', 'Please confirm it is you to continue', 403, { maxAgeSec: maxAge / 1000 });
      }
    }
    return true;
  }
}
