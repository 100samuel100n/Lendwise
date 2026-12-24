"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RepaymentModule = void 0;
const common_1 = require("@nestjs/common");
const payments_service_1 = require("./payments.service");
const payments_controller_1 = require("./payments.controller");
const loans_service_1 = require("../loan-servicing/loans.service");
const servicing_jobs_1 = require("../loan-servicing/servicing.jobs");
let RepaymentModule = class RepaymentModule {
};
exports.RepaymentModule = RepaymentModule;
exports.RepaymentModule = RepaymentModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({ providers: [payments_service_1.PaymentsService, loans_service_1.LoansService, servicing_jobs_1.ServicingJobs], controllers: [payments_controller_1.PaymentsController], exports: [payments_service_1.PaymentsService, loans_service_1.LoansService, servicing_jobs_1.ServicingJobs] })
], RepaymentModule);
//# sourceMappingURL=payments.module.js.map