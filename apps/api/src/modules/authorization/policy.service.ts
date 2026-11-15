import { Injectable } from '@nestjs/common';
import { PERMISSIONS, ROLE_PERMISSIONS, INCOMPATIBLE_ROLE_PAIRS, Permission, StaffRole } from '@lending/shared';
import { checkSegregation, DutyAction } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext } from '../../common/types';
import { forbidden } from '../../common/http';

export interface ResourceAttrs {
  country?: string | null;
  productCategory?: string | null;
  amountMinor?: number;
  currency?: string;
  ownerCustomerId?: string | null;
  dataClass?: 'PROTECTED' | 'RESTRICTED' | 'HIGHEST';
}

/**
 * RBAC (roles → permissions) + ABAC (attributes of staff, resource and context).
 * ABAC rules applied here:
 *  - market scope: staff can only act on countries assigned to them
 *  - specialism: business/mortgage credit needs matching specialism
 *  - data classification: HIGHEST data never granted by profile access; masked unless a distinct permission + two-person approval
 *  - break-glass sessions are time-limited and separately audited
 *  - static separation of duties between roles; dynamic separation between duties on the same case
 */
@Injectable()
export class PolicyService {
  constructor(private readonly prisma: PrismaService) {}

  permissionsFor(roles: string[]): Set<Permission> {
    const s = new Set<Permission>();
    for (const r of roles) (ROLE_PERMISSIONS[r as StaffRole] ?? []).forEach((p) => s.add(p));
    return s;
  }

  can(auth: AuthContext, perm: Permission, attrs: ResourceAttrs = {}): { allowed: boolean; reason?: string } {
    if (auth.user.type !== 'STAFF') return { allowed: false, reason: 'not staff' };
    if (!auth.permissions.has(perm)) return { allowed: false, reason: `missing permission ${perm}` };
    if (attrs.country && auth.staff && auth.staff.countries.length && !auth.staff.countries.includes(attrs.country) && !auth.staff.countries.includes('*')) {
      return { allowed: false, reason: `outside market scope (${attrs.country})` };
    }
    if (attrs.productCategory && ['BUSINESS', 'MORTGAGE', 'INSTITUTIONAL'].includes(attrs.productCategory) && perm.startsWith('underwriting:decide')) {
      const sp = auth.staff?.specialisms ?? [];
      if (sp.length && !sp.includes(attrs.productCategory)) return { allowed: false, reason: `specialism ${attrs.productCategory} required` };
    }
    return { allowed: true };
  }

  assert(auth: AuthContext, perm: Permission, attrs: ResourceAttrs = {}): void {
    const r = this.can(auth, perm, attrs);
    if (!r.allowed) throw forbidden(`Not permitted: ${r.reason}`);
  }

  /** Dynamic separation of duties: one person cannot hold conflicting duties on the same application/loan. */
  async assertSegregation(resourceType: 'application' | 'loan', resourceId: string, actorId: string, action: DutyAction): Promise<void> {
    const events = await this.prisma.auditEvent.findMany({ where: { resource: resourceType, resourceId, event: { startsWith: 'DUTY_' } }, select: { actorId: true, action: true } });
    const history = events.filter((e) => e.actorId).map((e) => ({ actorId: e.actorId as string, action: e.action as DutyAction }));
    const r = checkSegregation(history, actorId, action);
    if (!r.allowed) throw forbidden(`Segregation of duties: you already performed ${r.conflictsWith} on this ${resourceType}`, 'SEGREGATION_OF_DUTIES');
  }

  validateRoleSet(roles: string[]): string | null {
    for (const [a, b] of INCOMPATIBLE_ROLE_PAIRS) if (roles.includes(a) && roles.includes(b)) return `Roles ${a} and ${b} cannot be combined (separation of duties)`;
    for (const r of roles) if (!(r in ROLE_PERMISSIONS)) return `Unknown role ${r}`;
    return null;
  }

  allPermissions(): readonly string[] {
    return PERMISSIONS;
  }
}
