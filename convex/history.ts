import { mutation, query, type QueryCtx } from "./convexCompat";
import { v } from "convex/values";

import { listDemoHistory } from "./demoData";
import { HISTORY_PAGE_SIZE, loadCursorPage } from "./historyPagination";

function mapHistoryEntry(entry: {
  _id: unknown;
  deviceId: string;
  productSlug: string;
  verdictId: string;
  productName: string;
  storeName: string;
  totalTRY: number;
  totalUSD: number;
  verdictLabel: "good" | "average" | "ripoff" | "insufficient";
  priceDeltaPct: number;
  createdAt: number;
}) {
  return {
    id: String(entry._id),
    deviceId: entry.deviceId,
    productId: entry.productSlug,
    verdictId: entry.verdictId,
    productName: entry.productName,
    storeName: entry.storeName,
    totalTRY: entry.totalTRY,
    totalUSD: entry.totalUSD,
    verdictLabel: entry.verdictLabel,
    priceDeltaPct: entry.priceDeltaPct,
    createdAt: entry.createdAt,
  };
}

async function loadScanHistoryPage(
  ctx: QueryCtx,
  deviceId: string,
  page: number,
) {
  return loadCursorPage({
    page,
    loadPage(cursor) {
      return ctx.db
        .query("scanHistory")
        .withIndex("by_deviceId_createdAt", (q) => q.eq("deviceId", deviceId))
        .order("desc")
        .paginate({
          numItems: HISTORY_PAGE_SIZE,
          cursor,
        });
    },
  });
}

export async function listHistoryPage(
  ctx: QueryCtx,
  args: {
    deviceId: string;
    page: number;
  },
) {
  const safePage = Math.max(0, Math.floor(args.page));
  const existingHistoryCount = (await ctx.db.query("scanHistory").take(1)).length;

  if (existingHistoryCount === 0) {
    return listDemoHistory({ deviceId: args.deviceId }).slice(
      safePage * HISTORY_PAGE_SIZE,
      safePage * HISTORY_PAGE_SIZE + HISTORY_PAGE_SIZE,
    );
  }

  const historyEntries = await loadScanHistoryPage(ctx, args.deviceId, safePage);

  return historyEntries.map(mapHistoryEntry);
}

export const list = query({
  args: {
    deviceId: v.string(),
    page: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    return listHistoryPage(ctx, {
      deviceId: args.deviceId,
      page: args.page ?? 0,
    });
  },
});
export const save = mutation({
  args: {
    deviceId: v.string(),
    productId: v.string(),
    verdictId: v.string(),
    productName: v.string(),
    storeName: v.string(),
    totalTRY: v.number(),
    totalUSD: v.number(),
    verdictLabel: v.union(
      v.literal("good"),
      v.literal("average"),
      v.literal("ripoff"),
      v.literal("insufficient"),
    ),
    priceDeltaPct: v.number(),
    lineItems: v.optional(
      v.array(
        v.object({
          id: v.string(),
          name: v.string(),
          price: v.number(),
          currency: v.string(),
          quantity: v.optional(v.number()),
          matchedProductId: v.optional(v.string()),
        }),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const product = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", args.productId))
      .unique();

    if (!product) {
      throw new Error(`Unknown product ${args.productId}`);
    }

    const existing =
      (
        await ctx.db
          .query("scanHistory")
          .withIndex("by_deviceId_createdAt", (q) =>
            q.eq("deviceId", args.deviceId),
          )
          .collect()
      ).find((entry) => entry.verdictId === args.verdictId) ?? null;
    const payload = {
      deviceId: args.deviceId,
      productId: product._id,
      productSlug: args.productId,
      verdictId: args.verdictId,
      productName: args.productName,
      storeName: args.storeName,
      totalTRY: args.totalTRY,
      totalUSD: args.totalUSD,
      verdictLabel: args.verdictLabel,
      priceDeltaPct: args.priceDeltaPct,
      lineItems: args.lineItems,
      createdAt: Date.now(),
    };

    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return { id: String(existing._id), verdictId: args.verdictId, inserted: false };
    }

    const id = await ctx.db.insert("scanHistory", payload);
    return { id: String(id), verdictId: args.verdictId, inserted: true };
  },
});
