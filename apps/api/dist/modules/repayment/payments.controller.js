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
exports.PaymentsController = void 0;
const common_1 = require("@nestjs/common");
const shared_1 = require("@lending/shared");
const node_crypto_1 = require("node:crypto");
const decorators_1 = require("../../common/decorators");
const http_1 = require("../../common/http");
const payments_service_1 = require("./payments.service");
const origination_service_1 = require("../loan-origination/origination.service");
const loans_service_1 = require("../loan-servicing/loans.service");
const envelope_1 = require("../../infrastructure/encryption/envelope");
const config_1 = require("../../config/config");
const common_2 = require("@nestjs/common");
let PaymentsController = class PaymentsController {
    svc;
    orig;
    loans;
    cfg;
    constructor(svc, orig, loans, cfg) {
        this.svc = svc;
        this.orig = orig;
        this.loans = loans;
        this.cfg = cfg;
    }
    // ---------------- customer ----------------
    pay(b, a, m) { return this.svc.initiate({ userId: a.user.id, customerId: a.customerId, type: 'CUSTOMER' }, m, b); }
    async quote(id, a) { await this.loans.myLoan(a.customerId, id); return this.svc.settlementQuote(id); }
    myLoans(a) { return this.loans.myLoans(a.customerId); }
    myLoan(id, a) { return this.loans.myLoan(a.customerId, id); }
    statement(id, from, to, a) { return this.loans.statement(a.customerId, id, from, to); }
    autopay(id, b, a) { return this.loans.setAutopay(a.customerId, id, !!b.enabled, b.bankAccountId).then(() => ({ ok: true })); }
    // ---------------- staff ----------------
    list(a, q) { const p = (0, http_1.pageParams)(q); return this.loans.staffList(a, { status: q.status, country: q.country, q: q.q, take: p.take, skip: p.skip }); }
    detail(id, a, m) { return this.loans.staffDetail(a, m, id); }
    restructure(id, b, a, m) { return this.loans.restructure(a, m, id, b); }
    waive(id, b, a, m) { return this.loans.waive(a, m, id, b); }
    chargeOff(id, b, a, m) { return this.loans.chargeOff(a, m, id, b.reason).then(() => ({ ok: true })); }
    recovery(id, b, a, m) { return this.loans.recordRecovery(a, m, id, b.amountMinor, b.source).then(() => ({ ok: true })); }
    payments(q) { const p = (0, http_1.pageParams)(q); return this.svc.list({ loanId: q.loanId, customerId: q.customerId, status: q.status, take: p.take, skip: p.skip }); }
    manual(b, a, m) {
        return this.svc.initiate({ userId: a.user.id, type: 'STAFF' }, m, { loanId: b.loanId, amountMinor: b.amountMinor, intent: 'REGULAR', idempotencyKey: `manual:${b.reference}`, method: 'MANUAL_REFERENCE' }).then((p) => this.svc.confirm(p.id, a.user.id, b.receivedOn));
    }
    reverse(id, b, a, m) { return this.svc.reverse(a, m, id, b.reason).then(() => ({ ok: true })); }
    refund(id, b, a, m) { return this.svc.refund(a, m, id, b.amountMinor, b.reason).then(() => ({ ok: true })); }
    // ---------------- payment-provider webhook (HMAC-SHA256 over the raw body; replay-safe because processing is idempotent) ----------------
    async webhook(req, sig, b) {
        if (!this.cfg.WEBHOOK_SECRET)
            throw new http_1.DomainError('WEBHOOKS_DISABLED', 'Webhooks are not configured', 404, {});
        const expect = (0, node_crypto_1.createHmac)('sha256', this.cfg.WEBHOOK_SECRET).update(req.rawBody ?? Buffer.from(JSON.stringify(b))).digest('hex');
        if (!sig || !(0, envelope_1.safeEqual)(sig, expect))
            throw new http_1.DomainError('BAD_SIGNATURE', 'Invalid signature', 401);
        if (b.event === 'payment.succeeded' && b.paymentId)
            await this.svc.confirm(b.paymentId, null);
        else if (b.event === 'payment.failed' && b.paymentId)
            await this.svc.markFailed(b.paymentId, b.code ?? 'FAILED');
        else if (b.event === 'disbursement.settled' && b.disbursementId)
            await this.orig.settle(null, b.disbursementId);
        return { received: true };
    }
};
exports.PaymentsController = PaymentsController;
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/payments'),
    (0, decorators_1.StepUp)(1800),
    __param(0, (0, common_1.Body)((0, http_1.z$)(shared_1.PaymentIntentSchema))),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "pay", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id/settlement-quote'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "quote", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans'),
    __param(0, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "myLoans", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "myLoan", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Get)('me/loans/:id/statement'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __param(3, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "statement", null);
__decorate([
    (0, decorators_1.Audience)('CUSTOMER'),
    (0, common_1.Post)('me/loans/:id/autopay'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "autopay", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:read'),
    (0, common_1.Get)('admin/loans'),
    __param(0, (0, decorators_1.Auth)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "list", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:read'),
    (0, common_1.Get)('admin/loans/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "detail", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:restructure'),
    (0, common_1.Post)('admin/loans/:id/restructure'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "restructure", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('loan:adjust_balance'),
    (0, common_1.Post)('admin/loans/:id/waive'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "waive", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('collections:legal_refer'),
    (0, common_1.Post)('admin/loans/:id/charge-off'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "chargeOff", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('payment:post'),
    (0, common_1.Post)('admin/loans/:id/recoveries'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "recovery", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('payment:read'),
    (0, common_1.Get)('admin/payments'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "payments", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('payment:post'),
    (0, common_1.Post)('admin/payments'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, decorators_1.Auth)()),
    __param(2, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "manual", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('payment:reverse'),
    (0, common_1.Post)('admin/payments/:id/reverse'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "reverse", null);
__decorate([
    (0, decorators_1.Audience)('STAFF'),
    (0, decorators_1.Permissions)('payment:refund'),
    (0, common_1.Post)('admin/loans/:id/refund'),
    (0, decorators_1.StepUp)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, decorators_1.Auth)()),
    __param(3, (0, decorators_1.Meta)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object, Object]),
    __metadata("design:returntype", void 0)
], PaymentsController.prototype, "refund", null);
__decorate([
    (0, decorators_1.Public)(),
    (0, common_1.HttpCode)(200),
    (0, common_1.Post)('webhooks/payments'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Headers)('x-signature')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, Object]),
    __metadata("design:returntype", Promise)
], PaymentsController.prototype, "webhook", null);
exports.PaymentsController = PaymentsController = __decorate([
    (0, common_1.Controller)(),
    __param(3, (0, common_2.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [payments_service_1.PaymentsService, origination_service_1.OriginationService, loans_service_1.LoansService, Object])
], PaymentsController);
//# sourceMappingURL=payments.controller.js.map