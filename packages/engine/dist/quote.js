"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildQuote = buildQuote;
const apr_1 = require("./apr");
const schedule_1 = require("./schedule");
function buildQuote(input) {
    const financed = input.financedChargesMinor ?? 0;
    const upfront = input.upfrontChargesMinor ?? 0;
    const sched = (0, schedule_1.generateSchedule)({ ...input.schedule, principalMinor: input.schedule.principalMinor + financed });
    const flows = (0, apr_1.buildAprCashflows)(sched, input.schedule.principalMinor, input.schedule.startDate, upfront);
    const { aprPct } = (0, apr_1.computeApr)(flows, input.aprConvention, input.schedule.frequency);
    const cost = sched.totalInterestMinor + sched.totalFeesMinor + upfront + financed;
    return {
        schedule: sched,
        principalMinor: input.schedule.principalMinor,
        upfrontChargesMinor: upfront,
        totalInterestMinor: sched.totalInterestMinor,
        recurringFeesMinor: sched.totalFeesMinor,
        totalCostOfBorrowingMinor: cost,
        totalRepayableMinor: input.schedule.principalMinor + cost,
        aprPct,
        aprDisplay: (0, apr_1.roundApr)(aprPct, input.aprConvention),
        isIllustrative: true,
    };
}
//# sourceMappingURL=quote.js.map