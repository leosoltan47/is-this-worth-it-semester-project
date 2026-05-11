import { query } from "./convexCompat";
import { v } from "convex/values";

import { evaluateCatalogPrice } from "./catalog";
import {
  assertOptionalMatchConfidence,
  assertOptionalPrice,
  assertProductId,
} from "./publicValidation";

export const evaluate = query({
  args: {
    productId: v.string(),
    userCurrency: v.union(v.literal("TRY"), v.literal("USD")),
    userPrice: v.optional(v.number()),
    matchConfidence: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    assertProductId(args.productId);
    assertOptionalPrice(args.userPrice);
    assertOptionalMatchConfidence(args.matchConfidence);

    return evaluateCatalogPrice(ctx, args);
  },
});
