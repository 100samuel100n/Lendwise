import { Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { DomainError, forbidden, notFound } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

/** Placeholders a template may use. Everything else (balances, account numbers, names…) is rejected: messages must never carry sensitive detail. */
const ALLOWED_VARS = new Set(['brand', 'code', 'link', 'reference', 'dueDate', 'expiry', 'effective', 'what']);
const CODE_ONLY = new Set(['code', 'link']); // only for events flagged `security`

/** Maker-checker management of the e-mail/SMS/in-app wording that overrides the built-in generic defaults. */
@Injectable()
export class NotificationTemplatesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService) {}

  catalogue(auth: AuthContext) { this.policy.assert(auth, 'template:read'); return this.notify.events(); }

  list(auth: AuthContext, q: { event?: string; status?: string }) {
    this.policy.assert(auth, 'template:read');
    return this.prisma.notificationTemplate.findMany({ where: { ...(q.event ? { event: q.event } : {}), ...(q.status ? { status: q.status as any } : {}) }, orderBy: [{ event: 'asc' }, { channel: 'asc' }, { version: 'desc' }], take: 300 });
  }

  /** Static checks on the template text: it parses, and uses only allowed placeholders (code/link only on security events). */
  validate(event: string, text: string, subject?: string | null) {
    const def = this.notify.events().find((e) => e.event === event);
    if (!def) throw new DomainError('UNKNOWN_EVENT', 'Unknown event', 422);
    const problems: string[] = [];
    for (const t of [text, subject ?? '']) {
      let ast: any;
      try { ast = Handlebars.parse(t); } catch (e) { throw new DomainError('TEMPLATE_SYNTAX', `Template syntax error: ${(e as Error).message.split('\n')[0]}`, 422); }
      const walk = (n: any) => { if (!n) return; if (n.type === 'MustacheStatement' && n.path?.original) { const v = String(n.path.original); if (!ALLOWED_VARS.has(v)) problems.push(`{{${v}}} is not an allowed placeholder`); else if (CODE_ONLY.has(v) && !def.security) problems.push(`{{${v}}} is only allowed on security messages`); } (n.body ?? []).forEach(walk); };
      walk(ast);
    }
    if (/\{\{\{/.test(text)) problems.push('Unescaped {{{ }}} output is not allowed');
    if (problems.length) throw new DomainError('TEMPLATE_UNSAFE', problems.join('; '), 422, { problems });
  }

  async create(auth: AuthContext, meta: RequestMeta, d: { event: string; channel: 'EMAIL' | 'SMS' | 'IN_APP'; country?: string | null; language: string; subject?: string; body: string }) {
    this.policy.assert(auth, 'template:write');
    this.validate(d.event, d.body, d.subject);
    if (d.channel === 'SMS' && d.body.length > 320) throw new DomainError('SMS_TOO_LONG', 'SMS text should be 320 characters or fewer', 422);
    const country = d.country ? d.country.toUpperCase() : null;
    const last = await this.prisma.notificationTemplate.findFirst({ where: { event: d.event, channel: d.channel as any, country, language: d.language }, orderBy: { version: 'desc' } });
    const t = await this.prisma.notificationTemplate.create({ data: { event: d.event, channel: d.channel as any, country, language: d.language, version: (last?.version ?? 0) + 1, subject: d.subject, body: d.body, createdBy: auth.user.id } });
    await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: t.id, action: 'CREATE', details: { event: d.event, channel: d.channel, version: t.version } });
    return t;
  }
  async submit(auth: AuthContext, meta: RequestMeta, id: string) {
    this.policy.assert(auth, 'template:write');
    const t = await this.get(id);
    if (t.status !== 'DRAFT') throw new DomainError('BAD_STATE', 'Only drafts can be submitted for review', 422);
    await this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'IN_REVIEW' } });
    await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_SUBMITTED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }
  async approve(auth: AuthContext, meta: RequestMeta, id: string) {
    this.policy.assert(auth, 'template:approve');
    const t = await this.get(id);
    if (t.status !== 'IN_REVIEW') throw new DomainError('BAD_STATE', 'Only templates in review can be approved', 422);
    if (t.createdBy === auth.user.id) throw forbidden('A different person must approve this template', 'FOUR_EYES');
    this.validate(t.event, t.body, t.subject);
    await this.prisma.$transaction([
      // the newly approved version supersedes earlier approved ones for the same event/channel/country/language
      this.prisma.notificationTemplate.updateMany({ where: { event: t.event, channel: t.channel, country: t.country, language: t.language, status: 'APPROVED' }, data: { status: 'RETIRED' } }),
      this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'APPROVED', approvedBy: auth.user.id, approvedAt: new Date() } }),
    ]);
    await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_APPROVED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }
  async retire(auth: AuthContext, meta: RequestMeta, id: string) {
    this.policy.assert(auth, 'template:approve');
    await this.get(id);
    await this.prisma.notificationTemplate.update({ where: { id }, data: { status: 'RETIRED' } });
    await this.audit.record({ event: 'NOTIFICATION_TEMPLATE_RETIRED', ...this.audit.fromAuth(auth, meta), resource: 'notification_template', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }
  preview(auth: AuthContext, d: { event: string; subject?: string; body: string }) {
    this.policy.assert(auth, 'template:read');
    this.validate(d.event, d.body, d.subject);
    return { subject: d.subject ? this.notify.preview(d.subject) : null, body: this.notify.preview(d.body) };
  }
  private async get(id: string) { const t = await this.prisma.notificationTemplate.findUnique({ where: { id } }); if (!t) throw notFound('Template'); return t; }
}
