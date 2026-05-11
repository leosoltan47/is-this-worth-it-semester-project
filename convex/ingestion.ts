import { v } from "convex/values";

import { mutation, query } from "./convexServer";
import { recomputeTouchedProductsSequentially } from "./productStatsRecompute";
import { upsertReviewQueueItems } from "./reviewQueueDedupe";
import { CurrencyCode, IngestionMode, IngestionStatus } from "./schema";

function getMedian(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right);

  if (sorted.length === 0) {
    return 0;
  }

  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function buildReviewQueueDedupeKey(args: {
  sourceSlug: string;
  reason: string;
  normalizedKey: string;
}) {
  return `${args.sourceSlug}|${args.reason}|${args.normalizedKey}`;
}

function buildReviewQueuePayload(args: {
  source: any;
  store: any;
  rawTitle: string;
  normalizedTitle: string;
  normalizedKey: string;
  reason: string;
  confidence: number;
  rawPrice: number;
  currency: "TRY" | "USD";
  sourceUrl?: string;
  topCandidates: Array<{
    productSlug: string;
    productName: string;
    score: number;
  }>;
  seenAt: number;
}) {
  const dedupeKey = buildReviewQueueDedupeKey({
    sourceSlug: args.source.slug,
    reason: args.reason,
    normalizedKey: args.normalizedKey,
  });
  return {
    sourceId: args.source._id,
    sourceSlug: args.source.slug,
    storeId: args.store._id,
    storeSlug: args.store.slug,
    rawTitle: args.rawTitle,
    normalizedTitle: args.normalizedTitle,
    normalizedKey: args.normalizedKey,
    dedupeKey,
    reason: args.reason,
    confidence: args.confidence,
    rawPrice: args.rawPrice,
    currency: args.currency,
    sourceUrl: args.sourceUrl,
    topCandidates: args.topCandidates,
    seenAt: args.seenAt,
  };
}

async function recomputeProductStats(ctx: any, productId: any, now: number) {
  const offers = await ctx.db
    .query("offers")
    .withIndex("by_productId", (q: any) => q.eq("productId", productId))
    .collect();
  const usableOffers = offers.filter((offer: any) => offer.inStock !== false);
  const tryValues = usableOffers.map((offer: any) => offer.priceTRY);

  if (tryValues.length === 0) {
    return;
  }

  await ctx.db.patch(productId, {
    medianTRY: getMedian(tryValues),
    bestTRY: Math.min(...tryValues),
    statsComputedAt: now,
    updatedAt: now,
  });
}

export const snapshot = query({
  args: {},
  handler: async (ctx) => {
    const [products, stores, sources, manualFeeds] = await Promise.all([
      ctx.db.query("products").collect(),
      ctx.db.query("stores").collect(),
      ctx.db.query("sources").collect(),
      ctx.db.query("manualFeeds").collect(),
    ]);

    return {
      fxRateUsdToTry: 36.4,
      products: products.map((product) => ({
        slug: product.slug,
        brand: product.brand,
        name: product.name,
        names: product.names,
        category: product.category,
        unitLabel: product.unitLabel,
        normalizedTokens: product.normalizedTokens,
      })),
      stores: stores.map((store) => ({
        slug: store.slug,
        name: store.name,
        region: store.region,
        sourceUrl: store.sourceUrl,
        active: store.active,
      })),
      sources: sources
        .filter((source) => source.active)
        .map((source) => ({
          slug: source.slug,
          storeSlug: source.storeSlug,
          baseUrl: source.baseUrl,
          parserType: source.parserType,
          robotsPolicy: source.robotsPolicy,
          crawlWindow: source.crawlWindow,
          active: source.active,
          manualFallbackEnabled: source.manualFallbackEnabled,
          notes: source.notes,
        })),
      manualFeeds: manualFeeds
        .filter((feed) => feed.active)
        .map((feed) => ({
          sourceSlug: feed.sourceSlug,
          storeSlug: feed.storeSlug,
          format: feed.format,
          payload: feed.payload,
          endpoint: feed.endpoint,
          active: feed.active,
          checksum: feed.checksum,
        })),
    };
  },
});

const topCandidateValidator = v.object({
  productSlug: v.string(),
  productName: v.string(),
  score: v.number(),
});

const matchedOfferValidator = v.object({
  sourceItemId: v.string(),
  dedupeKey: v.string(),
  title: v.string(),
  normalizedKey: v.string(),
  sourceUrl: v.string(),
  productSlug: v.string(),
  priceOriginal: v.number(),
  currencyOriginal: CurrencyCode,
  priceTRY: v.number(),
  priceUSD: v.number(),
  inStock: v.optional(v.boolean()),
  fetchedAt: v.number(),
  matchConfidence: v.number(),
});

const reviewItemValidator = v.object({
  rawTitle: v.string(),
  normalizedTitle: v.string(),
  normalizedKey: v.string(),
  reason: v.string(),
  confidence: v.number(),
  rawPrice: v.number(),
  currency: CurrencyCode,
  sourceUrl: v.optional(v.string()),
  topCandidates: v.array(topCandidateValidator),
});

