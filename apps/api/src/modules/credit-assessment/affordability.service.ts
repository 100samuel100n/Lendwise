import { Injectable } from '@nestjs/common';
import { assessAffordability, AffordabilityPolicy } from '@lending/engine';
import { ProductConfig } from '@lending/shared';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { ProductsService } from '../products/products.service';
import { num, today } from '../../common/http';

/** Independent affordability service. Income alone never decides: it weighs expenses, existing obligations, dependants, stress scenarios. */
@Injectable()
export class AffordabilityService {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  async assess(applicationId: string, override?: { principalMinor?: number; annualRatePct?: number; termPeriods?: number }) {
    const app = await this.prisma.application.findUniqueOrThrow({ where: { id: applicationId }, include: { product: true } });
    const cfg = await this.products.configByVersion(app.productVersionId);
    const [income, expenses, liabilities, assets] = await Promise.all([
      this.prisma.incomeRecord.findMany({ where: { applicationId } }), this.prisma.expenseRecord.findMany({ where: { applicationId } }),
      this.prisma.liabilityRecord.findMany({ where: { applicationId } }), this.prisma.assetRecord.findMany({ where: { applicationId } }),
    ]);
    const emp = await this.prisma.employmentRecord.findFirst({ where: { applicationId, isCurrent: true } });
    const net = income.reduce((a, r) => a + num(r.monthlyMinor), 0);
    const grossGuess = emp?.grossAnnualIncomeMinor ? Math.round(num(emp.grossAnnualIncomeMinor) / 12) : Math.round(net * 1.25); // gross unknown ⇒ conservative gross-up, flagged below
    const essential = expenses.reduce((a, r) => a + num(r.monthlyMinor), 0);
    const debtPay = liabilities.reduce((a, r) => a + num(r.monthlyPaymentMinor), 0);
    const debtTotal = liabilities.reduce((a, r) => a + num(r.outstandingMinor), 0);
    const { ratePct } = await this.products.rateFor(app.productId, cfg);
    const loan = { principalMinor: override?.principalMinor ?? num(app.amountMinor), annualRatePct: override?.annualRatePct ?? ratePct, termPeriods: override?.termPeriods ?? app.termPeriods, frequency: app.frequency as any, method: (cfg.interestMethod === 'ANNUITY_ACTUAL_DAYS' ? 'ANNUITY' : cfg.interestMethod) as any, currency: app.currency, startDate: today() };
    const collateral = cfg.secured ? await this.prisma.collateralLien.findMany({ where: { applicationId }, include: { asset: { include: { valuations: { orderBy: { valuationDate: 'desc' }, take: 1 } } } } }) : [];
    const collateralValue = collateral.reduce((a, l) => a + num(l.asset.valuations[0]?.valueMinor), 0);
    const policy: AffordabilityPolicy = (cfg.affordabilityPolicy ?? {}) as AffordabilityPolicy;
    const input = { grossMonthlyIncomeMinor: grossGuess, netMonthlyIncomeMinor: net, essentialExpensesMonthlyMinor: essential, existingDebtPaymentsMonthlyMinor: debtPay, existingDebtTotalMinor: debtTotal, loan, collateralValueMinor: cfg.secured ? collateralValue : undefined, policy };
    const result = assessAffordability(input);
    const row = await this.prisma.affordabilityAssessment.create({ data: { applicationId, policyVersion: `product-v${app.productVersionId.slice(0, 8)}`, input: { ...input, grossEstimated: !emp?.grossAnnualIncomeMinor, assetsTotalMinor: assets.reduce((a, r) => a + num(r.valueMinor), 0) } as any, result: result as any, outcome: result.outcome } });
    return { row, result };
  }
  latest(applicationId: string) { return this.prisma.affordabilityAssessment.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' } }); }
}
