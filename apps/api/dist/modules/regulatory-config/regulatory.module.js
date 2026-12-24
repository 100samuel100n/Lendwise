"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RegulatoryConfigModule = void 0;
const common_1 = require("@nestjs/common");
const compliance_service_1 = require("./compliance.service");
const regulatory_controller_1 = require("./regulatory.controller");
let RegulatoryConfigModule = class RegulatoryConfigModule {
};
exports.RegulatoryConfigModule = RegulatoryConfigModule;
exports.RegulatoryConfigModule = RegulatoryConfigModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({ providers: [compliance_service_1.ComplianceService], controllers: [regulatory_controller_1.RegulatoryController], exports: [compliance_service_1.ComplianceService] })
], RegulatoryConfigModule);
//# sourceMappingURL=regulatory.module.js.map