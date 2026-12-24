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
exports.PAYMENT_RAIL = exports.BANK_VERIFICATION = exports.IDENTITY_SOURCE = exports.CREDIT_BUREAU = exports.SandboxPaymentRail = exports.SandboxBankVerification = exports.SandboxIdentitySource = exports.SandboxCreditBureau = exports.IntegrationGuard = exports.RAILS_BY_COUNTRY = void 0;
const node_crypto_1 = require("node:crypto");
const common_1 = require("@nestjs/common");
const config_1 = require("../config/config");
/** Rails typically used per market (names only — operator contracts & formats are configured per integration). */
exports.RAILS_BY_COUNTRY = {
    US: ['ACH', 'RTP', 'FEDNOW', 'WIRE'], CA: ['EFT', 'INTERAC', 'LYNX'], GB: ['FASTER_PAYMENTS', 'BACS', 'CHAPS'],
    DE: ['SEPA_CT', 'SEPA_INSTANT'], FR: ['SEPA_CT', 'SEPA_INSTANT'], NL: ['SEPA_CT', 'SEPA_INSTANT'], BE: ['SEPA_CT', 'SEPA_INSTANT'], SE: ['SEPA_CT', 'BANKGIROT', 'SWISH'],
    DK: ['SEPA_CT', 'DANISH_CLEARING'], FI: ['SEPA_CT', 'SEPA_INSTANT'], ES: ['SEPA_CT', 'SEPA_INSTANT', 'BIZUM'], IT: ['SEPA_CT', 'SEPA_INSTANT'], PT: ['SEPA_CT', 'SEPA_INSTANT'],
    AU: ['BECS', 'NPP'], NZ: ['BECS_NZ'], CH: ['SIC', 'SEPA_CT'], NO: ['NICS', 'SEPA_CT'], IE: ['SEPA_CT', 'SEPA_INSTANT'], AT: ['SEPA_CT', 'SEPA_INSTANT'], LU: ['SEPA_CT', 'SEPA_INSTANT'], SG: ['FAST', 'GIRO'], JP: ['ZENGIN'],
};
const h = (s) => parseInt((0, node_crypto_1.createHash)('sha256').update(s).digest('hex').slice(0, 8), 16);
let IntegrationGuard = class IntegrationGuard {
    cfg;
    constructor(cfg) {
        this.cfg = cfg;
    }
    /** Sandbox adapters are only permitted outside production, or in production when ALLOW_SANDBOX_ADAPTERS is explicitly true. */
    assertSandboxAllowed(port) {
        if (this.cfg.APP_ENV === 'production' && !this.cfg.ALLOW_SANDBOX_ADAPTERS)
            throw new Error(`Sandbox ${port} adapter refused in production. Configure a real adapter.`);
    }
};
exports.IntegrationGuard = IntegrationGuard;
exports.IntegrationGuard = IntegrationGuard = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, common_1.Inject)(config_1.CONFIG)),
    __metadata("design:paramtypes", [Object])
], IntegrationGuard);
let SandboxCreditBureau = class SandboxCreditBureau {
    guard;
    name = 'sandbox';
    constructor(guard) {
        this.guard = guard;
    }
    async pull(req) {
        this.guard.assertSandboxAllowed('credit-bureau');
        const seed = h(`${req.subject.firstName}|${req.subject.lastName}|${req.subject.dateOfBirth}`);
        const delinq = seed % 7 === 0 ? 2 : seed % 5 === 0 ? 1 : 0;
        return { simulated: true, bureau: 'SANDBOX', reportRef: `SIM-${seed.toString(16).toUpperCase()}`, score: 540 + (seed % 300), scoreScale: [300, 850], activeAccounts: 1 + (seed % 6), totalBalanceMinor: (seed % 40) * 100_000, currency: 'USD', delinquencies24m: delinq, maxDelinquencyDays: delinq * 30, utilisationPct: seed % 90, creditHistoryMonths: 6 + (seed % 180), inquiries6m: seed % 5, defaults: seed % 23 === 0 ? 1 : 0, bankruptcies: 0 };
    }
};
exports.SandboxCreditBureau = SandboxCreditBureau;
exports.SandboxCreditBureau = SandboxCreditBureau = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [IntegrationGuard])
], SandboxCreditBureau);
let SandboxIdentitySource = class SandboxIdentitySource {
    guard;
    name = 'sandbox';
    constructor(guard) {
        this.guard = guard;
    }
    async verify(req) {
        this.guard.assertSandboxAllowed('identity-source');
        const nomatch = /nomatch/i.test(req.lastName);
        const unavailable = /unavail/i.test(req.lastName);
        return { result: (unavailable ? 'UNAVAILABLE' : nomatch ? 'NO_MATCH' : 'MATCH'), reference: `SIM-ID-${h(req.lastName + req.dateOfBirth).toString(16)}`, source: 'SANDBOX (simulated)', simulated: true };
    }
};
exports.SandboxIdentitySource = SandboxIdentitySource;
exports.SandboxIdentitySource = SandboxIdentitySource = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [IntegrationGuard])
], SandboxIdentitySource);
let SandboxBankVerification = class SandboxBankVerification {
    guard;
    name = 'sandbox';
    constructor(guard) {
        this.guard = guard;
    }
    async verify(req) {
        this.guard.assertSandboxAllowed('bank-verification');
        const bad = /000000$/.test(req.accountIdentifier);
        return { verified: !bad, nameMatchScore: bad ? 0.3 : 1, method: 'SANDBOX', reference: `SIM-BV-${h(req.accountIdentifier).toString(16)}`, simulated: true };
    }
};
exports.SandboxBankVerification = SandboxBankVerification;
exports.SandboxBankVerification = SandboxBankVerification = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [IntegrationGuard])
], SandboxBankVerification);
let SandboxPaymentRail = class SandboxPaymentRail {
    guard;
    name = 'sandbox';
    constructor(guard) {
        this.guard = guard;
    }
    async submitCredit(req) {
        this.guard.assertSandboxAllowed('payment-rail');
        return { railReference: `SIM-${req.rail}-${h(req.idempotencyKey).toString(16)}`, status: 'SUBMITTED', simulated: true };
    }
    async collectDebit(req) {
        this.guard.assertSandboxAllowed('payment-rail');
        return { railReference: `SIM-DD-${h(req.idempotencyKey).toString(16)}`, status: 'SUBMITTED', simulated: true };
    }
};
exports.SandboxPaymentRail = SandboxPaymentRail;
exports.SandboxPaymentRail = SandboxPaymentRail = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [IntegrationGuard])
], SandboxPaymentRail);
exports.CREDIT_BUREAU = Symbol('CREDIT_BUREAU');
exports.IDENTITY_SOURCE = Symbol('IDENTITY_SOURCE');
exports.BANK_VERIFICATION = Symbol('BANK_VERIFICATION');
exports.PAYMENT_RAIL = Symbol('PAYMENT_RAIL');
//# sourceMappingURL=adapters.js.map