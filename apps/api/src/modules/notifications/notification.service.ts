import { Inject, Injectable, Logger } from '@nestjs/common';
import Handlebars from 'handlebars';
import { CONFIG, AppConfig } from '../../config/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { RealtimePublisher } from '../../infrastructure/realtime/realtime.service';

type Ch = 'EMAIL' | 'SMS' | 'IN_APP' | 'PUSH' | 'SECURE_MESSAGE';

export interface SendInput {
  event: string;
  userId: string;
  channels?: Ch[];
  vars?: Record<string, string | number>;
  loanId?: string;
  collectionsRelated?: boolean;
  /** For pre-verification messages (e.g. email verification) where the destination isn't yet on the user record */
  overrideTo?: { email?: string; phone?: string };
}

/**
 * CONTENT-SAFETY RULE: email/SMS never carry balances, account numbers, document contents or decisions' detail.
 * They say "you have an update — sign in to view it". Details live only inside the authenticated portal.
 * Only OTP_CODE / PASSWORD_RESET may carry a short-lived code/link.
 */
const DEFAULTS: Record<string, { subject: string; body: string; sms?: string; inApp?: string; security?: boolean }> = {
  OTP_CODE: { subject: 'Your verification code', body: 'Your verification code is {{code}}. It expires in 10 minutes. Never share it — we will never ask for it.', sms: '{{brand}}: your code is {{code}}. Expires in 10 min. Never share it.', security: true },
  EMAIL_VERIFY: { subject: 'Confirm your email address', body: 'Your confirmation code is {{code}}. It expires in 15 minutes.', security: true },
  PASSWORD_RESET: { subject: 'Reset your password', body: 'Use this link to reset your password (valid 30 minutes): {{link}}\nIf you did not request this, ignore this message and consider changing your password.', security: true },
  REGISTRATION_CONFIRM: { subject: 'Welcome', body: 'Your account has been created. Sign in to continue your application.', inApp: 'Welcome! Complete your profile to get started.' },
  IDENTITY_VERIFICATION_RESULT: { subject: 'Identity verification update', body: 'There is an update on your identity verification. Please sign in to view it.', inApp: 'Your identity verification has an update.' },
  APPLICATION_SUBMITTED: { subject: 'Application received', body: 'We received your application {{reference}}. Sign in to track its progress.', inApp: 'Application {{reference}} received.' },
  MISSING_DOCUMENTS: { subject: 'We need more information', body: 'We need a little more information for application {{reference}}. Please sign in to see what is required.', inApp: 'Additional documents requested for {{reference}}.' },
  APPLICATION_STATUS_UPDATE: { subject: 'Application update', body: 'There is an update on application {{reference}}. Please sign in to view it.', inApp: 'Update on application {{reference}}.' },
  LOAN_APPROVED: { subject: 'Your application has a decision', body: 'A decision is ready for application {{reference}}. Please sign in to view it.', inApp: 'A decision is ready for {{reference}}.' },
  LOAN_DECLINED: { subject: 'Your application has a decision', body: 'A decision is ready for application {{reference}}. Please sign in to view it and your rights.', inApp: 'A decision is ready for {{reference}}.' },
  AGREEMENT_AVAILABLE: { subject: 'Your loan documents are ready', body: 'Your loan documents are ready to review and sign. Please sign in.', inApp: 'Loan documents are ready to review.' },
  DISBURSEMENT_STATUS: { subject: 'Payout update', body: 'There is an update on your loan payout. Please sign in to view it.', inApp: 'Payout status updated.' },
  REPAYMENT_REMINDER: { subject: 'Payment reminder', body: 'You have a payment coming up on {{dueDate}}. Sign in to view the details.', sms: '{{brand}}: a payment is due {{dueDate}}. Sign in to view details.', inApp: 'Payment due on {{dueDate}}.' },
  PAYMENT_RECEIVED: { subject: 'Payment received', body: 'We received your payment. Sign in to view your receipt.', inApp: 'Payment received.' },
  PAYMENT_FAILED: { subject: 'A payment did not go through', body: 'A recent payment could not be processed. Please sign in to review your options.', sms: '{{brand}}: a payment could not be processed. Please sign in.', inApp: 'A payment failed.' },
  ACCOUNT_OVERDUE: { subject: 'Your account needs attention', body: 'Your loan account needs attention. Please sign in or contact us — help is available if you are struggling to pay.', inApp: 'Your account needs attention.' },
  LOAN_COMPLETED: { subject: 'Loan fully repaid', body: 'Your loan is fully repaid. Sign in to download your closure certificate.', inApp: 'Loan fully repaid.' },
  SECURITY_ALERT: { subject: 'Security alert on your account', body: 'We noticed {{what}} on your account. If this was not you, sign in and change your password immediately, then contact support.', sms: '{{brand}}: security alert on your account. If this was not you, contact support.', inApp: 'Security alert: {{what}}.', security: true },
  SECURE_MESSAGE: { subject: 'You have a new secure message', body: 'You have a new secure message. Sign in to read it.', inApp: 'New secure message.' },
  HARDSHIP_UPDATE: { subject: 'Update on your support request', body: 'There is an update on your request for help. Please sign in.', inApp: 'Update on your hardship request.' },
  DSR_UPDATE: { subject: 'Update on your privacy request', body: 'There is an update on your privacy request {{reference}}. Please sign in.', inApp: 'Privacy request update.' },
  COMPLAINT_UPDATE: { subject: 'Update on your complaint', body: 'There is an update on your complaint {{reference}}. Please sign in.', inApp: 'Complaint update.' },
  GUARANTOR_INVITE: { subject: 'You have been asked to act as a guarantor', body: 'Someone has asked you to be a guarantor on a loan application. Sign in or create an account with this email address to review and respond: {{link}}\nThis invitation expires in 14 days. If you do not recognise the request, ignore this message.', security: true },
  RATE_CHANGE_NOTICE: { subject: 'Notice of a change to your interest rate', body: 'The interest rate on your variable-rate loan {{reference}} will change on {{effective}}. Sign in to see the new rate and your updated repayments.', inApp: 'Rate change on {{reference}} from {{effective}}.' },
  DRAWDOWN_UPDATE: { subject: 'Update on your drawdown request', body: 'There is an update on your drawdown request. Please sign in to view it.', inApp: 'Update on your drawdown request.' },
  KYB_UPDATE: { subject: 'Update on your business verification', body: 'There is an update on the verification of your business. Please sign in to view it.', inApp: 'Update on your business verification.' },
  OFFER_EXPIRING: { subject: 'Your offer is expiring soon', body: 'Your loan offer for {{reference}} expires on {{expiry}}. Sign in to review it.', inApp: 'Offer expires {{expiry}}.' },
};

