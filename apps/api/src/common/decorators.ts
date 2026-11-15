import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Permission } from '@lending/shared';
import type { AuthedRequest, RequestMeta } from './types';
import { createHash } from 'node:crypto';

export const IS_PUBLIC = 'isPublic';
export const AUDIENCE = 'audience';
export const PERMS = 'perms';
export const ANY_PERMS = 'anyPerms';
export const STEP_UP = 'stepUp';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Audience = (a: 'CUSTOMER' | 'STAFF') => SetMetadata(AUDIENCE, a);
export const Permissions = (...p: Permission[]) => SetMetadata(PERMS, p);
export const AnyPermission = (...p: Permission[]) => SetMetadata(ANY_PERMS, p);
/** Require a recent strong re-authentication (MFA/passkey/OTP) for this action. */
export const StepUp = (maxAgeSec?: number) => SetMetadata(STEP_UP, maxAgeSec ?? true);

export const Auth = createParamDecorator((_d: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  if (!req.auth) throw new Error('Auth context missing');
  return req.auth;
});

export const Meta = createParamDecorator((_d: unknown, ctx: ExecutionContext): RequestMeta => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  const ua = (req.headers['user-agent'] as string | undefined) ?? null;
  const devId = (req.headers['x-device-id'] as string | undefined) ?? '';
  return {
    ip: req.ip ?? null,
    userAgent: ua ? ua.slice(0, 300) : null,
    deviceHash: devId ? createHash('sha256').update(devId).digest('hex').slice(0, 32) : null,
    geoCountry: ((req.headers['cf-ipcountry'] ?? req.headers['x-vercel-ip-country'] ?? req.headers['x-geo-country']) as string | undefined)?.toUpperCase() ?? null,
    requestId: req.requestId ?? '',
  };
});
