import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateSchedule, computeApr, buildAprCashflows, buildQuote, roundMinor, toMinor, splitEvenly,
  assessAffordability, allocatePayment, DEFAULT_ORDER, postRepayment, reverseJournal, assertBalanced, postDisbursement, postInterestAccrual,
  deriveStatus, daysPastDue, evaluate, resolveApprovalPath, checkSegregation, normalizeName, nameSimilarity, screenSubject,
  parseMrz, mrzCheckDigit, scoreCard, identityConfidence, fraudRisk, psi, gini, ks, quoteSettlement, dailyAccrualPlan, inspectIdentityDocument,
  reamortizeFrom, addPeriods, yearFraction, postChargeOff, postSuspenseApplication,
} from '../src';

test('rounding and minor units', () => {
  assert.equal(roundMinor(2.5), 3);
  assert.equal(roundMinor(2.5, 'HALF_EVEN'), 2);
  assert.equal(roundMinor(1.005 * 100), 101);
  assert.equal(toMinor('19.99', 'USD'), 1999);
  assert.equal(toMinor(1000, 'JPY'), 1000);
  assert.deepEqual(splitEvenly(10, 3), [4, 3, 3]);
});

test('annuity schedule: 10,000 @12% over 12 monthly = 888.49', () => {
  const s = generateSchedule({ principalMinor: 1_000_000, currency: 'USD', annualRatePct: 12, termPeriods: 12, frequency: 'MONTHLY', startDate: '2026-01-15', method: 'ANNUITY' });
  assert.equal(s.installments.length, 12);
  assert.equal(s.installments[0].totalMinor, 88849);
  assert.equal(s.totalPrincipalMinor, 1_000_000);
  assert.equal(s.installments[11].closingPrincipalMinor, 0);
  assert.equal(s.installments[0].dueDate, '2026-02-15');
  assert.ok(Math.abs(s.totalInterestMinor - 66188) <= 12);
});

test('month-end anchor does not drift', () => {
  assert.equal(addPeriods('2026-01-31', 'MONTHLY', 1, 31), '2026-02-28');
  assert.equal(addPeriods('2026-01-31', 'MONTHLY', 2, 31), '2026-03-31');
});

test('APR: EU effective annual vs US Reg Z nominal for a 12% monthly loan', () => {
  const s = generateSchedule({ principalMinor: 1_000_000, currency: 'USD', annualRatePct: 12, termPeriods: 12, frequency: 'MONTHLY', startDate: '2026-01-15', method: 'ANNUITY' });
  const flows = buildAprCashflows(s, 1_000_000, '2026-01-15');
  const eu = computeApr(flows, 'EU_ANNEX_I').aprPct;
  const us = computeApr(flows, 'US_REG_Z', 'MONTHLY').aprPct;
  assert.ok(Math.abs(us - 12) < 0.02, `reg z ${us}`);
  assert.ok(Math.abs(eu - 12.68) < 0.1, `eu ${eu}`);
});

test('APR rises with upfront fee; quote exposes total cost of borrowing', () => {
  const base = { schedule: { principalMinor: 500_000, currency: 'GBP', annualRatePct: 9, termPeriods: 24, frequency: 'MONTHLY' as const, startDate: '2026-03-01', method: 'ANNUITY' as const }, aprConvention: 'EU_ANNEX_I' as const };
  const a = buildQuote(base);
  const b = buildQuote({ ...base, upfrontChargesMinor: 10_000 });
  assert.ok(b.aprPct > a.aprPct + 0.5);
  assert.equal(b.totalCostOfBorrowingMinor, b.totalInterestMinor + 10_000);
  assert.equal(b.isIllustrative, true);
});

