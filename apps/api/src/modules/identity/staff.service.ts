import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { StaffCreateSchema } from '@lending/shared';
import { z } from 'zod';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { PolicyService } from '../authorization/policy.service';
import { TwoPersonService } from '../authorization/two-person.service';
import { AuthService } from '../authentication/auth.service';
import { SessionService } from '../authentication/session.service';
import { DomainError, conflict, notFound } from '../../common/http';
import { randomToken } from '../../infrastructure/encryption/envelope';
import type { AuthContext, RequestMeta } from '../../common/types';

export const PRIVILEGED_ROLES = ['SUPER_ADMIN', 'LENDING_ADMIN', 'FINANCE_OFFICER', 'COMPLIANCE_OFFICER', 'SENIOR_UNDERWRITER', 'RISK_MANAGER'];

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly policy: PolicyService, private readonly twoPerson: TwoPersonService, private readonly auth: AuthService, private readonly sessions: SessionService) {}

  list(q: { status?: string; role?: string }) {
    return this.prisma.staffProfile.findMany({ where: { ...(q.status ? { status: q.status as any } : {}), ...(q.role ? { roles: { some: { role: q.role, revokedAt: null } } } : {}) }, include: { user: { select: { email: true, lastLoginAt: true, mfaEnrolledAt: true, status: true } }, roles: { where: { revokedAt: null }, select: { role: true, grantedAt: true } } }, orderBy: { fullName: 'asc' }, take: 200 });
  }

  /** Create staff. Privileged roles require a prior approved two-person request; the new person must enrol MFA at first login. */
  async create(actor: AuthContext, dto: z.infer<typeof StaffCreateSchema>, meta: RequestMeta) {
    const bad = this.policy.validateRoleSet(dto.roles);
    if (bad) throw new DomainError('INVALID_ROLE_SET', bad, 422);
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) throw conflict('EMAIL_EXISTS', 'A user with this email already exists');
    const privileged = dto.roles.filter((r) => PRIVILEGED_ROLES.includes(r));
    const payload = { email: dto.email, roles: dto.roles, countries: dto.countries };
    if (privileged.length && !actor.roles.includes('SUPER_ADMIN')) {
      try { await this.twoPerson.consume(actor.user.id, 'PRIVILEGED_ROLE_GRANT', 'staff', dto.email, payload); }
      catch (e) {
        if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e;
        const r = await this.twoPerson.request(actor, { action: 'PRIVILEGED_ROLE_GRANT', resourceType: 'staff', resourceId: dto.email, payload });
        return { pendingApproval: true, approvalRequestId: r.id };
      }
    }
    const hash = await argon2.hash(randomToken(32), { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: { type: 'STAFF', email: dto.email, status: 'ACTIVE', emailVerifiedAt: new Date(), mfaRequired: true, country: dto.countries[0] === '*' ? null : dto.countries[0], password: { create: { hash, history: [hash] } },
        staffProfile: { create: { fullName: dto.fullName, department: dto.department, managerId: dto.managerId, countries: dto.countries, specialisms: dto.specialisms ?? [], roles: { create: dto.roles.map((role) => ({ role, grantedBy: actor.user.id })) } } } },
    });
    await this.audit.record({ event: 'STAFF_CREATED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: user.id, action: 'CREATE', details: { roles: dto.roles, countries: dto.countries } });
    await this.auth.requestReset(dto.email); // sets initial password via emailed link
    return { id: user.id, pendingApproval: false };
  }

  async grantRole(actor: AuthContext, userId: string, role: string, meta: RequestMeta) {
    const s = await this.prisma.staffProfile.findUnique({ where: { userId }, include: { roles: { where: { revokedAt: null } } } });
    if (!s) throw notFound('Staff member');
    const next = [...new Set([...s.roles.map((r) => r.role), role])];
    const bad = this.policy.validateRoleSet(next);
    if (bad) throw new DomainError('INVALID_ROLE_SET', bad, 422);
    if (PRIVILEGED_ROLES.includes(role) && !actor.roles.includes('SUPER_ADMIN')) {
      const payload = { userId, role };
      try { await this.twoPerson.consume(actor.user.id, 'PRIVILEGED_ROLE_GRANT', 'staff', userId, payload); }
      catch (e) {
        if ((e as DomainError).code !== 'TWO_PERSON_REQUIRED') throw e;
        const r = await this.twoPerson.request(actor, { action: 'PRIVILEGED_ROLE_GRANT', resourceType: 'staff', resourceId: userId, payload });
        return { pendingApproval: true, approvalRequestId: r.id };
      }
    }
    await this.prisma.staffRoleAssignment.create({ data: { userId, role, grantedBy: actor.user.id } });
    await this.sessions.revokeAll(userId, 'ROLE_CHANGED');
    await this.audit.record({ event: 'STAFF_ROLE_GRANTED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { role } });
    return { pendingApproval: false };
  }

  async revokeRole(actor: AuthContext, userId: string, role: string, meta: RequestMeta) {
    await this.prisma.staffRoleAssignment.updateMany({ where: { userId, role, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.sessions.revokeAll(userId, 'ROLE_CHANGED');
    await this.audit.record({ event: 'STAFF_ROLE_REVOKED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { role } });
  }

  async updateScope(actor: AuthContext, userId: string, data: { countries?: string[]; specialisms?: string[] }, meta: RequestMeta) {
    await this.prisma.staffProfile.update({ where: { userId }, data });
    await this.audit.record({ event: 'STAFF_SCOPE_CHANGED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: data as any });
  }

  /** Immediate offboarding: no residual access (sessions, passkeys/TOTP, roles all revoked). */
  async offboard(actor: AuthContext, userId: string, reason: string, meta: RequestMeta) {
    if (userId === actor.user.id) throw new DomainError('INVALID', 'You cannot offboard yourself', 422);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { status: 'DISABLED' } }),
      this.prisma.staffProfile.update({ where: { userId }, data: { status: 'OFFBOARDED', employmentEndedAt: new Date() } }),
      this.prisma.staffRoleAssignment.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.mfaDevice.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
      this.prisma.breakGlassSession.updateMany({ where: { staffUserId: userId, endedAt: null }, data: { endedAt: new Date() } }),
    ]);
    await this.sessions.revokeAll(userId, 'OFFBOARDED');
    await this.audit.record({ event: 'STAFF_OFFBOARDED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', reason });
  }

  // ---------- break-glass ----------
  async startBreakGlass(actor: AuthContext, dto: { reason: string; incidentRef: string; permissions: string[] }, meta: RequestMeta) {
    const bg = await this.prisma.breakGlassSession.create({ data: { staffUserId: actor.user.id, reason: dto.reason, incidentRef: dto.incidentRef, scope: { permissions: dto.permissions } as any, expiresAt: new Date(Date.now() + 30 * 60_000) } });
    await this.audit.record({ event: 'BREAK_GLASS_STARTED', ...this.audit.fromAuth(actor, meta), resource: 'break_glass', resourceId: bg.id, action: 'CREATE', reason: dto.reason, details: { incidentRef: dto.incidentRef, permissions: dto.permissions } });
    return { id: bg.id, expiresAt: bg.expiresAt };
  }
  endBreakGlass(actor: AuthContext, id: string) {
    return this.prisma.breakGlassSession.updateMany({ where: { id, staffUserId: actor.user.id, endedAt: null }, data: { endedAt: new Date() } });
  }
  breakGlassSessions() { return this.prisma.breakGlassSession.findMany({ orderBy: { startedAt: 'desc' }, take: 100 }); }
  async reviewBreakGlass(actor: AuthContext, id: string, outcome: string, meta: RequestMeta) {
    const bg = await this.prisma.breakGlassSession.findUnique({ where: { id } });
    if (!bg) throw notFound('Break-glass session');
    if (bg.staffUserId === actor.user.id) throw new DomainError('SELF_REVIEW', 'You cannot review your own emergency access', 403);
    await this.prisma.breakGlassSession.update({ where: { id }, data: { reviewedBy: actor.user.id, reviewedAt: new Date(), reviewOutcome: outcome } });
    await this.audit.record({ event: 'BREAK_GLASS_REVIEWED', ...this.audit.fromAuth(actor, meta), resource: 'break_glass', resourceId: id, action: 'UPDATE', details: { outcome } });
  }

  // ---------- periodic access reviews ----------
  async startAccessReview(actor: AuthContext, name: string, dueInDays: number) {
    const staff = await this.prisma.staffProfile.findMany({ where: { status: 'ACTIVE' }, include: { roles: { where: { revokedAt: null } } } });
    const rv = await this.prisma.accessReview.create({ data: { name, startedBy: actor.user.id, dueAt: new Date(Date.now() + dueInDays * 86_400_000), items: { create: staff.map((s) => ({ staffUserId: s.userId, roles: s.roles.map((r) => r.role) })) } } });
    await this.audit.record({ event: 'ACCESS_REVIEW_STARTED', ...this.audit.fromAuth(actor), resource: 'access_review', resourceId: rv.id, action: 'CREATE' });
    return rv;
  }
  accessReviews() { return this.prisma.accessReview.findMany({ orderBy: { createdAt: 'desc' }, include: { items: true }, take: 20 }); }
  async decideReviewItem(actor: AuthContext, itemId: string, decision: 'CERTIFIED' | 'REVOKED', comment?: string) {
    const item = await this.prisma.accessReviewItem.findUnique({ where: { id: itemId } });
    if (!item) throw notFound('Review item');
    if (item.staffUserId === actor.user.id) throw new DomainError('SELF_REVIEW', 'You cannot certify your own access', 403);
    await this.prisma.accessReviewItem.update({ where: { id: itemId }, data: { decision, reviewerId: actor.user.id, decidedAt: new Date(), comment } });
    if (decision === 'REVOKED') {
      await this.prisma.staffRoleAssignment.updateMany({ where: { userId: item.staffUserId, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.sessions.revokeAll(item.staffUserId, 'ACCESS_REVIEW_REVOKED');
    }
    await this.prisma.staffProfile.update({ where: { userId: item.staffUserId }, data: { lastAccessReviewAt: new Date() } });
    await this.audit.record({ event: 'ACCESS_REVIEW_DECISION', ...this.audit.fromAuth(actor), resource: 'staff', resourceId: item.staffUserId, action: 'UPDATE', details: { decision } });
  }
}
