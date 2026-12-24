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
exports.CollectionsService = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const audit_service_1 = require("../audit/audit.service");
const policy_service_1 = require("../authorization/policy.service");
const notification_service_1 = require("../notifications/notification.service");
const http_1 = require("../../common/http");
/**
 * Collections conduct controls. Contact is permitted only when ALL hold:
 *  - an approved country collections-rules profile exists (no rules ⇒ no contact: fail closed)
 *  - inside the permitted local-time window and below the weekly contact cap
 *  - no vulnerability, dispute, hardship, insolvency or deceased hold
 * Third-party contact is blocked unless the market profile explicitly permits it.
 */
let CollectionsService = class CollectionsService {
    prisma;
    audit;
    policy;
    notify;
    constructor(prisma, audit, policy, notify) {
        this.prisma = prisma;
        this.audit = audit;
        this.policy = policy;
        this.notify = notify;
    }
    async canContact(loanId, channel, now = new Date(), thirdParty = false) {
        const loan = await this.prisma.loan.findUniqueOrThrow({ where: { id: loanId }, include: { product: true, customer: true } });
        const reasons = [];
        const profile = await this.prisma.complianceProfile.findFirst({ where: { country: loan.country, productCategory: loan.product.category, region: { in: [loan.region ?? '*', '*'] }, status: { in: ['ACTIVE', 'RESTRICTED'] } }, orderBy: { region: 'desc' } });
        const rules = (profile?.collectionsRules ?? null);
        if (!rules)
            reasons.push('NO_APPROVED_COLLECTIONS_RULES');
        else {
            const tz = shared_1.COUNTRY_BY_CODE[loan.country]?.timezone ?? 'UTC';
            const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: 'numeric', hour12: false, weekday: 'short' }).formatToParts(now);
            const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
            const win = rules.contactWindow;
            if (win && (hour < win.startHour || hour >= win.endHour))
                reasons.push(`OUTSIDE_CONTACT_WINDOW (${win.startHour}-${win.endHour} local)`);
            if (rules.blockedChannels?.includes(channel))
                reasons.push(`CHANNEL_BLOCKED:${channel}`);
            if (thirdParty && !rules.thirdPartyContactAllowed)
                reasons.push('THIRD_PARTY_CONTACT_NOT_PERMITTED');
            if (rules.maxContactsPerWeek !== undefined) {
                const n = await this.prisma.communicationLog.count({ where: { loanId, collectionsRelated: true, status: { in: ['SENT', 'DELIVERED'] }, createdAt: { gt: new Date(now.getTime() - 7 * 86_400_000) } } });
                if (n >= rules.maxContactsPerWeek)
                    reasons.push('WEEKLY_CONTACT_LIMIT_REACHED');
            }
        }
        if (loan.customer.vulnerable)
            reasons.push('VULNERABILITY_HOLD');
        if (loan.customer.deceasedAt)
            reasons.push('DECEASED_HOLD');
        const hold = await this.prisma.collectionCase.findUnique({ where: { loanId } });
        if (hold?.holdReason)
            reasons.push(`HOLD:${hold.holdReason}`);
        if (await this.prisma.dispute.count({ where: { loanId, status: { in: ['OPEN', 'INVESTIGATING'] }, collectionsHold: true } }))
            reasons.push('OPEN_DISPUTE');
        if (await this.prisma.hardshipRequest.count({ where: { loanId, status: { in: ['SUBMITTED', 'ASSESSING', 'OFFERED'] } } }))
            reasons.push('HARDSHIP_REQUEST_PENDING');
        return { allowed: reasons.length === 0, reasons };
    }
    async ensureCase(loanId, dpd, status, arrearsMinor) {
        const stage = dpd >= 90 || status === 'LEGAL_REVIEW' ? 'LATE' : dpd >= 30 ? 'MID' : 'EARLY';
        const existing = await this.prisma.collectionCase.findUnique({ where: { loanId } });
        if (!existing)
            await this.prisma.collectionCase.create({ data: { loanId, dpd, stage, arrearsMinor: BigInt(arrearsMinor), nextActionAt: new Date() } });
        else
            await this.prisma.collectionCase.update({ where: { loanId }, data: { dpd, stage: status === 'LEGAL_REVIEW' ? 'LEGAL' : stage, arrearsMinor: BigInt(arrearsMinor), ...(existing.closedAt ? { closedAt: null, status: 'OPEN' } : {}) } });
    }
    queue(auth, q) {
        this.policy.assert(auth, 'collections:read');
        return this.prisma.collectionCase.findMany({ where: { closedAt: null, ...(q.stage ? { stage: q.stage } : {}), ...(q.status ? { status: q.status } : {}), ...(auth.staff?.countries.includes('*') ? {} : { loan: { country: { in: auth.staff?.countries ?? [] } } }) }, include: { loan: { select: { loanNumber: true, country: true, currency: true, outstandingPrincipalMinor: true, status: true, customer: { select: { legalFirstName: true, legalLastName: true, vulnerable: true } } } } }, orderBy: [{ dpd: 'desc' }], take: q.take, skip: q.skip })
            .then((rows) => rows.map((c) => ({ id: c.id, loanId: c.loanId, loanNumber: c.loan.loanNumber, customer: `${c.loan.customer.legalFirstName ?? ''} ${c.loan.customer.legalLastName ?? ''}`.trim(), vulnerable: c.loan.customer.vulnerable, country: c.loan.country, currency: c.loan.currency, dpd: c.dpd, stage: c.stage, status: c.status, arrearsMinor: (0, http_1.num)(c.arrearsMinor), holdReason: c.holdReason, assignedToId: c.assignedToId, nextActionAt: c.nextActionAt })));
    }
    async detail(auth, meta, id) {
        this.policy.assert(auth, 'collections:read');
        const c = await this.prisma.collectionCase.findUnique({ where: { id }, include: { actions: { orderBy: { createdAt: 'desc' }, take: 100 }, arrangements: true, loan: { include: { customer: { select: { id: true, legalFirstName: true, legalLastName: true, vulnerable: true } } } } } });
        if (!c)
            throw (0, http_1.notFound)('Case');
        await this.audit.record({ event: 'COLLECTION_CASE_VIEWED', ...this.audit.fromAuth(auth, meta), customerId: c.loan.customerId, resource: 'collection_case', resourceId: id, action: 'VIEW' });
        const contact = await this.canContact(c.loanId, 'PHONE');
        return { ...c, arrearsMinor: (0, http_1.num)(c.arrearsMinor), loan: { id: c.loanId, loanNumber: c.loan.loanNumber, currency: c.loan.currency, outstandingPrincipalMinor: (0, http_1.num)(c.loan.outstandingPrincipalMinor), customer: c.loan.customer }, contactPermitted: contact };
    }
    /** Log or SEND a collections action. Contacting actions are checked against conduct rules; refusals are themselves recorded. */
    async act(auth, meta, caseId, a) {
        this.policy.assert(auth, 'collections:work');
        const c = await this.prisma.collectionCase.findUniqueOrThrow({ where: { id: caseId }, include: { loan: { include: { customer: true } } } });
        const contacting = a.kind !== 'NOTE';
        const decision = contacting ? await this.canContact(c.loanId, a.channel ?? a.kind) : { allowed: true, reasons: [] };
        if (!decision.allowed) {
            await this.prisma.collectionAction.create({ data: { caseId, kind: a.kind, channel: a.channel, actorId: auth.user.id, outcome: 'BLOCKED', detail: a.detail, compliance: decision } });
            await this.audit.record({ event: 'COLLECTION_CONTACT_BLOCKED', ...this.audit.fromAuth(auth, meta), customerId: c.loan.customerId, resource: 'collection_case', resourceId: caseId, action: 'CONTACT', result: 'DENIED', details: decision });
            throw new http_1.DomainError('CONTACT_NOT_PERMITTED', 'Contact is not currently permitted for this customer', 422, { reasons: decision.reasons });
        }
        const row = await this.prisma.collectionAction.create({ data: { caseId, kind: a.kind, channel: a.channel, actorId: auth.user.id, outcome: a.outcome, detail: a.detail, compliance: decision } });
        if (['EMAIL', 'SMS', 'REMINDER', 'LETTER'].includes(a.kind) && a.kind !== 'LETTER')
            await this.notify.send({ event: 'ACCOUNT_OVERDUE', userId: c.loan.customer.userId, loanId: c.loanId, collectionsRelated: true, channels: a.kind === 'SMS' ? ['SMS', 'IN_APP'] : ['EMAIL', 'IN_APP'] });
        if (contacting)
            await this.prisma.collectionCase.update({ where: { id: caseId }, data: { lastContactAt: new Date() } });
        await this.audit.record({ event: 'COLLECTION_ACTION', ...this.audit.fromAuth(auth, meta), customerId: c.loan.customerId, resource: 'collection_case', resourceId: caseId, action: a.kind });
        return row;
    }
    async arrange(auth, meta, caseId, a) {
        this.policy.assert(auth, 'collections:work');
        const c = await this.prisma.collectionCase.findUniqueOrThrow({ where: { id: caseId } });
        const arr = await this.prisma.paymentArrangement.create({ data: { caseId, kind: a.kind, plan: a.plan, status: 'ACTIVE', approvedBy: auth.user.id } });
        await this.prisma.collectionCase.update({ where: { id: caseId }, data: { status: a.kind === 'PROMISE_TO_PAY' ? 'PROMISE_TO_PAY' : 'ARRANGEMENT' } });
        await this.audit.record({ event: 'ARRANGEMENT_CREATED', ...this.audit.fromAuth(auth, meta), resource: 'collection_case', resourceId: caseId, action: 'CREATE', details: { kind: a.kind, loanId: c.loanId } });
        return arr;
    }
    // ---------------- hardship ----------------
    async submitHardship(customerId, d) {
        const loan = await this.prisma.loan.findFirst({ where: { id: d.loanId, customerId } });
        if (!loan)
            throw (0, http_1.notFound)('Loan');
        const h = await this.prisma.hardshipRequest.create({ data: { loanId: d.loanId, customerId, reasonCode: d.reasonCode, requestedRelief: d.requestedRelief, monthlyIncomeMinor: d.monthlyIncomeMinor !== undefined ? BigInt(d.monthlyIncomeMinor) : null, monthlyExpensesMinor: d.monthlyExpensesMinor !== undefined ? BigInt(d.monthlyExpensesMinor) : null, notes: d.notes } });
        // a pending hardship request suppresses escalation & penalties immediately
        await this.prisma.loan.update({ where: { id: d.loanId }, data: { escalationHold: true } });
        await this.prisma.collectionCase.updateMany({ where: { loanId: d.loanId, closedAt: null }, data: { holdReason: 'HARDSHIP', status: 'HARDSHIP' } });
        await this.audit.record({ event: 'HARDSHIP_REQUESTED', actorType: 'CUSTOMER', customerId, resource: 'hardship_request', resourceId: h.id, action: 'CREATE', details: { relief: d.requestedRelief } });
        return h;
    }
    hardshipQueue(auth) { this.policy.assert(auth, 'collections:read'); return this.prisma.hardshipRequest.findMany({ where: { status: { in: ['SUBMITTED', 'ASSESSING', 'OFFERED'] } }, orderBy: { createdAt: 'asc' }, take: 100 }).then((r) => r.map((h) => ({ ...h, monthlyIncomeMinor: h.monthlyIncomeMinor === null ? null : (0, http_1.num)(h.monthlyIncomeMinor), monthlyExpensesMinor: h.monthlyExpensesMinor === null ? null : (0, http_1.num)(h.monthlyExpensesMinor) }))); }
    async decideHardship(auth, meta, id, d) {
        this.policy.assert(auth, 'collections:hardship_decide');
        if (d.rationale.length < 10)
            throw new http_1.DomainError('RATIONALE_REQUIRED', 'Record your rationale', 422);
        const h = await this.prisma.hardshipRequest.findUniqueOrThrow({ where: { id } });
        await this.prisma.hardshipRequest.update({ where: { id }, data: { status: d.outcome, assessedBy: auth.user.id, rationale: d.rationale, reliefGranted: d.relief, startDate: d.startDate ? (0, http_1.toDate)(d.startDate) : null, endDate: d.endDate ? (0, http_1.toDate)(d.endDate) : null } });
        const u = await this.prisma.customerProfile.findUniqueOrThrow({ where: { id: h.customerId } });
        await this.notify.send({ event: 'HARDSHIP_UPDATE', userId: u.userId, loanId: h.loanId });
        await this.audit.record({ event: 'HARDSHIP_DECISION', ...this.audit.fromAuth(auth, meta), customerId: h.customerId, resource: 'hardship_request', resourceId: id, action: 'DECIDE', details: { outcome: d.outcome } });
    }
    async respondToHardshipOffer(customerId, id, accept) {
        const h = await this.prisma.hardshipRequest.findFirst({ where: { id, customerId, status: 'OFFERED' } });
        if (!h)
            throw (0, http_1.notFound)('Offer');
        await this.prisma.hardshipRequest.update({ where: { id }, data: { status: accept ? 'ACCEPTED' : 'DECLINED' } });
        if (!accept)
            await this.prisma.loan.update({ where: { id: h.loanId }, data: { escalationHold: false } });
        return { ok: true, next: accept ? 'A loan officer will apply the agreed relief to your schedule.' : 'You can ask for a different arrangement at any time.' };
    }
    myHardship(customerId) { return this.prisma.hardshipRequest.findMany({ where: { customerId }, orderBy: { createdAt: 'desc' } }); }
    // ---------------- disputes ----------------
    async openDispute(customerId, d) {
        const loan = await this.prisma.loan.findFirst({ where: { id: d.loanId, customerId } });
        if (!loan)
            throw (0, http_1.notFound)('Loan');
        const r = await this.prisma.dispute.create({ data: { loanId: d.loanId, customerId, category: d.category, description: d.description, paymentId: d.paymentId } });
        await this.prisma.collectionCase.updateMany({ where: { loanId: d.loanId, closedAt: null }, data: { holdReason: 'DISPUTE', status: 'DISPUTED' } });
        await this.prisma.loan.update({ where: { id: d.loanId }, data: { escalationHold: true } });
        await this.audit.record({ event: 'DISPUTE_OPENED', actorType: 'CUSTOMER', customerId, resource: 'dispute', resourceId: r.id, action: 'CREATE' });
        return r;
    }
    async resolveDispute(auth, meta, id, resolution, outcome) {
        this.policy.assert(auth, 'collections:work');
        const d = await this.prisma.dispute.update({ where: { id }, data: { status: outcome, resolution, handledBy: auth.user.id, closedAt: new Date(), collectionsHold: false } });
        const stillOpen = await this.prisma.dispute.count({ where: { loanId: d.loanId, status: { in: ['OPEN', 'INVESTIGATING'] } } });
        if (!stillOpen) {
            await this.prisma.collectionCase.updateMany({ where: { loanId: d.loanId, holdReason: 'DISPUTE' }, data: { holdReason: null, status: 'OPEN' } });
            await this.prisma.loan.update({ where: { id: d.loanId }, data: { escalationHold: false } });
        }
        await this.audit.record({ event: 'DISPUTE_RESOLVED', ...this.audit.fromAuth(auth, meta), customerId: d.customerId, resource: 'dispute', resourceId: id, action: 'DECIDE', details: { outcome } });
    }
    disputes() { return this.prisma.dispute.findMany({ orderBy: { createdAt: 'desc' }, take: 100 }); }
    // ---------------- legal escalation ----------------
    async referToLegal(auth, meta, caseId, notes) {
        this.policy.assert(auth, 'collections:legal_refer');
        const c = await this.prisma.collectionCase.findUniqueOrThrow({ where: { id: caseId }, include: { loan: true } });
        if (c.holdReason)
            throw new http_1.DomainError('HOLD_ACTIVE', `Cannot escalate while a ${c.holdReason.toLowerCase()} hold is active`, 422);
        if (!['DEFAULT', 'LEGAL_REVIEW'].includes(c.loan.status))
            throw new http_1.DomainError('NOT_IN_DEFAULT', 'Loan must be in default before legal referral', 422);
        await this.prisma.$transaction([this.prisma.legalEscalation.create({ data: { loanId: c.loanId, referredBy: auth.user.id, notes } }), this.prisma.collectionCase.update({ where: { id: caseId }, data: { stage: 'LEGAL', status: 'LEGAL' } }), this.prisma.loan.update({ where: { id: c.loanId }, data: { status: 'LEGAL_REVIEW' } })]);
        await this.audit.record({ event: 'LEGAL_REFERRAL', ...this.audit.fromAuth(auth, meta), customerId: c.loan.customerId, resource: 'collection_case', resourceId: caseId, action: 'ESCALATE', details: { notes } });
    }
};
exports.CollectionsService = CollectionsService;
exports.CollectionsService = CollectionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, audit_service_1.AuditService, policy_service_1.PolicyService, notification_service_1.NotificationService])
], CollectionsService);
//# sourceMappingURL=collections.service.js.map