test('equal principal, flat, bullet, interest-only+balloon, actual-days all clear principal exactly', () => {
  for (const method of ['EQUAL_PRINCIPAL', 'FLAT_RATE', 'ANNUITY_ACTUAL_DAYS'] as const) {
    const s = generateSchedule({ principalMinor: 1_234_567, currency: 'EUR', annualRatePct: 7.5, termPeriods: 36, frequency: 'MONTHLY', startDate: '2026-02-10', method });
    assert.equal(s.totalPrincipalMinor, 1_234_567, method);
    assert.equal(s.installments.at(-1)!.closingPrincipalMinor, 0, method);
  }
  const bullet = generateSchedule({ principalMinor: 100_000, currency: 'EUR', annualRatePct: 10, termPeriods: 12, frequency: 'MONTHLY', startDate: '2026-01-01', method: 'BULLET' });
  assert.equal(bullet.installments.length, 1);
  assert.equal(bullet.installments[0].interestMinor, 10_000);
  const io = generateSchedule({ principalMinor: 30_000_000, currency: 'GBP', annualRatePct: 5, termPeriods: 24, frequency: 'MONTHLY', startDate: '2026-01-01', method: 'ANNUITY', interestOnlyPeriods: 24 });
  assert.equal(io.installments[0].principalMinor, 0);
  assert.equal(io.installments.at(-1)!.principalMinor, 30_000_000);
  const bal = generateSchedule({ principalMinor: 10_000_000, currency: 'USD', annualRatePct: 6, termPeriods: 60, frequency: 'MONTHLY', startDate: '2026-01-01', method: 'ANNUITY', balloonMinor: 4_000_000 });
  assert.equal(bal.installments.at(-1)!.principalMinor >= 4_000_000, true);
  assert.equal(bal.totalPrincipalMinor, 10_000_000);
});

test('weekly/biweekly and zero-rate loans', () => {
  const z = generateSchedule({ principalMinor: 120_000, currency: 'USD', annualRatePct: 0, termPeriods: 12, frequency: 'BIWEEKLY', startDate: '2026-01-01', method: 'ANNUITY' });
  assert.equal(z.totalInterestMinor, 0);
  assert.equal(z.installments[0].dueDate, '2026-01-15');
  assert.equal(z.totalPrincipalMinor, 120_000);
});

test('re-amortise after variable rate reset', () => {
  const input = { principalMinor: 2_000_000, currency: 'USD', annualRatePct: 5, termPeriods: 24, frequency: 'MONTHLY' as const, startDate: '2026-01-01', method: 'ANNUITY' as const };
  const s = generateSchedule(input);
  const r = reamortizeFrom(input, s.installments, 6, { newAnnualRatePct: 8 });
  assert.equal(r.installments.length, 24);
  assert.equal(r.installments[5].closingPrincipalMinor, s.installments[5].closingPrincipalMinor);
  assert.ok(r.installments[6].totalMinor > s.installments[6].totalMinor);
  assert.equal(r.installments.at(-1)!.closingPrincipalMinor, 0);
});

test('affordability: income alone never decides; missing policy refers', () => {
  const base = {
    grossMonthlyIncomeMinor: 1_500_000, netMonthlyIncomeMinor: 1_100_000, essentialExpensesMonthlyMinor: 300_000, existingDebtPaymentsMonthlyMinor: 700_000, existingDebtTotalMinor: 12_000_000,
    loan: { principalMinor: 5_000_000, annualRatePct: 9, termPeriods: 36, frequency: 'MONTHLY' as const, method: 'ANNUITY' as const, currency: 'USD', startDate: '2026-01-01' },
  };
  const none = assessAffordability({ ...base, policy: {} });
  assert.equal(none.outcome, 'REFER');
  const strict = assessAffordability({ ...base, policy: { maxDtiPct: 43, minDisposableAfterLoanMinor: 0, stressScenarios: [{ name: '+3pp', rateShockPctPoints: 3 }] } });
  assert.equal(strict.outcome, 'FAIL');
  assert.equal(strict.dtiCurrentPct, 46.67);
  const ok = assessAffordability({ ...base, existingDebtPaymentsMonthlyMinor: 100_000, policy: { maxDtiPct: 43, minDisposableAfterLoanMinor: 0, stressScenarios: [{ name: 'rate', rateShockPctPoints: 3 }] } });
  assert.equal(ok.outcome, 'PASS');
});

