import { Body, Controller, Delete, Get, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ChangePasswordSchema, LoginSchema, MfaChallengeSchema, PasswordResetRequestSchema, PasswordResetSchema, PhoneStartSchema, RegisterSchema, StepUpSchema, VerifyCodeSchema } from '@lending/shared';
import { Auth, Meta, Public, StepUp } from '../../common/decorators';
import { z$ } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';
import { AuthService } from './auth.service';
import { MfaService } from './mfa.service';
import { SessionService, Audience } from './session.service';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';

const VerifyEmailSchema = VerifyCodeSchema.extend({ email: z.string().email().toLowerCase() });
const EnrolFinish = z.object({ enrollmentToken: z.string().min(10), deviceId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) });
const aud = (req: Request): Audience => (req.path.includes('/admin/') ? 'STAFF' : 'CUSTOMER');
/** Where each kind of account lands after signing in. The platform has ONE url: everyone starts at / (public) and is routed by role. */
const landing = (type: string) => (type === 'STAFF' ? '/admin' : '/portal/dashboard');
const audienceOf = (type: string): Audience => (type === 'STAFF' ? 'STAFF' : 'CUSTOMER');

/**
 * One controller, two route prefixes. The unified sign-in flow (`POST /auth/sign-in` → `POST /auth/mfa/verify`) works out the
 * audience from the ACCOUNT TYPE, so a single login page serves customers and staff and the response says where to go next.
 * `/admin/auth/*` remains for explicit staff-only flows and is used by the API's own tests/tools.
 */
