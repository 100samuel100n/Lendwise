"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreditExtensionsModule = void 0;
const common_1 = require("@nestjs/common");
const collateral_service_1 = require("./collateral.service");
const guarantors_service_1 = require("./guarantors.service");
const business_kyb_service_1 = require("./business-kyb.service");
const facilities_service_1 = require("./facilities.service");
const rates_service_1 = require("./rates.service");
const statements_service_1 = require("./statements.service");
const notification_templates_service_1 = require("./notification-templates.service");
const extensions_controller_1 = require("./extensions.controller");
/** Collateral registry, guarantors, business KYB/UBO, facilities (drawdown availability), variable-rate resets, PDF statements, notification templates. */
let CreditExtensionsModule = class CreditExtensionsModule {
};
exports.CreditExtensionsModule = CreditExtensionsModule;
exports.CreditExtensionsModule = CreditExtensionsModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        providers: [collateral_service_1.CollateralService, guarantors_service_1.GuarantorsService, business_kyb_service_1.BusinessKybService, facilities_service_1.FacilitiesService, rates_service_1.RatesService, statements_service_1.StatementsService, notification_templates_service_1.NotificationTemplatesService],
        controllers: [extensions_controller_1.ExtensionsController],
        exports: [facilities_service_1.FacilitiesService, rates_service_1.RatesService, collateral_service_1.CollateralService],
    })
], CreditExtensionsModule);
//# sourceMappingURL=credit-extensions.module.js.map