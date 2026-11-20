import { clientIp, geoFor } from './geo';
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
  const ip0 = clientIp(req); const geo0 = geoFor(req, ip0);
  return {
    ip: ip0,
    userAgent: ua ? ua.slice(0, 300) : null,
    deviceHash: devId ? createHash('sha256').update(devId).digest('hex').slice(0, 32) : null,
    geoCountry: geo0.country,
    geo: geo0,
    clientTimezone: (req.headers['x-client-tz'] as string | undefined)?.slice(0, 64) ?? null,
    clientLanguage: (req.headers['x-client-lang'] as string | undefined)?.slice(0, 35) ?? null,
    requestId: req.requestId ?? '',
  };
});