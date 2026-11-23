import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';
import { ROLE_DESCRIPTIONS, ROLE_PERMISSIONS, StaffCreateSchema, STAFF_ROLES } from '@lending/shared';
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
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email }, include: { staffProfile: { include: { roles: { where: { revokedAt: null } } } } } });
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
    if (existing) return this.assignToExisting(actor, existing, dto, meta);
    const hash = await argon2.hash(randomToken(32), { type: argon2.argon2id });
    const user = await this.prisma.user.create({
      data: { type: 'STAFF', email: dto.email, status: 'ACTIVE', emailVerifiedAt: new Date(), mfaRequired: true, country: dto.countries[0] === '*' ? null : dto.countries[0], password: { create: { hash, history: [hash] } },
        staffProfile: { create: { fullName: dto.fullName, department: dto.department, managerId: dto.managerId, countries: dto.countries, specialisms: dto.specialisms ?? [], roles: { create: dto.roles.map((role) => ({ role, grantedBy: actor.user.id })) } } } },
    });
    await this.audit.record({ event: 'STAFF_CREATED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: user.id, action: 'CREATE', details: { roles: dto.roles, countries: dto.countries } });
    await this.auth.requestReset(dto.email); // sets initial password via emailed link
    return { id: user.id, pendingApproval: false };
  }

  /**
   * "Set a role for this email" when the email already has an account:
   *  - existing staff member  → the roles are ADDED (and an offboarded account is re-activated);
   *  - existing customer      → the account becomes a staff account (refused if they have loans or submitted applications, so customer records are never orphaned).
   * Either way MFA is (re)required and every current session is revoked so the new access takes effect cleanly.
   */
  private async assignToExisting(actor: AuthContext, existing: any, dto: z.infer<typeof StaffCreateSchema>, meta: RequestMeta) {
    let converted = false;
    if (existing.type !== 'STAFF') {
      const cust = await this.prisma.customerProfile.findUnique({ where: { userId: existing.id }, select: { id: true } });
      if (cust) {
        const [loans, apps] = await Promise.all([this.prisma.loan.count({ where: { customerId: cust.id } }), this.prisma.application.count({ where: { customerId: cust.id, status: { notIn: ['DRAFT', 'WITHDRAWN', 'EXPIRED'] } } })]);
        if (loans || apps) throw conflict('CUSTOMER_HAS_ACTIVITY', 'This email belongs to a customer who has loans or submitted applications. Use a different email for the staff account.');
      }
      converted = true;
    }
    const current: string[] = existing.staffProfile?.roles?.map((r: any) => r.role) ?? [];
    const next = [...new Set([...current, ...dto.roles])];
    const bad = this.policy.validateRoleSet(next);
    if (bad) throw new DomainError('INVALID_ROLE_SET', bad, 422);
    const added = dto.roles.filter((r) => !current.includes(r));
    await this.prisma.$transaction(async (tx) => {
      if (converted) await tx.user.update({ where: { id: existing.id }, data: { type: 'STAFF', status: 'ACTIVE', mfaRequired: true, emailVerifiedAt: existing.emailVerifiedAt ?? new Date() } });
      else await tx.user.update({ where: { id: existing.id }, data: { status: 'ACTIVE', mfaRequired: true } });
      if (existing.staffProfile) await tx.staffProfile.update({ where: { userId: existing.id }, data: { status: 'ACTIVE', employmentEndedAt: null, countries: dto.countries, fullName: dto.fullName || existing.staffProfile.fullName, ...(dto.department ? { department: dto.department } : {}) } });
      else await tx.staffProfile.create({ data: { userId: existing.id, fullName: dto.fullName, department: dto.department, managerId: dto.managerId, countries: dto.countries, specialisms: dto.specialisms ?? [] } });
      if (added.length) await tx.staffRoleAssignment.createMany({ data: added.map((role) => ({ userId: existing.id, role, grantedBy: actor.user.id })) });
    });
    await this.sessions.revokeAll(existing.id, 'ROLE_CHANGED');
    await this.audit.record({ event: converted ? 'STAFF_CONVERTED_FROM_CUSTOMER' : 'STAFF_ROLE_GRANTED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: existing.id, action: 'UPDATE', details: { roles: added, countries: dto.countries, converted } });
    if (converted) await this.auth.requestReset(dto.email).catch(() => undefined);
    return { id: existing.id, pendingApproval: false, existing: true, converted, rolesAdded: added };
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

  // ---------- richer access management ----------
  private place(g: any): string | null { if (!g) return null; const parts = [g.city, g.region, g.country].filter(Boolean); return parts.length ? parts.join(', ') : null; }

  /** One staff member in full: profile, roles (current + history), effective permissions, MFA devices, sessions and recent sign-ins with IP/location. */
  async detail(actor: AuthContext, userId: string, meta: RequestMeta) {
    const p = await this.prisma.staffProfile.findUnique({ where: { userId }, include: { user: true, roles: { orderBy: { grantedAt: 'desc' } } } });
    if (!p) throw notFound('Staff member');
    const [sessions, logins, devices, manager, handled] = await Promise.all([
      this.prisma.session.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 25, select: { id: true, ip: true, geo: true, geoCountry: true, userAgent: true, createdAt: true, lastSeenAt: true, expiresAt: true, revokedAt: true, revokeReason: true, breakGlass: true } }),
      this.prisma.loginEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, result: true, ip: true, geo: true, geoCountry: true, userAgent: true, riskFlags: true, createdAt: true } }),
      this.prisma.mfaDevice.findMany({ where: { userId, revokedAt: null, verifiedAt: { not: null } }, select: { id: true, kind: true, label: true, createdAt: true, lastUsedAt: true } }),
      p.managerId ? this.prisma.staffProfile.findUnique({ where: { userId: p.managerId }, select: { fullName: true } }) : null,
      this.prisma.auditEvent.count({ where: { actorId: userId } }),
    ]);
    const active = p.roles.filter((r) => !r.revokedAt).map((r) => r.role);
    const perms = [...new Set(active.flatMap((r) => (ROLE_PERMISSIONS as any)[r] ?? []))].sort();
    await this.audit.record({ event: 'STAFF_RECORD_VIEWED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'VIEW' });
    return {
      userId, fullName: p.fullName, email: p.user.email, phone: p.user.phone, department: p.department, manager: manager?.fullName ?? null, managerId: p.managerId, status: p.status, countries: p.countries, specialisms: p.specialisms,
      createdAt: p.createdAt, employmentEndedAt: p.employmentEndedAt, lastAccessReviewAt: p.lastAccessReviewAt,
      account: { status: p.user.status, lastLoginAt: p.user.lastLoginAt, mfaEnrolled: !!p.user.mfaEnrolledAt, mfaRequired: p.user.mfaRequired, failedLogins: p.user.failedLoginCount, lockedUntil: p.user.lockedUntil, passwordChangedAt: p.user.passwordChangedAt },
      roles: p.roles.map((r) => ({ id: r.id, role: r.role, grantedAt: r.grantedAt, grantedBy: r.grantedBy, approvedBy: r.approvedBy, revokedAt: r.revokedAt })),
      permissions: perms, mfaDevices: devices, actionsRecorded: handled,
      sessions: sessions.map((x) => ({ id: x.id, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, org: (x.geo as any)?.org ?? null, device: x.userAgent, startedAt: x.createdAt, lastSeenAt: x.lastSeenAt, active: !x.revokedAt && x.expiresAt > new Date(), revokedAt: x.revokedAt, revokeReason: x.revokeReason, breakGlass: x.breakGlass })),
      logins: logins.map((x) => ({ id: x.id, result: x.result, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, device: x.userAgent, flags: x.riskFlags, at: x.createdAt })),
    };
  }

  async updateProfile(actor: AuthContext, userId: string, d: { fullName?: string; department?: string | null; managerId?: string | null }, meta: RequestMeta) {
    if (d.managerId === userId) throw new DomainError('INVALID', 'A person cannot be their own manager', 422);
    const p = await this.prisma.staffProfile.findUnique({ where: { userId } });
    if (!p) throw notFound('Staff member');
    await this.prisma.staffProfile.update({ where: { userId }, data: { ...(d.fullName ? { fullName: d.fullName.trim().slice(0, 120) } : {}), ...(d.department !== undefined ? { department: d.department?.trim().slice(0, 80) || null } : {}), ...(d.managerId !== undefined ? { managerId: d.managerId } : {}) } });
    await this.audit.record({ event: 'STAFF_PROFILE_UPDATED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { fields: Object.keys(d) } });
  }

  /** Temporarily suspend (blocks sign-in, ends every session) or reinstate a staff account. Offboarded accounts are re-activated by adding a role again. */
  async setStatus(actor: AuthContext, userId: string, status: 'ACTIVE' | 'SUSPENDED', reason: string, meta: RequestMeta) {
    if (userId === actor.user.id) throw new DomainError('INVALID', 'You cannot change your own status', 422);
    if (!reason || reason.trim().length < 10) throw new DomainError('REASON_REQUIRED', 'Record a reason (10+ characters)', 422);
    const p = await this.prisma.staffProfile.findUnique({ where: { userId } });
    if (!p) throw notFound('Staff member');
    if (p.status === 'OFFBOARDED') throw new DomainError('INVALID_STATE', 'This account was offboarded. Add a role to re-activate it.', 409);
    await this.prisma.$transaction([
      this.prisma.staffProfile.update({ where: { userId }, data: { status } }),
      this.prisma.user.update({ where: { id: userId }, data: { status: status === 'ACTIVE' ? 'ACTIVE' : 'DISABLED', ...(status === 'ACTIVE' ? { failedLoginCount: 0, lockedUntil: null } : {}) } }),
    ]);
    if (status === 'SUSPENDED') await this.sessions.revokeAll(userId, 'SUSPENDED');
    await this.audit.record({ event: status === 'SUSPENDED' ? 'STAFF_SUSPENDED' : 'STAFF_REINSTATED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', reason });
  }

  async revokeSessions(actor: AuthContext, userId: string, sessionId: string | undefined, meta: RequestMeta) {
    const r = sessionId ? await this.sessions.revoke(sessionId, 'ADMIN_REVOKED') : await this.sessions.revokeAll(userId, 'ADMIN_REVOKED');
    await this.audit.record({ event: 'STAFF_SESSIONS_REVOKED', ...this.audit.fromAuth(actor, meta), resource: 'staff', resourceId: userId, action: 'UPDATE', details: { sessionId: sessionId ?? 'all', count: (r as any).count } });
    return { revoked: (r as any).count };
  }

  /** Every currently active staff session with IP, location and device — the "who is in the system right now" view. */
  async activeSessions() {
    const rows = await this.prisma.session.findMany({ where: { audience: 'STAFF', revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastSeenAt: 'desc' }, take: 200, include: { user: { select: { email: true, staffProfile: { select: { fullName: true } } } } } });
    return rows.map((x) => ({ id: x.id, userId: x.userId, name: x.user.staffProfile?.fullName ?? x.user.email, email: x.user.email, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, org: (x.geo as any)?.org ?? null, device: x.userAgent, startedAt: x.createdAt, lastSeenAt: x.lastSeenAt, breakGlass: x.breakGlass, mfa: !!x.mfaVerifiedAt }));
  }

  /** Staff sign-in activity across the organisation (successes, failures, lock-outs, blocked attempts) with risk flags. */
  async loginActivity(q: { result?: string; take?: number; skip?: number }) {
    const rows = await this.prisma.loginEvent.findMany({ where: { audience: 'STAFF', ...(q.result ? { result: q.result } : {}) }, orderBy: { createdAt: 'desc' }, take: Math.min(q.take ?? 50, 200), skip: q.skip ?? 0 });
    const ids = [...new Set(rows.map((r) => r.userId).filter(Boolean))] as string[];
    const people = ids.length ? await this.prisma.staffProfile.findMany({ where: { userId: { in: ids } }, select: { userId: true, fullName: true } }) : [];
    const name = new Map(people.map((x) => [x.userId, x.fullName]));
    return rows.map((x) => ({ id: x.id, who: x.userId ? name.get(x.userId) ?? x.userId : 'unknown account', result: x.result, ip: x.ip, location: this.place(x.geo) ?? x.geoCountry, device: x.userAgent, flags: x.riskFlags, at: x.createdAt }));
  }

  /** Role catalogue: purpose, permission list and how many people hold each role right now. */
  async roleMatrix() {
    const counts = await this.prisma.staffRoleAssignment.groupBy({ by: ['role'], where: { revokedAt: null }, _count: { _all: true } });
    const n = new Map(counts.map((c) => [c.role, c._count._all]));
    return (STAFF_ROLES as readonly string[]).map((role) => ({ role, description: (ROLE_DESCRIPTIONS as any)[role] ?? '', permissions: ((ROLE_PERMISSIONS as any)[role] ?? []) as string[], members: n.get(role) ?? 0 }));
  }

  /** Headline numbers for the access-management header. */
  async summary() {
    const [active, suspended, offboarded, noMfa, sessions, failed24h, overdueReviews] = await Promise.all([
      this.prisma.staffProfile.count({ where: { status: 'ACTIVE' } }), this.prisma.staffProfile.count({ where: { status: 'SUSPENDED' } }), this.prisma.staffProfile.count({ where: { status: 'OFFBOARDED' } }),
      this.prisma.staffProfile.count({ where: { status: 'ACTIVE', user: { mfaEnrolledAt: null } } }),
      this.prisma.session.count({ where: { audience: 'STAFF', revokedAt: null, expiresAt: { gt: new Date() } } }),
      this.prisma.loginEvent.count({ where: { audience: 'STAFF', result: { in: ['BAD_PASSWORD', 'MFA_FAILED', 'LOCKED', 'BLOCKED'] }, createdAt: { gt: new Date(Date.now() - 86_400_000) } } }),
      this.prisma.staffProfile.count({ where: { status: 'ACTIVE', OR: [{ lastAccessReviewAt: null }, { lastAccessReviewAt: { lt: new Date(Date.now() - 90 * 86_400_000) } }] } }),
    ]);
    return { active, suspended, offboarded, withoutMfa: noMfa, activeSessions: sessions, failedSignIns24h: failed24h, accessReviewOverdue: overdueReviews };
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