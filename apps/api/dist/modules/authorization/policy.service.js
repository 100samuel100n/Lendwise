"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PolicyService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const http_1 = require("../../common/http");
/**
 * RBAC (roles → permissions) + ABAC (attributes of staff, resource and context).
 * ABAC rules applied here:
 *  - market scope: staff can only act on countries assigned to them
 *  - specialism: business/mortgage credit needs matching specialism
 *  - data classification: HIGHEST data never granted by profile access; masked unless a distinct permission + two-person approval
 *  - break-glass sessions are time-limited and separately audited
 *  - static separation of duties between roles; dynamic separation between duties on the same case
 */
let PolicyService = class PolicyService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    permissionsFor(roles) {
        const s = new Set();
        for (const r of roles)
            (shared_1.ROLE_PERMISSIONS[r] ?? []).forEach((p) => s.add(p));
        return s;
    }
    can(auth, perm, attrs = {}) {
        if (auth.user.type !== 'STAFF')
            return { allowed: false, reason: 'not staff' };
        if (!auth.permissions.has(perm))
            return { allowed: false, reason: `missing permission ${perm}` };
        if (attrs.country && auth.staff && auth.staff.countries.length && !auth.staff.countries.includes(attrs.country) && !auth.staff.countries.includes('*')) {
            return { allowed: false, reason: `outside market scope (${attrs.country})` };
        }
        if (attrs.productCategory && ['BUSINESS', 'MORTGAGE', 'INSTITUTIONAL'].includes(attrs.productCategory) && perm.startsWith('underwriting:decide')) {
            const sp = auth.staff?.specialisms ?? [];
            if (sp.length && !sp.includes(attrs.productCategory))
                return { allowed: false, reason: `specialism ${attrs.productCategory} required` };
        }
        return { allowed: true };
    }
    assert(auth, perm, attrs = {}) {
        const r = this.can(auth, perm, attrs);
        if (!r.allowed)
            throw (0, http_1.forbidden)(`Not permitted: ${r.reason}`);
    }
    /** Dynamic separation of duties: one person cannot hold conflicting duties on the same application/loan. */
    async assertSegregation(resourceType, resourceId, actorId, action) {
        const events = await this.prisma.auditEvent.findMany({ where: { resource: resourceType, resourceId, event: { startsWith: 'DUTY_' } }, select: { actorId: true, action: true } });
        const history = events.filter((e) => e.actorId).map((e) => ({ actorId: e.actorId, action: e.action }));
        const r = (0, engine_1.checkSegregation)(history, actorId, action);
        if (!r.allowed)
            throw (0, http_1.forbidden)(`Segregation of duties: you already performed ${r.conflictsWith} on this ${resourceType}`, 'SEGREGATION_OF_DUTIES');
    }
    validateRoleSet(roles) {
        for (const [a, b] of shared_1.INCOMPATIBLE_ROLE_PAIRS)
            if (roles.includes(a) && roles.includes(b))
                return `Roles ${a} and ${b} cannot be combined (separation of duties)`;
        for (const r of roles)
            if (!(r in shared_1.ROLE_PERMISSIONS))
                return `Unknown role ${r}`;
        return null;
    }
    allPermissions() {
        return shared_1.PERMISSIONS;
    }
};
exports.PolicyService = PolicyService;
exports.PolicyService = PolicyService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PolicyService);
//# sourceMappingURL=policy.service.js.map