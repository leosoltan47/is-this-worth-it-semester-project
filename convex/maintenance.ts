import { internalMutation } from "./_generated/server";

import { getDemoFxSnapshot } from "./demoData";
import { getOfferFreshnessStatus, ONE_DAY_MS } from "./market";

function getMedian(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);

  if (sorted.length === 0) {
    return 0;
  }

  if (sorted.length % 2 === 0) {
    return (sorted[middle - 1] + sorted[middle]) / 2;
  }

  return sorted[middle];
}

export const refreshProductStats = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const products = await ctx.db.query("products").collect();
    let updated = 0;

    for (const product of products) {
      const offers = await ctx.db
        .query("offers")
        .withIndex("by_productSlug", (q) => q.eq("productSlug", product.slug))
        .collect();
      const validPrices = offers
        .filter((offer) => offer.inStock !== false)
        .filter((offer) => getOfferFreshnessStatus(offer.fetchedAt, now) !== "expired")
        .map((offer) => offer.priceTRY)
        .sort((left, right) => left - right);

      if (validPrices.length === 0) {
        continue;
      }

      await ctx.db.patch(product._id, {
        medianTRY: getMedian(validPrices),
        bestTRY: validPrices[0] ?? product.bestTRY,
        statsComputedAt: now,
      });
      updated += 1;
    }

    return { updated };
  },
});

export const syncFxRates = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const demoFxSnapshot = getDemoFxSnapshot(now);
    const rates = await ctx.db
      .query("fxRates")
      .withIndex("by_pair", (q) => q.eq("baseCurrency", "USD").eq("quoteCurrency", "TRY"))
      .collect();
    const latestRate = rates.sort((left, right) => right.syncedAt - left.syncedAt)[0];

    if (latestRate && latestRate.syncedAt > now - ONE_DAY_MS) {
      return { inserted: false, rate: latestRate.rate, syncedAt: latestRate.syncedAt };
    }

    await ctx.db.insert("fxRates", {
      baseCurrency: "USD",
      quoteCurrency: "TRY",
      rate: demoFxSnapshot.rate,
      source: "demo-cron",
      syncedAt: now,
      staleAt: now + ONE_DAY_MS,
      createdAt: now,
      updatedAt: now,
    });

    return { inserted: true, rate: demoFxSnapshot.rate, syncedAt: now };
  },
});

export const cleanupExpiredReceiptSessions = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const sessions = await ctx.db
      .query("receiptSessions")
      .withIndex("by_expiresAt", (q) => q.lte("expiresAt", now))
      .collect();
    let deleted = 0;
    let deletedUploads = 0;

    for (const session of sessions) {
      if (session.storageId) {
        await ctx.storage.delete(session.storageId);
        deletedUploads += 1;
      }

      await ctx.db.delete(session._id);
      deleted += 1;
    }

    return { deleted, deletedUploads };
  },
});