@Injectable()
export class NotificationService {
  private readonly log = new Logger('Notifications');
  constructor(private readonly prisma: PrismaService, private readonly rt: RealtimePublisher, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  private render(tpl: string, vars: Record<string, unknown>): string {
    return Handlebars.compile(tpl, { noEscape: false, strict: false })({ brand: process.env.BRAND_NAME ?? 'Meridian Credit', ...vars });
  }

  /** Approved template from DB (country+language specific) overrides the built-in generic default. */
  private async resolve(event: string, channel: Ch, country: string | null, language: string) {
    const t = await this.prisma.notificationTemplate.findFirst({
      where: { event, channel, status: 'APPROVED', language: { in: [language, 'en'] }, OR: [{ country }, { country: null }] },
      orderBy: [{ version: 'desc' }],
    });
    return t ? { subject: t.subject ?? DEFAULTS[event]?.subject ?? '', body: t.body } : null;
  }

  async send(i: SendInput): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: i.userId } });
    if (!user) return;
    const def = DEFAULTS[i.event];
    if (!def) { this.log.warn(`no template for ${i.event}`); return; }
    const channels: Ch[] = i.channels ?? (def.security ? ['EMAIL', 'IN_APP'] : ['EMAIL', 'IN_APP', ...(def.sms ? (['SMS'] as Ch[]) : [])]);
    const vars = i.vars ?? {};
    for (const ch of channels) {
      try {
        if (ch === 'IN_APP') {
          const body = this.render(def.inApp ?? def.body, vars);
          const n = await this.prisma.notification.create({ data: { userId: user.id, event: i.event, title: def.subject, body, data: { loanId: i.loanId } as any } });
          await this.rt.toUser(user.id, 'notification', { id: n.id, event: i.event });
          continue;
        }
        const to = ch === 'EMAIL' ? i.overrideTo?.email ?? user.email : i.overrideTo?.phone ?? user.phone;
        if (!to) continue;
        if (!def.security && !(await this.allowed(user.id, ch, 'SERVICE'))) {
          await this.log_(user.id, i, ch, 'SUPPRESSED', null, 'user preference');
          continue;
        }
        const tpl = await this.resolve(i.event, ch, user.country, user.preferredLanguage);
        if (ch === 'EMAIL') {
          await this.email(to, this.render(tpl?.subject ?? def.subject, vars), this.render(tpl?.body ?? def.body, vars));
        } else if (ch === 'SMS') {
          await this.sms(to, this.render(tpl?.body ?? def.sms ?? def.body, vars));
        }
        await this.log_(user.id, i, ch, 'SENT', this.mask(to));
      } catch (e) {
        this.log.error(`send ${i.event}/${ch} failed: ${(e as Error).message}`);
        await this.log_(user.id, i, ch, 'FAILED', null, (e as Error).message.slice(0, 200));
      }
    }
  }

  private async allowed(userId: string, ch: Ch, category: string) {
    const p = await this.prisma.notificationPreference.findUnique({ where: { userId_channel_category: { userId, channel: ch, category } } });
    return p?.enabled ?? true;
  }
  private mask(to: string) {
    return to.includes('@') ? to.replace(/^(.).*(@.*)$/, '$1•••$2') : to.replace(/.(?=.{3})/g, '•');
  }
  private log_(userId: string, i: SendInput, channel: Ch, status: 'SENT' | 'FAILED' | 'SUPPRESSED', toMasked: string | null, error?: string) {
    return this.prisma.communicationLog.create({ data: { userId, event: i.event, channel, status, toMasked, error, loanId: i.loanId, collectionsRelated: !!i.collectionsRelated, provider: channel === 'EMAIL' ? this.cfg.EMAIL_PROVIDER : this.cfg.SMS_PROVIDER, suppressedReason: status === 'SUPPRESSED' ? error : null } });
  }

  /** POST with bounded retries on 429/5xx/network errors. Provider response bodies are never logged (they can echo recipients). */
  private async post(url: string, headers: Record<string, string>, body: unknown, what: string): Promise<void> {
    let last = '';
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
        if (res.ok) return;
        last = `${what} responded ${res.status}`;
        if (res.status !== 429 && res.status < 500) break; // permanent failure — do not retry
      } catch (e) { last = `${what} unreachable: ${(e as Error).name}`; }
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
    }
    throw new Error(last);
  }

  private esc(t: string) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /** Minimal, accessible, table-free HTML wrapper; the plain-text part is always sent too. */
  private html(subject: string, text: string) {
    const brand = this.esc(process.env.BRAND_NAME ?? 'Meridian Credit');
    const body = text.split(/\n{1,}/).map((l) => `<p style="margin:0 0 14px;line-height:1.55">${this.esc(l).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0b6f6b">$1</a>')}</p>`).join('');
    return `<!doctype html><html lang="en"><body style="margin:0;background:#f5f7fa;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0b1f3a"><div style="max-width:560px;margin:0 auto;padding:24px"><p style="font-weight:600;font-size:16px;margin:0 0 16px">${brand}</p><div style="background:#fff;border-radius:12px;padding:24px"><h1 style="font-size:18px;margin:0 0 16px">${this.esc(subject)}</h1>${body}</div><p style="font-size:12px;color:#5b7089;margin:16px 0 0">We will never ask for your password or one-time codes by phone, email or text.</p></div></body></html>`;
  }

  /** Transactional email through Resend. */
  private async email(to: string, subject: string, text: string) {
    if (this.cfg.EMAIL_PROVIDER === 'resend') {
      await this.post('https://api.resend.com/emails', { Authorization: `Bearer ${this.cfg.RESEND_API_KEY}` },
        { from: this.cfg.EMAIL_FROM, to: [to], subject, text, html: this.html(subject, text), ...(this.cfg.EMAIL_REPLY_TO ? { reply_to: this.cfg.EMAIL_REPLY_TO } : {}) }, 'resend');
      return;
    }
    this.log.log(`[Email console provider — development only] to=${this.mask(to)} subject="${subject}" body="${text}"`);
  }

  /** Telnyx requires E.164 (+<country><number>). */
  private e164(to: string) {
    const d = to.replace(/[\s().-]/g, '');
    if (!/^\+[1-9]\d{6,14}$/.test(d)) throw new Error('phone number is not in E.164 format');
    return d;
  }

  /** SMS through Telnyx (https://developers.telnyx.com/api/messaging/send-message). */
  private async sms(to: string, text: string) {
    if (this.cfg.SMS_PROVIDER === 'telnyx') {
      await this.post('https://api.telnyx.com/v2/messages', { Authorization: `Bearer ${this.cfg.TELNYX_API_KEY}` }, {
        to: this.e164(to), text, type: 'SMS',
        ...(this.cfg.TELNYX_FROM_NUMBER ? { from: this.cfg.TELNYX_FROM_NUMBER } : {}),
        ...(this.cfg.TELNYX_MESSAGING_PROFILE_ID ? { messaging_profile_id: this.cfg.TELNYX_MESSAGING_PROFILE_ID } : {}),
      }, 'telnyx');
      return;
    }
    this.log.log(`[SMS console provider — development only] to=${this.mask(to)} body="${text}"`);
  }

  /** Message to an address that is not (yet) a user, e.g. a guarantor invitation. Only for events flagged `security` in DEFAULTS. */
  async sendDirect(event: string, to: string, vars: Record<string, string | number>): Promise<void> {
    const def = DEFAULTS[event];
    if (!def?.security) throw new Error(`${event} may not be sent to a non-user address`);
    await this.email(to, this.render(def.subject, vars), this.render(def.body, vars));
  }

  /** The catalogue of events and the variables each may use — drives the template editor and its content-safety checks. */
  events() {
    return Object.entries(DEFAULTS).map(([event, d]) => ({ event, security: !!d.security, hasSms: !!d.sms, subject: d.subject }));
  }
  /** Render arbitrary template text with sample values for preview. */
  preview(text: string, vars: Record<string, string | number> = {}) { return this.render(text, { code: '123456', link: 'https://example.test/…', reference: 'APP-ABC123', dueDate: '1 Jan 2030', expiry: '1 Jan 2030', effective: '1 Jan 2030', what: 'a sign-in from a new device', ...vars }); }

  /** Inbox listing with optional filters. `filter`: 'unread' | 'read' | 'all'. */
  async list(userId: string, opts: { take?: number; skip?: number; filter?: string; q?: string } = {}) {
    const take = Math.min(Math.max(opts.take ?? 30, 1), 100);
    const where: any = { userId, ...(opts.filter === 'unread' ? { readAt: null } : opts.filter === 'read' ? { readAt: { not: null } } : {}), ...(opts.q ? { OR: [{ title: { contains: opts.q, mode: 'insensitive' } }, { body: { contains: opts.q, mode: 'insensitive' } }] } : {}) };
    return this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip: opts.skip ?? 0 });
  }
  async summary(userId: string) {
    const [total, unread] = await Promise.all([this.prisma.notification.count({ where: { userId } }), this.prisma.notification.count({ where: { userId, readAt: null } })]);
    return { total, unread };
  }
  markRead(userId: string, id: string) {
    return this.prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
  }
  markUnread(userId: string, id: string) {
    return this.prisma.notification.updateMany({ where: { id, userId }, data: { readAt: null } });
  }
  markAllRead(userId: string) {
    return this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  }
  /** Removes inbox items only. The communication log and the audit trail keep their own (immutable) record of what was sent. */
  async remove(userId: string, id: string) {
    const r = await this.prisma.notification.deleteMany({ where: { id, userId } });
    return { deleted: r.count };
  }
  async removeMany(userId: string, ids: string[]) {
    const r = await this.prisma.notification.deleteMany({ where: { userId, id: { in: ids.slice(0, 200) } } });
    return { deleted: r.count };
  }
  /** scope: 'read' deletes only items already read; 'all' deletes the whole inbox. */
  async clear(userId: string, scope: 'read' | 'all') {
    const r = await this.prisma.notification.deleteMany({ where: { userId, ...(scope === 'read' ? { readAt: { not: null } } : {}) } });
    return { deleted: r.count };
  }
}