test('payment allocation waterfall, prepayment and suspense', () => {
  const policy = { order: DEFAULT_ORDER, allowPrepayment: true, overpayment: 'UNAPPLIED' as const };
  const due = [
    { number: 2, dueDate: '2026-03-01', outstanding: { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 5000, PRINCIPAL: 20000 } },
    { number: 1, dueDate: '2026-02-01', outstanding: { PENALTY: 1500, FEE: 0, TAX: 0, INTEREST: 6000, PRINCIPAL: 19000 } },
  ];
  const r = allocatePayment(30_000, due, policy, 500_000);
  assert.deepEqual(r.lines.map((l) => [l.installmentNumber, l.bucket, l.amountMinor]), [[1, 'PENALTY', 1500], [1, 'INTEREST', 6000], [1, 'PRINCIPAL', 19000], [2, 'INTEREST', 3500]]);
  const over = allocatePayment(60_000, due, policy, 500_000);
  assert.equal(over.unappliedMinor, 60_000 - 1500 - 6000 - 19000 - 5000 - 20000);
  const prepay = allocatePayment(60_000, due, { ...policy, overpayment: 'APPLY_PRINCIPAL' }, 500_000);
  assert.equal(prepay.totals.PRINCIPAL_PREPAYMENT, 8500);
  assert.equal(prepay.unappliedMinor, 0);
  const j = postRepayment({ currency: 'USD', totals: prepay.totals as any, loanRef: 'L1', paymentRef: 'P1' });
  assertBalanced(j);
  assertBalanced(reverseJournal(j, 'bounced'));
});

test('ledger postings balance', () => {
  assertBalanced(postDisbursement({ currency: 'EUR', principalMinor: 100_000, feesDeductedFromProceedsMinor: 2_000, loanRef: 'L1' }));
  assertBalanced(postInterestAccrual({ currency: 'EUR', amountMinor: 333, loanRef: 'L1', asOf: '2026-01-02' }));
  assertBalanced(postChargeOff({ currency: 'EUR', principalMinor: 5, interestMinor: 4, feesMinor: 3, penaltyMinor: 2, loanRef: 'L1' }));
  assertBalanced(postSuspenseApplication({ currency: 'EUR', totals: { PENALTY: 0, FEE: 0, TAX: 0, INTEREST: 10, PRINCIPAL: 90, PRINCIPAL_PREPAYMENT: 0 }, loanRef: 'L1' }));
  assert.throws(() => assertBalanced({ kind: 'X', currency: 'USD', memo: '', lines: [{ account: 'CASH', debitMinor: 5, creditMinor: 0 }, { account: 'INTEREST_INCOME', debitMinor: 0, creditMinor: 4 }] }));
});

test('accrual plan ties to scheduled interest exactly', () => {
  const plan = dailyAccrualPlan(1001, '2026-01-01', '2026-02-01');
  assert.equal(plan.length, 31);
  assert.equal(plan.reduce((a, b) => a + b.amountMinor, 0), 1001);
});

test('delinquency status derivation', () => {
  const policy = { dueSoonDays: 5, pastDueFromDays: 1, delinquentFromDays: 30, defaultFromDays: 90, legalReviewFromDays: 120 };
  const arrears = [{ number: 1, dueDate: '2026-01-01', unpaidMinor: 100 }];
  assert.equal(daysPastDue(arrears, '2026-03-01'), 59);
  assert.equal(deriveStatus(0, 3, policy), 'DUE_SOON');
  assert.equal(deriveStatus(10, null, policy), 'PAST_DUE');
  assert.equal(deriveStatus(45, null, policy), 'DELINQUENT');
  assert.equal(deriveStatus(95, null, policy), 'DEFAULT');
  assert.equal(deriveStatus(95, null, policy, { escalationHold: true }), 'DELINQUENT');
  assert.equal(deriveStatus(10, null, policy, { forbearanceActive: true }), 'FORBEARANCE');
});

test('settlement quote', () => {
  const q = quoteSettlement({ asOf: '2026-02-11', outstandingPrincipalMinor: 1_000_000, annualRatePct: 10, interestPaidThrough: '2026-02-01', dayCount: 'ACT_365', unpaidDueInterestMinor: 0, unpaidFeesMinor: 0, unpaidPenaltiesMinor: 0, unpaidTaxMinor: 0, earlyRepaymentFee: { type: 'PCT_OF_PREPAID', pct: 1, capMinor: 5_000 } });
  assert.equal(q.accruedInterestMinor, 2740);
  assert.equal(q.earlyRepaymentFeeMinor, 5000);
});

