"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntegrationsModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("../config/config");
const adapters_1 = require("./adapters");
/**
 * Adapter selection is by name from config. To add a real provider: implement the port, register it in `registry`,
 * and set e.g. CREDIT_BUREAU_ADAPTER=<name>. Unknown names fail at boot (never silently fall back to sandbox).
 */
function pick(kind, name, registry) {
    const a = registry[name];
    if (!a)
        throw new Error(`Unknown ${kind} adapter "${name}". Registered: ${Object.keys(registry).join(', ')}`);
    return a;
}
let IntegrationsModule = class IntegrationsModule {
};
exports.IntegrationsModule = IntegrationsModule;
exports.IntegrationsModule = IntegrationsModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        providers: [
            adapters_1.IntegrationGuard, adapters_1.SandboxCreditBureau, adapters_1.SandboxIdentitySource, adapters_1.SandboxBankVerification, adapters_1.SandboxPaymentRail,
            { provide: adapters_1.CREDIT_BUREAU, inject: [config_1.CONFIG, adapters_1.SandboxCreditBureau], useFactory: (c, s) => pick('credit bureau', c.CREDIT_BUREAU_ADAPTER, { sandbox: s }) },
            { provide: adapters_1.IDENTITY_SOURCE, inject: [config_1.CONFIG, adapters_1.SandboxIdentitySource], useFactory: (c, s) => pick('identity source', c.IDENTITY_SOURCE_ADAPTER, { sandbox: s }) },
            { provide: adapters_1.BANK_VERIFICATION, inject: [config_1.CONFIG, adapters_1.SandboxBankVerification], useFactory: (c, s) => pick('bank verification', c.BANK_VERIFICATION_ADAPTER, { sandbox: s }) },
            { provide: adapters_1.PAYMENT_RAIL, inject: [config_1.CONFIG, adapters_1.SandboxPaymentRail], useFactory: (c, s) => pick('payment rail', c.PAYMENT_RAIL_ADAPTER, { sandbox: s }) },
        ],
        exports: [adapters_1.CREDIT_BUREAU, adapters_1.IDENTITY_SOURCE, adapters_1.BANK_VERIFICATION, adapters_1.PAYMENT_RAIL, adapters_1.IntegrationGuard],
    })
], IntegrationsModule);
//# sourceMappingURL=integrations.module.js.map