export const commitSourceRun = mutation({
  args: {
    sourceSlug: v.string(),
    startedAt: v.number(),
    completedAt: v.number(),
    status: IngestionStatus,
    mode: IngestionMode,
    error: v.optional(v.string()),
    fetchedCount: v.number(),
    dedupedCount: v.number(),
    matchedOffers: v.array(matchedOfferValidator),
    reviewItems: v.array(reviewItemValidator),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const source = await ctx.db
      .query("sources")
      .withIndex("by_slug", (q) => q.eq("slug", args.sourceSlug))
      .unique();

    if (!source) {
      throw new Error(`Unknown source ${args.sourceSlug}.`);
    }

    const store = await ctx.db.get(source.storeId);

    if (!store) {
      throw new Error(`Store missing for source ${args.sourceSlug}.`);
    }

    const runId = await ctx.db.insert("ingestionRuns", {
      sourceId: source._id,
      sourceSlug: source.slug,
      storeId: store._id,
      storeSlug: store.slug,
      status: args.status,
      mode: args.mode,
      error: args.error,
      fetchedCount: args.fetchedCount,
      dedupedCount: args.dedupedCount,
      matchedCount: args.matchedOffers.length,
      reviewCount: args.reviewItems.length,
      startedAt: args.startedAt,
      completedAt: args.completedAt,
    });

    const touchedProductIds = new Set<any>();
    let reviewQueued = 0;
    const [products, existingOffers] = await Promise.all([
      ctx.db.query("products").collect(),
      ctx.db
        .query("offers")
        .withIndex("by_sourceId", (q: any) => q.eq("sourceId", source._id))
        .collect(),
    ]);
    const productsBySlug = new Map(products.map((product: any) => [product.slug, product]));
    const existingOffersBySourceItemId = new Map(
      existingOffers.map((offer: any) => [offer.sourceItemId, offer]),
    );
    const pendingReviewQueueItems: Array<ReturnType<typeof buildReviewQueuePayload>> = [];

    for (const offer of args.matchedOffers) {
      const product = productsBySlug.get(offer.productSlug);

      if (!product) {
        pendingReviewQueueItems.push(
          buildReviewQueuePayload({
            source,
            store,
            rawTitle: offer.title,
            normalizedTitle: offer.title.toLowerCase(),
            normalizedKey: offer.normalizedKey,
            reason: "missing-product",
            confidence: 0,
            rawPrice: offer.priceOriginal,
            currency: offer.currencyOriginal,
            sourceUrl: offer.sourceUrl,
            topCandidates: [],
            seenAt: args.completedAt,
          }),
        );
        continue;
      }

      const existingOffer = existingOffersBySourceItemId.get(offer.sourceItemId);

      const offerPatch = {
        productId: product._id,
        productSlug: product.slug,
        storeId: store._id,
        storeSlug: store.slug,
        sourceId: source._id,
        sourceSlug: source.slug,
        sourceItemId: offer.sourceItemId,
        dedupeKey: offer.dedupeKey,
        title: offer.title,
        normalizedKey: offer.normalizedKey,
        sourceUrl: offer.sourceUrl,
        priceOriginal: offer.priceOriginal,
        currencyOriginal: offer.currencyOriginal,
        priceTRY: offer.priceTRY,
        priceUSD: offer.priceUSD,
        inStock: offer.inStock,
        fetchedAt: offer.fetchedAt,
        matchedAt: args.completedAt,
        matchConfidence: offer.matchConfidence,
      };

      if (existingOffer) {
        await ctx.db.patch(existingOffer._id, offerPatch);
      } else {
        await ctx.db.insert("offers", offerPatch);
      }

      touchedProductIds.add(product._id);
    }

    for (const review of args.reviewItems) {
      pendingReviewQueueItems.push(
        buildReviewQueuePayload({
          source,
          store,
          rawTitle: review.rawTitle,
          normalizedTitle: review.normalizedTitle,
          normalizedKey: review.normalizedKey,
          reason: review.reason,
          confidence: review.confidence,
          rawPrice: review.rawPrice,
          currency: review.currency,
          sourceUrl: review.sourceUrl,
          topCandidates: review.topCandidates,
          seenAt: args.completedAt,
        }),
      );
    }

    reviewQueued += await upsertReviewQueueItems(
      ctx.db,
      source.slug,
      pendingReviewQueueItems,
    );

    await recomputeTouchedProductsSequentially(
      touchedProductIds,
      (productId) => recomputeProductStats(ctx, productId, now),
    );

    await ctx.db.patch(source._id, {
      lastSuccessAt: args.status === "failed" ? source.lastSuccessAt : args.completedAt,
      lastErrorAt: args.status === "failed" ? args.completedAt : source.lastErrorAt,
      updatedAt: now,
    });

    await ctx.db.patch(store._id, {
      lastCrawledAt: args.status === "failed" ? store.lastCrawledAt : args.completedAt,
      updatedAt: now,
    });

    return {
      runId,
      offersUpserted: args.matchedOffers.length,
      reviewQueued,
    };
  },
});