@Controller(['auth', 'admin/auth'])
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly mfa: MfaService, private readonly sessions: SessionService, private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  /** Public, read-only: lets the public site know whether a session exists and where its owner belongs. No personal data is returned. */
  @Public() @Get('session')
  async session(@Req() req: Request) {
    for (const audience of ['STAFF', 'CUSTOMER'] as Audience[]) {
      const token = (req as any).cookies?.[this.sessions.cookieNames(audience).sid];
      if (token && (await this.sessions.peek(token, audience))) return { authenticated: true, audience, redirectTo: audience === 'STAFF' ? '/admin' : '/portal/dashboard' };
    }
    return { authenticated: false };
  }

  @Public() @Post('register')
  register(@Body(z$(RegisterSchema)) b: any, @Meta() m: RequestMeta) { return this.auth.register(b, m); }
  @Public() @Post('verify-email')
  verifyEmail(@Body(z$(VerifyEmailSchema)) b: { email: string; code: string }) { return this.auth.verifyEmail(b.email, b.code); }

  @Public() @Post('login')
  async login(@Body(z$(LoginSchema)) b: { email: string; password: string }, @Req() req: Request, @Res({ passthrough: true }) res: Response, @Meta() m: RequestMeta) {
    const r = await this.auth.login(b, aud(req), m);
    if (r.status === 'OK') { this.sessions.setCookies(res, aud(req), r.session.token, r.session.csrf, r.session.expiresAt); return { status: 'OK', user: r.user }; }
    return r;
  }
  /** Unified sign-in: the account's type decides the audience, session cookies and landing area. */
  @Public() @Post('sign-in')
  async signIn(@Body(z$(LoginSchema)) b: { email: string; password: string }, @Res({ passthrough: true }) res: Response, @Meta() m: RequestMeta) {
    const audience = await this.auth.audienceFor(b.email);
    const r = await this.auth.login(b, audience, m);
    if (r.status === 'OK') { this.sessions.setCookies(res, audience, r.session.token, r.session.csrf, r.session.expiresAt); return { status: 'OK', audience, redirectTo: landing(r.user.type), user: r.user }; }
    return { ...r, audience };
  }
  @Public() @Post('mfa/verify')
  async mfaVerify(@Body() b: any, @Res({ passthrough: true }) res: Response, @Meta() m: RequestMeta) {
    const method = z.enum(['TOTP', 'SMS', 'BACKUP_CODE', 'PASSKEY']).parse(b.method ?? 'TOTP');
    const base = MfaChallengeSchema.pick({ challengeId: true }).parse(b);
    const r = await this.auth.completeMfa(base.challengeId, method, b.code, b.passkeyResponse, m);
    if (r.status === 'OK') {
      const audience = audienceOf(r.user.type); // the challenge was issued for this account's audience — never trust the request path
      this.sessions.setCookies(res, audience, r.session.token, r.session.csrf, r.session.expiresAt);
      return { status: 'OK', audience, redirectTo: landing(r.user.type), user: r.user };
    }
    return r;
  }
  @Public() @Post('mfa/sms') mfaSms(@Body() b: { challengeId: string }) { return this.auth.requestLoginSms(b.challengeId); }
  @Public() @Post('mfa/passkey-options') mfaPasskeyOptions(@Body() b: { challengeId: string }) { return this.auth.passkeyChallenge(b.challengeId); }

  // staff first-login enrolment (before a session exists)
  @Public() @Post('enrol/start') enrolStart(@Body() b: { enrollmentToken: string }) { return this.auth.enrolmentStart(b.enrollmentToken); }
  @Public() @Post('enrol/finish')
  async enrolFinish(@Body(z$(EnrolFinish)) b: z.infer<typeof EnrolFinish>, @Req() req: Request, @Res({ passthrough: true }) res: Response, @Meta() m: RequestMeta) {
    const r: any = await this.auth.enrolmentFinish(b.enrollmentToken, b.deviceId, b.code, m);
    this.sessions.setCookies(res, 'STAFF', r.session.token, r.session.csrf, r.session.expiresAt);
    return { status: 'OK', audience: 'STAFF', redirectTo: landing('STAFF'), user: r.user, backupCodes: r.backupCodes };
  }

  @Public() @Post('password/forgot')
  forgot(@Body(z$(PasswordResetRequestSchema)) b: { email: string }) { return this.auth.requestReset(b.email); }
  @Public() @Post('password/reset')
  reset(@Body(z$(PasswordResetSchema)) b: { token: string; password: string }) { return this.auth.resetPassword(b.token, b.password); }

  @Post('logout')
  async logout(@Auth() a: AuthContext, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.sessions.revoke(a.session.id, 'LOGOUT');
    this.sessions.clearCookies(res, aud(req));
    await this.audit.recordSafe({ event: 'LOGOUT', actorType: a.user.type, actorId: a.user.id, resource: 'session', resourceId: a.session.id, action: 'LOGOUT' });
    return { ok: true };
  }
  @Get('me')
  async me(@Auth() a: AuthContext) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
    return { id: u.id, type: u.type, email: u.email, emailVerified: !!u.emailVerifiedAt, phoneVerified: !!u.phoneVerifiedAt, country: u.country, language: u.preferredLanguage, mfaEnrolled: !!u.mfaEnrolledAt, roles: a.roles, permissions: [...a.permissions], staff: a.staff, customerId: a.customerId, stepUpAt: a.session.stepUpAt, breakGlass: a.session.breakGlass };
  }

  // ---- step-up
  @Get('step-up/options') stepUpOptions(@Auth() a: AuthContext) { return this.auth.stepUpOptions(a.session.id, a.user.id); }
  @Post('step-up/sms') stepUpSms(@Auth() a: AuthContext) { return this.auth.stepUpSms(a.user.id); }
  @Post('step-up')
  stepUp(@Body(z$(StepUpSchema)) b: any, @Auth() a: AuthContext) { return this.auth.stepUp(a.session.id, a.user.id, b.method, b.code, b.passkeyResponse); }

  // ---- security settings (authenticated)
  @Get('security/devices') devices(@Auth() a: AuthContext) { return this.mfa.listDevices(a.user.id); }
  @Delete('security/devices/:id') @StepUp() async revokeDevice(@Param('id') id: string, @Auth() a: AuthContext) { await this.mfa.revokeDevice(a.user.id, id); return { ok: true }; }
  @Post('security/totp/start') totpStart(@Auth() a: AuthContext) { return this.mfa.totpStart(a.user.id, a.user.email); }
  @Post('security/totp/finish') async totpFinish(@Body() b: { deviceId: string; code: string }, @Auth() a: AuthContext) { return { backupCodes: await this.mfa.totpFinish(a.user.id, b.deviceId, b.code) }; }
  @Post('security/backup-codes') @StepUp() async backup(@Auth() a: AuthContext) { return { backupCodes: await this.mfa.regenerateBackupCodes(a.user.id) }; }
  /** body.kind: DEVICE (default) | SECURITY_KEY | PHONE | SYNCED — see MfaService.PASSKEY_KINDS */
  @Post('security/passkey/options') passkeyOptions(@Body() b: { kind?: any }, @Req() req: Request, @Auth() a: AuthContext) { return this.mfa.passkeyRegisterOptions(a.user.id, a.user.email, { origin: req.headers.origin as string | undefined, kind: b?.kind }); }
  @Get('security/passkey/kinds') passkeyKinds() { return Object.entries(MfaService.PASSKEY_KINDS).map(([kind, v]) => ({ kind, label: v.label })); }
  @Post('security/devices/:id/rename') async renameDevice(@Param('id') id: string, @Body() b: { label: string }, @Auth() a: AuthContext) { await this.mfa.renameDevice(a.user.id, id, b?.label ?? ''); return { ok: true }; }
  @Post('security/passkey/finish') async passkeyFinish(@Body() b: { response: any; label?: string }, @Auth() a: AuthContext) { await this.mfa.passkeyRegisterFinish(a.user.id, b.response, b.label); return { ok: true }; }
  @Post('security/password') @StepUp()
  async changePw(@Body(z$(ChangePasswordSchema)) b: { currentPassword: string; newPassword: string }, @Auth() a: AuthContext) { await this.auth.changePassword(a.user.id, a.user.email, b.currentPassword, b.newPassword, a.session.id); return { ok: true }; }
  @Get('security/sessions') sessionsList(@Auth() a: AuthContext) { return this.sessions.list(a.user.id).then((rows) => rows.map((r) => ({ ...r, current: r.id === a.session.id }))); }
  @Delete('security/sessions/:id') async revokeSession(@Param('id') id: string, @Auth() a: AuthContext) {
    const s = await this.prisma.session.findFirst({ where: { id, userId: a.user.id } });
    if (s) await this.sessions.revoke(id, 'USER_REVOKED');
    return { ok: true };
  }
  @Post('security/sessions/revoke-others') async revokeOthers(@Auth() a: AuthContext) { await this.sessions.revokeAll(a.user.id, 'USER_REVOKED_ALL', a.session.id); return { ok: true }; }
  @Get('security/login-history') history(@Auth() a: AuthContext) { return this.auth.loginHistory(a.user.id); }
  @Post('security/phone/start') phoneStart(@Body(z$(PhoneStartSchema)) b: { phone: string }, @Auth() a: AuthContext) { return this.auth.phoneStart(a.user.id, b.phone).then(() => ({ ok: true })); }
  @Post('security/phone/finish') phoneFinish(@Body(z$(VerifyCodeSchema)) b: { code: string }, @Auth() a: AuthContext) { return this.auth.phoneFinish(a.user.id, b.code).then(() => ({ ok: true })); }
}