test('rules evaluator + delegation + segregation', () => {
  assert.equal(evaluate({ all: [{ fact: 'applicant.age', op: 'gte', value: 18 }, { fact: 'country', op: 'in', value: ['US', 'CA'] }] }, { applicant: { age: 30 }, country: 'US' }), true);
  assert.equal(evaluate({ fact: 'x.__proto__', op: 'exists' }, { x: {} }), false);
  const rules = [
    { id: 'a', role: 'AUTOMATED' as const, productCategory: 'PERSONAL', currency: 'USD', maxAmountMinor: 500_000 },
    { id: 'u', role: 'UNDERWRITER' as const, productCategory: 'PERSONAL', currency: 'USD', maxAmountMinor: 5_000_000 },
    { id: 's', role: 'SENIOR_UNDERWRITER' as const, productCategory: 'PERSONAL', currency: 'USD', maxAmountMinor: 50_000_000 },
  ];
  const ctx = { amountMinor: 400_000, currency: 'USD', productCategory: 'PERSONAL', country: 'US', riskFlags: [] as string[], automatedDecisioningPermitted: true };
  assert.equal(resolveApprovalPath(ctx, rules)[0].role, 'AUTOMATED');
  assert.equal(resolveApprovalPath({ ...ctx, automatedDecisioningPermitted: false }, rules)[0].role, 'UNDERWRITER');
  assert.equal(resolveApprovalPath({ ...ctx, amountMinor: 20_000_000 }, rules)[0].role, 'SENIOR_UNDERWRITER');
  const esc = resolveApprovalPath({ ...ctx, riskFlags: ['PEP_MATCH'] }, rules);
  assert.deepEqual(esc.map((l) => l.role), ['UNDERWRITER', 'COMPLIANCE_OFFICER', 'RISK_MANAGER']);
  assert.equal(resolveApprovalPath({ ...ctx, amountMinor: 999_999_999 }, rules)[0].role, 'RISK_MANAGER');
  assert.equal(checkSegregation([{ actorId: 'u1', action: 'APPROVE' }], 'u1', 'DISBURSE_AUTHORIZE').allowed, false);
  assert.equal(checkSegregation([{ actorId: 'u1', action: 'APPROVE' }], 'u2', 'DISBURSE_AUTHORIZE').allowed, true);
});

test('name matching and screening: hits are alerts, not decisions', () => {
  assert.equal(normalizeName('  Müller-Lüdenscheid, Ørjan  '), 'muller ludenscheid orjan');
  assert.ok(nameSimilarity('Jon Smith', 'John Smith') > 0.9);
  assert.ok(nameSimilarity('Maria Elena Garcia Lopez', 'Garcia Lopez Maria') > 0.85);
  assert.ok(nameSimilarity('Alice Walker', 'Zhang Wei') < 0.6);
  const m = screenSubject({ name: 'Ivan Petrov', dateOfBirth: '1980-05-01' }, { names: ['Ivan Petrov', 'I. Petrovich'], dateOfBirth: '1980-05-01' });
  assert.equal(m.strength, 'STRONG');
  const m2 = screenSubject({ name: 'Ivan Petrov', dateOfBirth: '1990-01-01' }, { names: ['Ivan Petrov'], dateOfBirth: '1980-05-01' });
  assert.ok(m2.score < m.score);
});

test('MRZ: ICAO 9303 specimen passport validates', () => {
  assert.equal(mrzCheckDigit('520727'), 3);
  const r = parseMrz(['P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<', 'L898902C36UTO7408122F1204159ZE184226B<<<<<10'], 2026)!;
  assert.equal(r.valid, true);
  assert.equal(r.surname, 'ERIKSSON');
  assert.equal(r.dateOfBirth, '1974-08-12');
  assert.equal(r.expiryDate, '2012-04-15');
  const bad = parseMrz(['P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<', 'L898902C37UTO7408122F1204159ZE184226B<<<<<10'], 2026)!;
  assert.equal(bad.valid, false);
});

