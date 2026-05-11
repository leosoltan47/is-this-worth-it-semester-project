import { query } from "./_generated/server";
import { v } from "convex/values";

import { evaluateDemoPrice } from "./demoData";
import {
  assertOptionalListLimit,
  assertVerdictId,
} from "./publicValidation";
import { listRecentVerdicts, mapStoredVerdict } from "./verdictHelpers";
import { parseVerdictId } from "./verdictId";

export const get = query({
  args: {
    verdictId: v.string(),
  },
  handler: async (ctx, args) => {
    assertVerdictId(args.verdictId);

    const verdict = await ctx.db
      .query("verdicts")
      .withIndex("by_publicId", (q) => q.eq("publicId", args.verdictId))
      .unique();

    if (!verdict) {
      const parsedVerdictId = parseVerdictId(args.verdictId);

      if (!parsedVerdictId) {
        throw new Error("Invalid verdictId.");
      }

      return evaluateDemoPrice({
        productId: parsedVerdictId.productId,
        userCurrency: "TRY",
        userPrice: parsedVerdictId.userPriceTRY,
        matchConfidence: parsedVerdictId.matchConfidence,
      });
    }

    return mapStoredVerdict(verdict);
  },
});

export const listRecent = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertOptionalListLimit(args.limit);
    const limit = Math.max(1, Math.min(50, Math.floor(args.limit ?? 10)));
    return listRecentVerdicts(ctx, { limit });
  },
});
