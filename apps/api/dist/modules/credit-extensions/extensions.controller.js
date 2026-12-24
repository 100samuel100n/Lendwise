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
exports.ExtensionsController = void 0;
const common_1 = require("@nestjs/common");
const zod_1 = require("zod");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const collateral_service_1 = require("./collateral.service");
const guarantors_service_1 = require("./guarantors.service");
const business_kyb_service_1 = require("./business-kyb.service");
const facilities_service_1 = require("./facilities.service");
const rates_service_1 = require("./rates.service");
const statements_service_1 = require("./statements.service");
const notification_templates_service_1 = require("./notification-templates.service");
const payments_service_1 = require("../repayment/payments.service");
const loans_service_1 = require("../loan-servicing/loans.service");
const http_2 = require("../../common/http");
const date = zod_1.z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const minor = zod_1.z.number().int().positive();
const Declare = zod_1.z.object({ type: zod_1.z.string(), description: zod_1.z.string().min(3).max(300), details: zod_1.z.record(zod_1.z.unknown()).optional(), insuranceExpiry: date.optional() });
const Register = Declare.extend({ country: zod_1.z.string().length(2), ownerCustomerId: zod_1.z.string().uuid().optional(), ownerBusinessId: zod_1.z.string().uuid().optional(), registryRef: zod_1.z.string().max(100).optional() });
const Valuation = zod_1.z.object({ valueMinor: minor, currency: zod_1.z.string().length(3), method: zod_1.z.string(), valuer: zod_1.z.string().min(2).max(120), valuationDate: date, nextDue: date.optional(), documentId: zod_1.z.string().uuid().optional() });
const Lien = zod_1.z.object({ loanId: zod_1.z.string().uuid().optional(), applicationId: zod_1.z.string().uuid().optional(), rank: zod_1.z.number().int().min(1).max(5).optional(), maxAdvanceMinor: zod_1.z.number().int().nonnegative().optional(), registryRef: zod_1.z.string().max(100).optional(), registeredAt: date.optional() });
const Reason = zod_1.z.object({ reason: zod_1.z.string().min(3).max(500) });
const Invite = zod_1.z.object({ fullName: zod_1.z.string().min(2).max(120), email: zod_1.z.string().email(), relationship: zod_1.z.string().max(60).optional(), guaranteeLimitMinor: minor.optional() });
const Token = zod_1.z.object({ token: zod_1.z.string().min(10).max(200) });
const Draw = zod_1.z.object({ amountMinor: minor, termPeriods: zod_1.z.number().int().min(1).max(600), purpose: zod_1.z.string().max(200).optional() });
const NewFacility = zod_1.z.object({ customerId: zod_1.z.string().uuid(), businessId: zod_1.z.string().uuid().optional(), productId: zod_1.z.string().uuid(), currency: zod_1.z.string().length(3), limitMinor: minor, expiryDate: date.optional(), revolving: zod_1.z.boolean().optional() });
const Rate = zod_1.z.object({ name: zod_1.z.string().min(2).max(30), effectiveDate: date, ratePct: zod_1.z.number(), source: zod_1.z.string().max(100).optional() });
const Tpl = zod_1.z.object({ event: zod_1.z.string(), channel: zod_1.z.enum(['EMAIL', 'SMS', 'IN_APP']), country: zod_1.z.string().length(2).nullable().optional(), language: zod_1.z.string().min(2).max(8).default('en'), subject: zod_1.z.string().max(200).optional(), body: zod_1.z.string().min(3).max(4000) });
const pdf = (res, f) => {
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${f.filename}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    res.send(f.buffer);
};
let ExtensionsController = class ExtensionsController {
    collateral;
    guarantors;
    kyb;
    facilities;
    rates;
    statements;
    templates;
    payments;
    loans;
    constructor(collateral, guarantors, kyb, facilities, rates, statements, templates, payments, loans) {
        this.collateral = collateral;
        this.guarantors = guarantors;
        this.kyb = kyb;
        this.facilities = facilities;
        this.rates = rates;
        this.statements = statements;
        this.templates = templates;
        this.payments = payments;
        this.loans = loans;
    }
    /** Refinancing quote: what settling this loan would cost today and what is left of a new loan after it. Start the refinance by creating an application with `refinancesLoanId`. */
    async refiQuote(id, n, a) {
        await this.loans.myLoan(a.customerId, id); // ownership check
        const q = await this.payments.settlementQuote(id);
        const newAmount = Number(n);
        if (!Number.isInteger(newAmount) || newAmount <= 0)
            throw new http_2.DomainError('INVALID_AMOUNT', 'Enter the new loan amount', 422);
        return { settlementMinor: q.totalMinor, newAmountMinor: newAmount, netProceedsMinor: newAmount - q.totalMinor, sufficient: newAmount >= q.totalMinor, asOf: q.asOf ?? null };
    }
    // ================================================================ customer: collateral
    myCollateral(a) { return this.collateral.mine(a.customerId); }
    declare(b, a) { return this.collateral.declare(a.customerId, a.user.country ?? 'XX', b); }
    // ================================================================ customer: guarantors
    gList(id, a) { return this.guarantors.list(a.customerId, id); }
    gInvite(id, b, a) { return this.guarantors.invite(a.customerId, id, b); }
    gRemove(id, a) { return this.guarantors.remove(a.customerId, id); }
    myGuarantees(a) { return this.guarantors.myGuarantees(a.customerId); }
    invite(token, a) { return this.guarantors.inviteSummary(a, token ?? ''); }
    accept(b, a, m) { return this.guarantors.accept(a, m, b.token); }
    decline(b, a, m) { return this.guarantors.decline(a, m, b.token); }
    // ================================================================ customer: facilities
    myFacilities(a) { return this.facilities.mine(a.customerId); }
    myDraws(id, a) { return this.facilities.myDrawdowns(a.customerId, id); }
    draw(id, b, a) { return this.facilities.requestDrawdown(a.customerId, id, b); }
    cancelDraw(id, a) { return this.facilities.cancelDrawdown(a.customerId, id); }
    // ================================================================ customer: documents (PDF)
    async stmt(id, from, to, a, res) { pdf(res, await this.statements.statementPdf(a.customerId, id, from || undefined, to || undefined)); }
    async receipt(id, a, res) { pdf(res, await this.statements.receiptPdf(a.customerId, id)); }
    async closure(id, a, res) { pdf(res, await this.statements.closureCertificatePdf(a.customerId, id)); }
    // ================================================================ staff: collateral
    cList(a, q) { return this.collateral.list(a, q); }
    cReg(b, a, m) { return this.collateral.register(a, m, b); }
    cVal(id, b, a, m) { return this.collateral.addValuation(a, m, id, b); }
    cStatus(id, b, a, m) { return this.collateral.setStatus(a, m, id, b.status, b.reason); }
    cLien(id, b, a, m) { return this.collateral.attachLien(a, m, id, b); }
    cRelease(id, b, a, m) { return this.collateral.releaseLien(a, m, id, b.reason); }
    // ================================================================ staff: guarantors
    sgList(id, a) { return this.guarantors.forApplication(a, id); }
    sgVerify(id, b, a, m) { return this.guarantors.verify(a, m, id, b.reason); }
    sgRelease(id, b, a, m) { return this.guarantors.release(a, m, id, b.reason); }
    // ================================================================ staff: business KYB / UBO
    bList(a, q) { return this.kyb.list(a, q); }
    bDetail(id, a) { return this.kyb.detail(a, id); }
    bStart(id, a, m) { return this.kyb.start(a, m, id); }
    bDecide(id, b, a, m) { return this.kyb.decide(a, m, id, b); }
    bMember(id, b, a, m) { return this.kyb.decideMember(a, m, id, b); }
    // ================================================================ staff: facilities
    fList(a, q) { return this.facilities.list(a, q); }
    fDetail(id, a) { return this.facilities.detail(a, id); }
    fCreate(b, a, m) { return this.facilities.create(a, m, b); }
    fStatus(id, b, a, m) { return this.facilities.setStatus(a, m, id, b.status, b.reason); }
    fDecide(id, b, a, m) { return this.facilities.decideDrawdown(a, m, id, b); }
    fFund(id, b, a, m) { return this.facilities.fundDrawdown(a, m, id, b.loanId); }
    // ================================================================ staff: reference rates & resets
    rList(a, name) { return this.rates.list(a, name); }
    rRecord(b, a, m) { return this.rates.record(a, m, b); }
    rPending(a) { return this.rates.pending(a); }
    rApply(id, a, m) { return this.rates.apply(a, m, id); }
    // ================================================================ staff: notification templates
    nEvents(a) { return this.templates.catalogue(a); }
    nList(a, q) { return this.templates.list(a, q); }
    nPreview(b, a) { return this.templates.preview(a, b); }
    nCreate(b, a, m) { return this.templates.create(a, m, b); }
    nSubmit(id, a, m) { return this.templates.submit(a, m, id); }
    nApprove(id, a, m) { return this.templates.approve(a, m, id); }
    nRetire(id, a, m) { return this.templates.retire(a, m, id); }
};
exports.ExtensionsController = ExtensionsController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id/refinance-quote'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('newAmountMinor')),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], ExtensionsController.prototype, "refiQuote", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/collateral'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "myCollateral", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/collateral'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Declare))),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "declare", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/applications/:id/guarantors'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "gList", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/applications/:id/guarantors'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Invite))),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "gInvite", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Delete)('me/guarantors/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "gRemove", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/guarantees'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "myGuarantees", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/guarantee-invite'),
    __param(0, (0, common_1.Query)('token')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "invite", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/guarantee-invite/accept'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Token))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "accept", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/guarantee-invite/decline'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Token))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "decline", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/facilities'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "myFacilities", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/facilities/:id/drawdowns'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "myDraws", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/facilities/:id/drawdowns'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Draw))),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "draw", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Delete)('me/drawdowns/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cancelDraw", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id/statement.pdf'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __param(3, (0, decorators_1.Auth)()),
    __param(4, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object, Object]),
    __metadata("design:returntype", Promise)
], ExtensionsController.prototype, "stmt", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/payments/:id/receipt.pdf'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], ExtensionsController.prototype, "receipt", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id/closure-certificate.pdf'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", Promise)
], ExtensionsController.prototype, "closure", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:read'),
    (0, common_1.Get)('admin/collateral'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:write'),
    (0, common_1.Post)('admin/collateral'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Register))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cReg", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:write'),
    (0, common_1.Post)('admin/collateral/:id/valuations'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Valuation))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cVal", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:write'),
    (0, common_1.Post)('admin/collateral/:id/status'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason.extend({ status: zod_1.z.enum(['ACTIVE', 'RELEASED', 'SEIZED']) })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cStatus", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:write'),
    (0, common_1.Post)('admin/collateral/:id/liens'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Lien))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cLien", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collateral:write'),
    (0, common_1.Post)('admin/collateral/liens/:id/release'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "cRelease", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('application:read'),
    (0, common_1.Get)('admin/applications/:id/guarantors'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "sgList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('verification:decide'),
    (0, common_1.Post)('admin/guarantors/:id/verify'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "sgVerify", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:modify_terms'),
    (0, common_1.Post)('admin/guarantors/:id/release'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "sgRelease", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('business:read'),
    (0, common_1.Get)('admin/businesses'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "bList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('business:read'),
    (0, common_1.Get)('admin/businesses/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "bDetail", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('business:verify'),
    (0, common_1.Post)('admin/businesses/:id/kyb/start'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "bStart", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('business:verify'),
    (0, common_1.Post)('admin/businesses/:id/kyb/decision'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason.extend({ decision: zod_1.z.enum(['VERIFIED', 'REJECTED', 'REQUIRES_MANUAL_REVIEW']) })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "bDecide", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('business:verify'),
    (0, common_1.Post)('admin/business-members/:id/decision'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason.extend({ decision: zod_1.z.enum(['VERIFIED', 'REJECTED']) })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "bMember", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:read'),
    (0, common_1.Get)('admin/facilities'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:read'),
    (0, common_1.Get)('admin/facilities/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fDetail", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:manage'),
    (0, common_1.Post)('admin/facilities'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(NewFacility))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fCreate", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:manage'),
    (0, common_1.Post)('admin/facilities/:id/status'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(Reason.extend({ status: zod_1.z.enum(['ACTIVE', 'FROZEN', 'CLOSED']) })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fStatus", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:manage'),
    (0, common_1.Post)('admin/facility-drawdowns/:id/decision'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(zod_1.z.object({ approve: zod_1.z.boolean(), note: zod_1.z.string().max(500).optional() })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fDecide", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('facility:manage'),
    (0, common_1.Post)('admin/facility-drawdowns/:id/fund'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)((0, http_1.z$)(zod_1.z.object({ loanId: zod_1.z.string().uuid() })))),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "fFund", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('rates:manage'),
    (0, common_1.Get)('admin/reference-rates'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)('name')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "rList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('rates:manage'),
    (0, common_1.Post)('admin/reference-rates'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Rate))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "rRecord", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:read'),
    (0, common_1.Get)('admin/rate-resets/pending'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "rPending", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:modify_terms'),
    (0, common_1.Post)('admin/rate-resets/:id/apply'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "rApply", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Get)('admin/notification-templates/events'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nEvents", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Get)('admin/notification-templates'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nList", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:read'),
    (0, common_1.Post)('admin/notification-templates/preview'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nPreview", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:write'),
    (0, common_1.Post)('admin/notification-templates'),
    __param(0, (0, common_1.Body)((0, http_1.z$)(Tpl))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [void 0, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nCreate", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:write'),
    (0, common_1.Post)('admin/notification-templates/:id/submit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nSubmit", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:approve'),
    (0, common_1.Post)('admin/notification-templates/:id/approve'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nApprove", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('template:approve'),
    (0, common_1.Post)('admin/notification-templates/:id/retire'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], ExtensionsController.prototype, "nRetire", null);
exports.ExtensionsController = ExtensionsController = __decorate([
    (0, common_1.Controller)(),
    __metadata("design:paramtypes", [collateral_service_1.CollateralService, guarantors_service_1.GuarantorsService, business_kyb_service_1.BusinessKybService, facilities_service_1.FacilitiesService,
        rates_service_1.RatesService, statements_service_1.StatementsService, notification_templates_service_1.NotificationTemplatesService,
        payments_service_1.PaymentsService, loans_service_1.LoansService])
], ExtensionsController);
//# sourceMappingURL=extensions.controller.js.map