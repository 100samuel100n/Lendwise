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
exports.AmlService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const screening_service_1 = require("./screening.service");
const http_1 = require("../../common/http");
const envelope_1 = require("../../infrastructure/encryption/envelope");
let AmlService = class AmlService {
    prisma;
    audit;
    policy;
    screening;
    constructor(prisma, audit, policy, screening) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.screening = screening;
    }
    cases(q) {
        return this.prisma.complianceCase.findMany({ where: { ...(q.status ? { status: q.status } : { status: { not: 'CLOSED' } }), ...(q.type ? { type: q.type } : {}) }, orderBy: [{ priority: 'asc' }, { openedAt: 'asc' }], take: q.take, skip: q.skip });
    }
    async caseDetail(auth, meta, id) {
        const c = await this.prisma.complianceCase.findUnique({ where: { id }, include: { events: { orderBy: { createdAt: 'asc' } } } });
        if (!c)
            throw (0, http_1.notFound)('Case');
        await this.audit.record({ event: 'COMPLIANCE_CASE_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: c.customerId, resource: 'compliance_case', resourceId: id, action: 'VIEW' });
        const screening = c.applicationId ? await this.prisma.screeningResult.findMany({ where: { applicationId: c.applicationId }, orderBy: { createdAt: 'desc' } }) : [];
        return { ...c, screening };
    }
    async open(auth, meta, d) {
        this.policy.assert(auth, 'compliance:case_manage');
        const c = await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: d.type, summary: d.summary, customerId: d.customerId, applicationId: d.applicationId, loanId: d.loanId, priority: d.priority ?? 2, openedBy: auth.user.id, assignedToId: auth.user.id } });
        await this.audit.record({ event: 'COMPLIANCE_CASE_OPENED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: c.id, action: 'CREATE', details: { type: d.type } });
        return c;
    }
    async addEvent(auth, id, kind, detail) {
        this.policy.assert(auth, 'compliance:case_manage');
        return this.prisma.complianceCaseEvent.create({ data: { caseId: id, actorId: auth.user.id, kind, detail: detail } });
    }
    async escalate(auth, meta, id, toUserId) {
        this.policy.assert(auth, 'aml:escalate');
        await this.prisma.complianceCase.update({ where: { id }, data: { status: 'ESCALATED', escalatedToId: toUserId } });
        await this.addEvent(auth, id, 'ESCALATED', { toUserId });
        await this.audit.record({ event: 'COMPLIANCE_CASE_ESCALATED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: id, action: 'ESCALATE' });
    }
    async close(auth, meta, id, outcome) {
        this.policy.assert(auth, 'aml:decide');
        if (outcome.length < 10)
            throw new http_1.DomainError('RATIONALE_REQUIRED', 'Record the outcome and rationale', 422);
        await this.prisma.complianceCase.update({ where: { id }, data: { status: 'CLOSED', outcome, closedAt: new Date() } });
        await this.addEvent(auth, id, 'CLOSED', { outcome });
        await this.audit.record({ event: 'COMPLIANCE_CASE_CLOSED', ...this.audit.fromAuth(auth, meta), resource: 'compliance_case', resourceId: id, action: 'DECIDE' });
    }
    /** Ongoing monitoring (daily): typologies relevant to lending. Thresholds are configuration (SystemSetting aml.thresholds), not code. */
    async monitor() {
        const t = ((await this.prisma.systemSetting.findUnique({ where: { key: 'aml.thresholds' } }))?.value ?? { earlyRepaymentDays: 30, unappliedPctOfPrincipal: 50 });
        let raised = 0;
        const early = await this.prisma.loan.findMany({ where: { status: 'CLOSED', closureReason: 'EARLY_SETTLEMENT', closedAt: { gt: new Date(Date.now() - 2 * 86_400_000) } } });
        for (const l of early) {
            if (l.commencementDate && l.closedAt && (l.closedAt.getTime() - l.commencementDate.getTime()) / 86_400_000 <= t.earlyRepaymentDays && !(await this.prisma.complianceCase.findFirst({ where: { loanId: l.id, type: 'AML' } }))) {
                await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: 'AML', loanId: l.id, customerId: l.customerId, summary: `Loan repaid in full within ${t.earlyRepaymentDays} days of disbursement — review source of funds`, priority: 2 } });
                raised++;
            }
        }
        const susp = await this.prisma.paymentAllocation.groupBy({ by: ['loanId'], where: { bucket: 'UNAPPLIED', reversed: false }, _sum: { amountMinor: true } });
        for (const s of susp) {
            const l = await this.prisma.loan.findUnique({ where: { id: s.loanId } });
            if (l && (0, http_1.num)(s._sum.amountMinor) > ((0, http_1.num)(l.originalPrincipalMinor) * t.unappliedPctOfPrincipal) / 100 && !(await this.prisma.complianceCase.findFirst({ where: { loanId: l.id, type: 'AML', status: { not: 'CLOSED' } } }))) {
                await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: 'AML', loanId: l.id, customerId: l.customerId, summary: 'Large unapplied overpayment relative to loan size', priority: 2 } });
                raised++;
            }
        }
        return { raised };
    }
    /** Periodic re-screening of active customers against refreshed lists. */
    async rescreenActive(batch = 500) {
        const loans = await this.prisma.loan.findMany({ where: { status: { notIn: ['CLOSED', 'RECOVERED', 'PENDING_ACTIVATION'] } }, select: { customerId: true }, distinct: ['customerId'], take: batch, orderBy: { updatedAt: 'asc' } });
        let alerts = 0;
        for (const { customerId } of loans) {
            const c = await this.prisma.customerProfile.findUnique({ where: { id: customerId } });
            if (!c)
                continue;
            const rs = await this.screening.screen({ subjectType: 'CUSTOMER', subjectId: customerId, name: `${c.legalFirstName} ${c.legalLastName}`, dateOfBirth: c.dateOfBirth?.toISOString().slice(0, 10), countries: [c.countryOfResidence ?? '', ...c.citizenships].filter(Boolean) });
            if (rs.some((r) => r.status === 'ALERT')) {
                alerts++;
                await this.prisma.complianceCase.create({ data: { reference: (0, envelope_1.referenceCode)('CMP'), type: 'SANCTIONS', customerId, summary: 'Rescreening alert on existing customer', priority: 1 } });
            }
        }
        return { screened: loans.length, alerts };
    }
};
exports.AmlService = AmlService;
exports.AmlService = AmlService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, screening_service_1.ScreeningService])
], AmlService);
//# sourceMappingURL=aml.service.js.map