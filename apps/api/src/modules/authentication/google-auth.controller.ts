import { Controller, Get, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Inject } from '@nestjs/common';
import { CONFIG, AppConfig } from '../../config/config';
import { Meta, Public } from '../../common/decorators';
import type { RequestMeta } from '../../common/types';
import { GoogleAuthService } from './google-auth.service';
import { SessionService } from './session.service';

const COOKIE_PATH = '/api/v1/auth/google';
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

@Controller('auth/google')
export class GoogleAuthController {
  constructor(private readonly google: GoogleAuthService, private readonly sessions: SessionService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  private cookie(res: Response, name: string, value: string, maxAgeMs: number) {
    // SameSite=Lax: these cookies must survive the cross-site hop back from accounts.google.com.
    res.cookie(name, value, { httpOnly: true, secure: this.cfg.APP_ENV !== 'development', sameSite: 'lax', path: COOKIE_PATH, maxAge: maxAgeMs });
  }
  /**
   * Land on our own origin with a 200 page that redirects, instead of a 302. After a cross-site hop the browser treats a 302 chain as
   * cross-site and withholds our SameSite=Strict session cookies from the next request; a navigation started by OUR page is same-site.
   */
  private bounce(res: Response, to: string) {
    const t = esc(to);
    res.status(200).set({ 'Cache-Control': 'no-store', 'Content-Type': 'text/html; charset=utf-8' })
      .send(`<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${t}"><title>Signing you in…</title><p style="font-family:sans-serif">Signing you in… <a href="${t}">Continue</a></p>`);
  }

  @Public() @Get('config') config() { return { enabled: this.google.enabled }; }

  @Public() @Get('start')
  async start(@Query('next') next: string | undefined, @Res() res: Response) {
    try {
      const { state, url } = await this.google.begin(next);
      this.cookie(res, 'g_state', state, 600_000);
      res.redirect(url);
    } catch { this.bounce(res, '/login?google_error=GOOGLE_DISABLED'); }
  }

  @Public() @Get('callback')
  async callback(@Query() q: { code?: string; state?: string; error?: string }, @Req() req: Request, @Res() res: Response, @Meta() meta: RequestMeta) {
    res.clearCookie('g_state', { path: COOKIE_PATH });
    try {
      const r = await this.google.complete(q, (req as any).cookies?.g_state, meta);
      if (r.result.status === 'OK') {
        this.sessions.setCookies(res, r.audience, r.result.session.token, r.result.session.csrf, r.result.session.expiresAt);
        const area = r.audience === 'STAFF' ? '/admin' : '/portal';
        const to = r.next && (r.next === area || r.next.startsWith(area + '/')) ? r.next : r.audience === 'STAFF' ? '/admin' : '/portal/dashboard';
        return this.bounce(res, to);
      }
      // MFA challenge or mandatory enrolment: park it, and let the login page resume.
      const id = await this.google.park(r.result);
      this.cookie(res, 'g_pending', id, 300_000);
      return this.bounce(res, r.next ? `/login?google=1&next=${encodeURIComponent(r.next)}` : '/login?google=1');
    } catch (e: any) {
      return this.bounce(res, `/login?google_error=${encodeURIComponent(e?.code ?? 'GOOGLE_FAILED')}`);
    }
  }

  /** One-time read of the parked MFA/enrolment step. */
  @Public() @Get('pending')
  async pending(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const id = (req as any).cookies?.g_pending as string | undefined;
    res.clearCookie('g_pending', { path: COOKIE_PATH });
    return (await this.google.takeParked(id)) ?? { status: 'NONE' };
  }
}