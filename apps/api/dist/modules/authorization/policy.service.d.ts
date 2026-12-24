import { Permission } from '@lending/shared';
import { DutyAction } from '@lending/engine';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import type { AuthContext } from '../../common/types';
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
export declare class PolicyService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    permissionsFor(roles: string[]): Set<Permission>;
    can(auth: AuthContext, perm: Permission, attrs?: ResourceAttrs): {
        allowed: boolean;
        reason?: string;
    };
    assert(auth: AuthContext, perm: Permission, attrs?: ResourceAttrs): void;
    /** Dynamic separation of duties: one person cannot hold conflicting duties on the same application/loan. */
    assertSegregation(resourceType: 'application' | 'loan', resourceId: string, actorId: string, action: DutyAction): Promise<void>;
    validateRoleSet(roles: string[]): string | null;
    allPermissions(): readonly string[];
}
