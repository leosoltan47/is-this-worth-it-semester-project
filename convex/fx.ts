import { query } from "./convexCompat";

import { getDemoFxSnapshot } from "./demoData";
import { buildFxSnapshot } from "./market";

export const current = query({
  args: {},
  handler: async (ctx) => {
    const rates = (await ctx.db.query("fxRates").collect()).filter(
      (rate) =>
        rate.baseCurrency === "USD" && rate.quoteCurrency === "TRY",
    );
    const latestRate = rates.sort(
      (left, right) => right.syncedAt - left.syncedAt,
    )[0];

    if (!latestRate) {
      return getDemoFxSnapshot();
    }

    return buildFxSnapshot(
      latestRate.rate,
      latestRate.syncedAt,
      latestRate.source,
    );
  },
});
