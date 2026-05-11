import { query } from "./convexCompat";
import { v } from "convex/values";

import { getCatalogOffers } from "./catalog";
import { assertProductId } from "./publicValidation";

export const cheapest = query({
  args: {
    productId: v.string(),
    region: v.union(v.literal("NCY")),
  },
  handler: async (ctx, args) => {
    assertProductId(args.productId);
    return getCatalogOffers(ctx, {
      productId: args.productId,
      region: args.region,
    });
  },
});
