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
exports.AffordabilityService = void 0;
const common_1 = require("@nestjs/common");
const engine_1 = require("@lending/engine");
const prisma_service_1 = require("../../infrastructure/database/prisma.service");
const products_service_1 = require("../products/products.service");
const http_1 = require("../../common/http");
/** Independent affordability service. Income alone never decides: it weighs expenses, existing obligations, dependants, stress scenarios. */
let AffordabilityService = class AffordabilityService {
    prisma;
    products;
    constructor(prisma, products) {
        this.prisma = prisma;
        this.products = products;
    }
    async assess(applicationId, override) {
        const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true } });
        const cfg = await this.products.configByVersion(app.productVersionId);
        const [income, expenses, liabilities, assets] = await Promise.all([
            this.prisma.incomeRecord.findMany({ where: { applicationId } }), this.prisma.expenseRecord.findMany({ where: { applicationId } }),
            this.prisma.liabilityRecord.findMany({ where: { applicationId } }), this.prisma.assetRecord.findMany({ where: { applicationId } }),
        ]);
        const emp = await this.prisma.employmentRecord.findFirst({ where: { applicationId, isCurrent: true } });
        const net = income.reduce((a, r) => a + (0, http_1.num)(r.monthlyMinor), 0);
        const grossGuess = emp?.grossAnnualIncomeMinor ? Math.round((0, http_1.num)(emp.grossAnnualIncomeMinor) / 12) : Math.round(net * 1.25); // gross unknown ⇒ conservative gross-up, flagged below
        const essential = expenses.reduce((a, r) => a + (0, http_1.num)(r.monthlyMinor), 0);
        const debtPay = liabilities.reduce((a, r) => a + (0, http_1.num)(r.monthlyPaymentMinor), 0);
        const debtTotal = liabilities.reduce((a, r) => a + (0, http_1.num)(r.outstandingMinor), 0);
        const { ratePct } = await this.products.rateFor(app.productId, cfg);
        const loan = { principalMinor: override?.principalMinor ?? (0, http_1.num)(app.amountMinor), annualRatePct: override?.annualRatePct ?? ratePct, termPeriods: override?.termPeriods ?? app.termPeriods, frequency: app.frequency, method: (cfg.interestMethod === 'ANNUITY_ACTUAL_DAYS' ? 'ANNUITY' : cfg.interestMethod), currency: app.currency, startDate: (0, http_1.today)() };
        const collateral = cfg.secured ? await this.prisma.collateralLien.findMany({ where: { applicationId }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } } } }) : [];
        const collateralValue = collateral.reduce((a, l) => a + (0, http_1.num)(l.asset.valuations[0]?.valueMinor), 0);
        const policy = (cfg.affordabilityPolicy ?? {});
        const input = { grossMonthlyIncomeMinor: grossGuess, netMonthlyIncomeMinor: net, essentialExpensesMonthlyMinor: essential, existingDebtPaymentsMonthlyMinor: debtPay, existingDebtTotalMinor: debtTotal, loan, collateralValueMinor: cfg.secured ? collateralValue : undefined, policy };
        const result = (0, engine_1.assessAffordability)(input);
        const row = await this.prisma.affordabilityAssessment.create({ data: { applicationId, policyVersion: `product-v${app.productVersionId.slice(0, 8)}`, input: { ...input, grossEstimated: !emp?.grossAnnualIncomeMinor, assetsTotalMinor: assets.reduce((a, r) => a + (0, http_1.num)(r.valueMinor), 0) }, result: result, outcome: result.outcome } });
        return { row, result };
    }
    latest(applicationId) { return this.prisma.affordabilityAssessment.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' } }); }
};
exports.AffordabilityService = AffordabilityService;
exports.AffordabilityService = AffordabilityService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, products_service_1.ProductsService])
], AffordabilityService);
//# sourceMappingURL=affordability.service.js.map