test('document inspection is never authoritative', () => {
  const r = inspectIdentityDocument(
    { documentType: 'PASSPORT', issuingCountry: 'GB', expiryDate: '2030-01-01', extractedFirstName: 'Anna', extractedLastName: 'Eriksson', extractedDateOfBirth: '1974-08-12' },
    { firstName: 'Anna', lastName: 'Eriksson', dateOfBirth: '1974-08-12', residenceCountry: 'GB' },
    { acceptedTypes: ['PASSPORT'], minValidityDaysRemaining: 30, minNameSimilarity: 0.9, minAgeYears: 18 }, '2026-11-11');
  assert.equal(r.result, 'PASS');
  assert.equal(r.authoritative, false);
  const bad = inspectIdentityDocument({ documentType: 'PASSPORT', issuingCountry: 'GB', expiryDate: '2020-01-01' }, { firstName: 'A', lastName: 'B', dateOfBirth: '2010-01-01', residenceCountry: 'GB' }, { acceptedTypes: ['PASSPORT'], minValidityDaysRemaining: 30, minNameSimilarity: 0.9, minAgeYears: 18 }, '2026-11-11');
  assert.equal(bad.result, 'FAIL');
});

test('scorecard returns explainable adverse reasons; identity & fraud engines are separate', () => {
  const card = {
    id: 'sc', version: '1', basePoints: 300, minScore: 300, maxScore: 850, adverseReasonCount: 2,
    bands: [{ minScore: 700, band: 'A' }, { minScore: 600, band: 'B' }, { minScore: 0, band: 'C' }],
    characteristics: [
      { key: 'dti', label: 'DTI', missing: { points: 0, reasonCode: 'DTI_NA', reasonText: 'DTI unavailable' }, bins: [{ max: 20, points: 150, reasonCode: 'DTI_LOW', reasonText: 'low' }, { min: 20, max: 40, points: 80, reasonCode: 'DTI_MID', reasonText: 'Debt obligations are high relative to income' }, { min: 40, points: 0, reasonCode: 'DTI_HIGH', reasonText: 'Debt obligations are too high relative to income' }] },
      { key: 'delinq', label: 'Delinquencies', missing: { points: 20, reasonCode: 'D_NA', reasonText: 'No history' }, bins: [{ equals: 0, points: 200, reasonCode: 'D_NONE', reasonText: 'none' }, { min: 1, points: 20, reasonCode: 'D_RECENT', reasonText: 'Recent delinquency on credit file' }] },
    ],
  };
  const r = scoreCard({ dti: 45, delinq: 2 }, card);
  assert.equal(r.score, 320);
  assert.equal(r.band, 'C');
  assert.equal(r.adverseReasons.length, 2);
  assert.equal(r.adverseReasons[0].code, 'D_RECENT');
  const id = identityConfidence({ documentInspection: 'PASS', authoritativeSource: 'MATCH', nameMatch: 0.99, dobMatch: true, liveness: 'PASS', address: 'VERIFIED', emailVerified: true, phoneVerified: true, knownDevice: true });
  assert.equal(id.level, 'HIGH');
  const idBad = identityConfidence({ documentInspection: 'FAIL', authoritativeSource: 'MATCH', nameMatch: 1, dobMatch: true });
  assert.ok(idBad.score <= 30 && idBad.blockers.length > 0);
  const fr = fraudRisk({ dupIdentifierApplicants: 1, documentHashReused: true });
  assert.equal(fr.band, 'HIGH');
  assert.equal(fraudRisk({}).band, 'LOW');
});

test('model monitoring metrics', () => {
  assert.ok(psi([0.25, 0.25, 0.25, 0.25], [0.25, 0.25, 0.25, 0.25]) < 1e-9);
  assert.ok(psi([0.25, 0.25, 0.25, 0.25], [0.6, 0.2, 0.1, 0.1]) > 0.25);
  const scores = [300, 400, 500, 600, 700, 800];
  const bad = [1, 1, 1, 0, 0, 0] as (0 | 1)[];
  assert.equal(gini(scores, bad), 1);
  assert.equal(ks(scores, bad), 1);
});

test('year fractions', () => {
  assert.equal(yearFraction('2026-01-01', '2027-01-01', 'ACT_365'), 1);
  assert.equal(yearFraction('2026-01-31', '2026-03-31', 'THIRTY_E_360'), 60 / 360);
});
