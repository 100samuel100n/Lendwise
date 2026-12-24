"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateSchedule = generateSchedule;
exports.reamortizeFrom = reamortizeFrom;
const dates_1 = require("./dates");
const money_1 = require("./money");
function validate(i) {
    if (!Number.isInteger(i.principalMinor) || i.principalMinor <= 0)
        throw new Error('principalMinor must be a positive integer');
    if (!Number.isInteger(i.termPeriods) || i.termPeriods < 1)
        throw new Error('termPeriods must be a positive integer');
    if (!(i.annualRatePct >= 0 && i.annualRatePct <= 1000))
        throw new Error('annualRatePct out of range');
    const balloon = i.balloonMinor ?? 0;
    if (balloon < 0 || balloon >= i.principalMinor)
        throw new Error('balloonMinor must be >=0 and < principal');
    const io = i.interestOnlyPeriods ?? 0;
    if (io < 0 || io > i.termPeriods)
        throw new Error('interestOnlyPeriods out of range');
    (0, dates_1.parseISO)(i.startDate);
}
function generateSchedule(input) {
    validate(input);
    const mode = input.rounding ?? 'HALF_UP';
    const dc = input.dayCount ?? 'ACT_365';
    const ppy = dates_1.PERIODS_PER_YEAR[input.frequency];
    const n = input.termPeriods;
    const P = input.principalMinor;
    const annual = input.annualRatePct / 100;
    const r = annual / ppy;
    const fee = input.recurringFeeMinor ?? 0;
    const balloon = input.balloonMinor ?? 0;
    const offset = input.numberOffset ?? 0;
    if (input.method === 'BULLET') {
        const due = input.firstDueDate && n === 1 ? input.firstDueDate : (0, dates_1.addPeriods)(input.startDate, input.frequency, n, input.anchorDay);
        const interest = (0, money_1.roundMinor)(P * annual * (0, dates_1.yearFraction)(input.startDate, due, dc), mode);
        const total = P + interest + fee;
        return finalise([
            {
                number: offset + 1,
                dueDate: due,
                openingPrincipalMinor: P,
                principalMinor: P,
                interestMinor: interest,
                feeMinor: fee,
                totalMinor: total,
                closingPrincipalMinor: 0,
                days: (0, dates_1.daysBetween)(input.startDate, due),
            },
        ]);
    }
    const regularFirst = (0, dates_1.addPeriods)(input.startDate, input.frequency, 1, input.anchorDay);
    const firstDue = input.firstDueDate ?? regularFirst;
    const anchor = input.anchorDay ?? (0, dates_1.parseISO)(firstDue).getUTCDate();
    const dueDates = Array.from({ length: n }, (_, k) => (k === 0 ? firstDue : (0, dates_1.addPeriods)(firstDue, input.frequency, k, anchor)));
    // Odd first period interest adjustment for periodic-rate methods (positive = longer first period)
    const oddInterest = input.method === 'ANNUITY' || input.method === 'EQUAL_PRINCIPAL'
        ? (0, money_1.roundMinor)(P * annual * ((0, dates_1.daysBetween)(regularFirst, firstDue) / 365), mode)
        : 0;
    const rows = [];
    let bal = P;
    const push = (k, principal, interest) => {
        const prev = k === 0 ? input.startDate : dueDates[k - 1];
        rows.push({
            number: offset + k + 1,
            dueDate: dueDates[k],
            openingPrincipalMinor: bal,
            principalMinor: principal,
            interestMinor: interest,
            feeMinor: fee,
            totalMinor: principal + interest + fee,
            closingPrincipalMinor: bal - principal,
            days: (0, dates_1.daysBetween)(prev, dueDates[k]),
        });
        bal -= principal;
    };
    switch (input.method) {
        case 'ANNUITY': {
            const io = input.interestOnlyPeriods ?? 0;
            const m = n - io;
            let pmt = 0;
            if (m > 0) {
                if (r === 0)
                    pmt = (0, money_1.roundMinor)((P - balloon) / m, mode);
                else {
                    const v = Math.pow(1 + r, -m);
                    pmt = (0, money_1.roundMinor)(((P - balloon * v) * r) / (1 - v), mode);
                }
            }
            for (let k = 0; k < n; k++) {
                const regularInterest = (0, money_1.roundMinor)(bal * r, mode);
                const interest = regularInterest + (k === 0 ? oddInterest : 0);
                if (k === n - 1)
                    push(k, bal, interest);
                else if (k < io)
                    push(k, 0, interest);
                else
                    push(k, Math.min(Math.max(pmt - regularInterest, 0), bal), interest);
            }
            break;
        }
        case 'ANNUITY_ACTUAL_DAYS': {
            if ((input.interestOnlyPeriods ?? 0) > 0)
                throw new Error('ANNUITY_ACTUAL_DAYS does not support interestOnlyPeriods');
            const yfs = dueDates.map((d, k) => (0, dates_1.yearFraction)(k === 0 ? input.startDate : dueDates[k - 1], d, dc));
            const finalBalance = (pmt) => {
                let b = P;
                for (let k = 0; k < n; k++)
                    b = b + b * annual * yfs[k] - pmt;
                return b - balloon;
            };
            let lo = 0;
            let hi = P * (1 + annual * Math.max(1, (0, money_1.sum)(yfs))) + 1;
            for (let it = 0; it < 200; it++) {
                const mid = (lo + hi) / 2;
                if (finalBalance(mid) > 0)
                    lo = mid;
                else
                    hi = mid;
            }
            const pmt = (0, money_1.roundMinor)((lo + hi) / 2, mode);
            for (let k = 0; k < n; k++) {
                const interest = (0, money_1.roundMinor)(bal * annual * yfs[k], mode);
                push(k, k === n - 1 ? bal : Math.min(Math.max(pmt - interest, 0), bal), interest);
            }
            break;
        }
        case 'EQUAL_PRINCIPAL': {
            const parts = (0, money_1.splitEvenly)(P - balloon, n);
            for (let k = 0; k < n; k++) {
                const interest = (0, money_1.roundMinor)(bal * r, mode) + (k === 0 ? oddInterest : 0);
                push(k, k === n - 1 ? bal : parts[k], interest);
            }
            break;
        }
        case 'FLAT_RATE': {
            const totalInterest = (0, money_1.roundMinor)(P * annual * (n / ppy), mode);
            const ip = (0, money_1.splitEvenly)(totalInterest, n);
            const pp = (0, money_1.splitEvenly)(P, n);
            for (let k = 0; k < n; k++)
                push(k, pp[k], ip[k]);
            break;
        }
        default:
            throw new Error(`Unsupported interest method ${String(input.method)}`);
    }
    return finalise(rows);
}
function finalise(rows) {
    const totalPrincipalMinor = (0, money_1.sum)(rows.map((x) => x.principalMinor));
    const totalInterestMinor = (0, money_1.sum)(rows.map((x) => x.interestMinor));
    const totalFeesMinor = (0, money_1.sum)(rows.map((x) => x.feeMinor));
    return {
        installments: rows,
        regularInstallmentMinor: rows[Math.min(1, rows.length - 1)].totalMinor,
        totalPrincipalMinor,
        totalInterestMinor,
        totalFeesMinor,
        totalPayableMinor: totalPrincipalMinor + totalInterestMinor + totalFeesMinor,
        maturityDate: rows[rows.length - 1].dueDate,
    };
}
/** Re-amortise the remainder of a schedule after a variable-rate reset or a restructure. */
function reamortizeFrom(base, existing, afterInstallmentNumber, change) {
    const paid = existing.filter((x) => x.number <= afterInstallmentNumber);
    const last = paid[paid.length - 1];
    const opening = (last ? last.closingPrincipalMinor : base.principalMinor) - (change.extraPrincipalMinor ?? 0);
    if (opening <= 0)
        throw new Error('Nothing left to amortise');
    const remaining = change.newRemainingPeriods ?? existing.filter((x) => x.number > afterInstallmentNumber).length;
    const freq = change.newFrequency ?? base.frequency;
    const startDate = last ? last.dueDate : base.startDate;
    const tail = generateSchedule({
        ...base,
        principalMinor: opening,
        annualRatePct: change.newAnnualRatePct ?? base.annualRatePct,
        termPeriods: remaining,
        frequency: freq,
        startDate,
        firstDueDate: undefined,
        numberOffset: afterInstallmentNumber,
        interestOnlyPeriods: 0,
        balloonMinor: Math.min(base.balloonMinor ?? 0, Math.max(opening - 1, 0)),
        anchorDay: base.anchorDay ?? (last ? (0, dates_1.parseISO)(last.dueDate).getUTCDate() : undefined),
    });
    const all = [...paid, ...tail.installments];
    return finalise(all);
}
//# sourceMappingURL=schedule.js.map