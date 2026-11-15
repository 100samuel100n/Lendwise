import { Injectable, Inject } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { NotificationService } from '../notifications/notification.service';
import { CONFIG, AppConfig } from '../../config/config';
import { randomToken, sha256Hex } from '../../infrastructure/encryption/envelope';
import { DomainError, forbidden, notFound, num } from '../../common/http';
import type { AuthContext, RequestMeta } from '../../common/types';

const EDITABLE = ['DRAFT', 'AWAITING_DOCUMENTS', 'AWAITING_VERIFICATION', 'UNDER_REVIEW', 'REFERRED'];

/** Guarantor lifecycle: INVITED → CONSENTED (guarantor signs in and agrees) → VERIFIED (staff verify identity) → RELEASED (loan closed). */
@Injectable()
export class GuarantorsService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly notify: NotificationService, @Inject(CONFIG) private readonly cfg: AppConfig) {}

  private view(g: any) {
    return { id: g.id, applicationId: g.applicationId, fullName: g.fullName, email: g.email, relationship: g.relationship, status: g.status, guaranteeLimitMinor: g.guaranteeLimitMinor === null ? null : num(g.guaranteeLimitMinor), consentedAt: g.consentedAt, verifiedAt: g.verifiedAt, createdAt: g.createdAt };
  }

  // ---------------------------------------------------------------- applicant
  async list(customerId: string, applicationId: string) {
    const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId } });
    if (!app) throw notFound('Application');
    return (await this.prisma.guarantor.findMany({ where: { applicationId }, orderBy: { createdAt: 'asc' } })).map((g) => this.view(g));
  }

  async invite(customerId: string, applicationId: string, d: { fullName: string; email: string; relationship?: string; guaranteeLimitMinor?: number }) {
    const app = await this.prisma.application.findFirst({ where: { id: applicationId, customerId }, include: { customer: { include: { user: { select: { email: true } } } } } });
    if (!app) throw notFound('Application');
    if (!EDITABLE.includes(app.status)) throw new DomainError('NOT_EDITABLE', 'Guarantors can no longer be changed for this application', 422);
    const email = d.email.trim().toLowerCase();
    if (email === (app as any).customer?.user?.email?.toLowerCase()) throw new DomainError('SELF_GUARANTEE', 'You cannot guarantee your own loan', 422);
    if (await this.prisma.guarantor.count({ where: { applicationId, email, status: { notIn: ['DECLINED', 'RELEASED'] } } })) throw new DomainError('DUPLICATE', 'That person has already been invited', 409);
    if ((await this.prisma.guarantor.count({ where: { applicationId, status: { notIn: ['DECLINED', 'RELEASED'] } } })) >= 4) throw new DomainError('TOO_MANY', 'A maximum of 4 guarantors per application', 422);
    const token = randomToken(24);
    const g = await this.prisma.guarantor.create({ data: { applicationId, fullName: d.fullName.trim(), email, relationship: d.relationship, guaranteeLimitMinor: d.guaranteeLimitMinor !== undefined ? BigInt(d.guaranteeLimitMinor) : null, inviteTokenHash: sha256Hex(token), inviteExpiresAt: new Date(Date.now() + 14 * 86_400_000) } });
    await this.notify.sendDirect('GUARANTOR_INVITE', email, { link: `${this.cfg.PUBLIC_WEB_URL}/portal/guarantee?token=${token}` });
    await this.audit.record({ event: 'GUARANTOR_INVITED', actorType: 'CUSTOMER', customerId, resource: 'application', resourceId: applicationId, action: 'CREATE', details: { guarantorId: g.id } });
    return this.view(g);
  }

  async remove(customerId: string, id: string) {
    const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: true } });
    if (!g || g.application.customerId !== customerId) throw notFound('Guarantor');
    if (!['INVITED', 'CONSENTED'].includes(g.status)) throw new DomainError('NOT_REMOVABLE', 'This guarantor can no longer be removed', 422);
    await this.prisma.guarantor.update({ where: { id }, data: { status: 'DECLINED', inviteTokenHash: null } });
    await this.audit.record({ event: 'GUARANTOR_REMOVED', actorType: 'CUSTOMER', customerId, resource: 'guarantor', resourceId: id, action: 'UPDATE' });
    return { ok: true };
  }

  // ---------------------------------------------------------------- guarantor
  async myGuarantees(customerId: string) {
    const rows = await this.prisma.guarantor.findMany({ where: { customerId }, include: { application: { select: { reference: true, amountMinor: true, currency: true, status: true } } }, orderBy: { createdAt: 'desc' } });
    return rows.map((g) => ({ ...this.view(g), application: { reference: g.application.reference, amountMinor: num(g.application.amountMinor), currency: g.application.currency, status: g.application.status } }));
  }

  /** What the invitee sees BEFORE agreeing (no applicant personal data beyond what is needed). */
  async inviteSummary(auth: AuthContext, token: string) {
    const g = await this.byToken(token);
    this.assertInvitee(auth, g.email);
    return { id: g.id, applicationReference: g.application.reference, amountMinor: num(g.application.amountMinor), currency: g.application.currency, termPeriods: g.application.termPeriods, guaranteeLimitMinor: g.guaranteeLimitMinor === null ? null : num(g.guaranteeLimitMinor) };
  }
  async accept(auth: AuthContext, meta: RequestMeta, token: string) {
    const g = await this.byToken(token);
    this.assertInvitee(auth, g.email);
    if (g.application.customerId === auth.customerId) throw new DomainError('SELF_GUARANTEE', 'You cannot guarantee your own loan', 422);
    await this.prisma.guarantor.update({ where: { id: g.id }, data: { customerId: auth.customerId, status: 'CONSENTED', consentedAt: new Date(), inviteTokenHash: null } });
    await this.audit.record({ event: 'GUARANTOR_CONSENTED', ...this.audit.fromAuth(auth, meta), customerId: auth.customerId, resource: 'guarantor', resourceId: g.id, action: 'UPDATE' });
    return { ok: true };
  }
  async decline(auth: AuthContext, meta: RequestMeta, token: string) {
    const g = await this.byToken(token);
    this.assertInvitee(auth, g.email);
    await this.prisma.guarantor.update({ where: { id: g.id }, data: { status: 'DECLINED', inviteTokenHash: null } });
    await this.audit.record({ event: 'GUARANTOR_DECLINED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: g.id, action: 'UPDATE' });
    return { ok: true };
  }
  private async byToken(token: string) {
    const g = await this.prisma.guarantor.findUnique({ where: { inviteTokenHash: sha256Hex(token) }, include: { application: true } });
    if (!g || g.status !== 'INVITED' || !g.inviteExpiresAt || g.inviteExpiresAt < new Date()) throw new DomainError('INVITE_INVALID', 'This invitation is invalid or has expired', 422);
    return g;
  }
  /** The invitation is bound to the invited e-mail address: only the account holding that address can accept. */
  private assertInvitee(auth: AuthContext, invitedEmail: string) {
    if (auth.user.email.toLowerCase() !== invitedEmail.toLowerCase()) throw forbidden('Sign in with the email address that received the invitation', 'WRONG_ACCOUNT');
  }

  // ---------------------------------------------------------------- staff
  async forApplication(auth: AuthContext, applicationId: string) {
    const app = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!app) throw notFound('Application');
    this.policy.assert(auth, 'application:read', { country: app.country });
    return (await this.prisma.guarantor.findMany({ where: { applicationId }, orderBy: { createdAt: 'asc' } })).map((g) => this.view(g));
  }
  async verify(auth: AuthContext, meta: RequestMeta, id: string, note: string) {
    const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: true } });
    if (!g) throw notFound('Guarantor');
    this.policy.assert(auth, 'verification:decide', { country: g.application.country });
    if (g.status !== 'CONSENTED') throw new DomainError('NOT_CONSENTED', 'The guarantor must consent before verification', 422);
    await this.prisma.guarantor.update({ where: { id }, data: { status: 'VERIFIED', verifiedAt: new Date(), verifiedBy: auth.user.id } });
    await this.audit.record({ event: 'GUARANTOR_VERIFIED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: id, action: 'UPDATE', reason: note });
    return { ok: true };
  }
  async release(auth: AuthContext, meta: RequestMeta, id: string, reason: string) {
    const g = await this.prisma.guarantor.findUnique({ where: { id }, include: { application: { include: { loan: true } } } });
    if (!g) throw notFound('Guarantor');
    this.policy.assert(auth, 'loan:modify_terms', { country: g.application.country });
    if (g.application.loan && !['CLOSED', 'REFINANCED', 'RECOVERED'].includes(g.application.loan.status)) throw new DomainError('LOAN_OPEN', 'A guarantor can only be released once the loan is closed (or by a documented legal release)', 422);
    await this.prisma.guarantor.update({ where: { id }, data: { status: 'RELEASED', releasedAt: new Date() } });
    await this.audit.record({ event: 'GUARANTOR_RELEASED', ...this.audit.fromAuth(auth, meta), resource: 'guarantor', resourceId: id, action: 'UPDATE', reason });
    return { ok: true };
  }
}
