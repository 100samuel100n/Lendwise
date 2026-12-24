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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApplicationsController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const applications_service_1 = require("./applications.service");
const origination_service_1 = require("../loan-origination/origination.service");
const agreements_service_1 = require("../agreements/agreements.service");
let ApplicationsController = class ApplicationsController {
    svc;
    orig;
    agreements;
    prisma;
    constructor(svc, orig, agreements, prisma) {
        this.svc = svc;
        this.orig = orig;
        this.agreements = agreements;
        this.prisma = prisma;
    }
    // ---------------- customer wizard ----------------
    list(a) { return this.svc.list(a); }
    create(b, a, m) { return this.svc.create(a, m, b); }
    get(id, a) { return this.svc.view(a, id); }
    step(id, step, b, a, m) { return this.svc.saveStep(a, m, id, step.toUpperCase(), b); }
    docsDone(id, a) { return this.svc.completeDocuments(a, id); }
    disclose(id, type, a) { return this.svc.presentDisclosure(a, id, type.toUpperCase()); }
    submit(id, b, a, m) { return this.svc.submit(a, m, id, b.agreementSignatureId); }
    withdraw(id, b, a, m) { return this.svc.withdraw(a, m, id, b?.reason); }
    respond(id, rid, a) { return this.svc.respondToInformationRequest(a, id, rid); }
    // ---------------- offer ----------------
    async offer(id, a) {
        const docs = await this.prisma.generatedDocument.findMany({ where: { applicationId: id, customerId: a.customerId, type: { in: ['LOAN_OFFER_LETTER', 'APR_DISCLOSURE', 'REPAYMENT_SCHEDULE', 'LOAN_AGREEMENT'] }, status: { not: 'SUPERSEDED' } }, select: { id: true, type: true, status: true, acknowledgedAt: true, signatures: { select: { id: true, signedAt: true } } } });
        const app = await this.prisma.application.findFirst({ where: { id, customerId: a.customerId }, select: { status: true, expiresAt: true } });
        return { status: app?.status, expiresAt: app?.expiresAt, documents: docs };
    }
    accept(id, b, a, m) { return this.orig.acceptOffer(a, m, id, b.signatureId); }
    decline(id, a, m) { return this.orig.declineOffer(a, m, id).then(() => ({ ok: true })); }
    // ---------------- staff ----------------
    async adminList(a, q) {
        const p = (0, http_1.pageParams)(q);
        const scope = a.staff?.countries.includes('*') ? {} : { country: { in: a.staff?.countries ?? [] } };
        const where = { ...scope, ...(q.status ? { status: q.status } : {}), ...(q.country ? { country: q.country } : {}), ...(q.q ? { reference: { contains: String(q.q), mode: 'insensitive' } } : {}) };
        const [rows, total] = await Promise.all([this.prisma.application.findMany({ where, orderBy: { createdAt: 'desc' }, take: p.take, skip: p.skip, include: { product: { select: { name: true, category: true } }, customer: { select: { legalFirstName: true, legalLastName: true } } } }), this.prisma.application.count({ where })]);
        return { total, rows: rows.map((r) => ({ id: r.id, reference: r.reference, status: r.status, country: r.country, product: r.product.name, category: r.product.category, amountMinor: (0, http_1.num)(r.amountMinor), currency: r.currency, applicant: `${r.customer.legalFirstName ?? ''} ${r.customer.legalLastName ?? ''}`.trim(), assignedToId: r.assignedToId, submittedAt: r.submittedAt, flags: a.permissions.has('aml:read') ? r.riskFlags : r.riskFlags.filter((f) => !f.startsWith('SCREENING') && f !== 'PEP_DECLARED') })) };
    }
    satisfy(id, code, a, m) { return this.orig.satisfyCondition(a, m, id, code); }
};
exports.ApplicationsController = ApplicationsController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/applications'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "list", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.LoanSelectionSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "create", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/applications/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "get", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Put)('me/applications/:id/steps/:step'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('step')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, decorators_1.Auth)()),
    __param(4, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "step", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/documents/complete'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "docsDone", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/disclosures/:type'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('type')),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "disclose", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/submit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(shared_1.SubmissionSchema.extend({})))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "submit", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/withdraw'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "withdraw", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/information-requests/:rid/respond'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('rid')),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "respond", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/applications/:id/offer'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], ApplicationsController.prototype, "offer", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/offer/accept'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "accept", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/offer/decline'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "decline", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('application:read'),
    (0, common_1.Get)('admin/applications'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", Promise)
], ApplicationsController.prototype, "adminList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('application:conditional_offer'),
    (0, common_1.Post)('admin/applications/:id/conditions/:code/satisfy'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('code')),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object, Object]),
    __metadata("design:returntype", void 0)
], ApplicationsController.prototype, "satisfy", null);
exports.ApplicationsController = ApplicationsController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [applications_service_1.ApplicationsService, origination_service_1.OriginationService, agreements_service_1.AgreementsService, prisma_service_1.PrismaService])
], ApplicationsController);
//# sourceMappingURL=applications.controller.js.map