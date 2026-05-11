import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const VerdictLabel = v.union(
  v.literal("good"),
  v.literal("average"),
  v.literal("ripoff"),
  v.literal("insufficient"),
);

export const MatchStatus = v.union(
  v.literal("matched"),
  v.literal("unmatched"),
  v.literal("pending"),
);

export const CurrencyCode = v.union(v.literal("TRY"), v.literal("USD"));

export const SourceParserType = v.union(
  v.literal("htmlCatalog"),
  v.literal("jsonApi"),
  v.literal("manualFeed"),
);

export const RobotsPolicy = v.union(
  v.literal("respect"),
  v.literal("manual-only"),
);

export const ManualFeedFormat = v.union(
  v.literal("json"),
  v.literal("csv"),
  v.literal("tsv"),
);

export const IngestionMode = v.union(
  v.literal("crawl"),
  v.literal("manual"),
  v.literal("manualFallback"),
);

export const IngestionStatus = v.union(
  v.literal("success"),
  v.literal("partial"),
  v.literal("failed"),
);

export const MarketFreshness = v.union(v.literal("fresh"), v.literal("stale"));

export default defineSchema({
  fxRates: defineTable({
    baseCurrency: CurrencyCode,
    quoteCurrency: CurrencyCode,
    rate: v.number(),
    source: v.string(),
    syncedAt: v.number(),
    staleAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_pair", ["baseCurrency", "quoteCurrency"])
    .index("by_syncedAt", ["syncedAt"]),

  products: defineTable({
    slug: v.string(),
    brand: v.string(),
    name: v.string(),
    names: v.record(v.string(), v.string()),
    category: v.string(),
    unitLabel: v.optional(v.string()),
    normalizedTokens: v.array(v.string()),
    medianTRY: v.number(),
    bestTRY: v.number(),
    statsComputedAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_name", ["name"])
    .index("by_brand", ["brand"])
    .index("by_category", ["category"])
    .index("by_brand_category", ["brand", "category"]),

  stores: defineTable({
    slug: v.string(),
    name: v.string(),
    region: v.string(),
    sourceUrl: v.optional(v.string()),
    active: v.boolean(),
    lastCrawledAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_region", ["region"])
    .index("by_active", ["active"]),

  sources: defineTable({
    slug: v.string(),
    storeId: v.id("stores"),
    storeSlug: v.string(),
    baseUrl: v.string(),
    parserType: SourceParserType,
    robotsPolicy: RobotsPolicy,
    crawlWindow: v.string(),
    active: v.boolean(),
    manualFallbackEnabled: v.boolean(),
    notes: v.optional(v.string()),
    lastSuccessAt: v.optional(v.number()),
    lastErrorAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_storeId", ["storeId"])
    .index("by_storeSlug", ["storeSlug"])
    .index("by_active", ["active"]),

  manualFeeds: defineTable({
    sourceId: v.id("sources"),
    sourceSlug: v.string(),
    storeId: v.id("stores"),
    storeSlug: v.string(),
    format: ManualFeedFormat,
    endpoint: v.optional(v.string()),
    payload: v.string(),
    checksum: v.string(),
    active: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_sourceId", ["sourceId"])
    .index("by_sourceSlug", ["sourceSlug"])
    .index("by_active", ["active"]),

  offers: defineTable({
    productId: v.id("products"),
    productSlug: v.string(),
    storeId: v.id("stores"),
    storeSlug: v.string(),
    sourceId: v.id("sources"),
    sourceSlug: v.string(),
    sourceItemId: v.string(),
    dedupeKey: v.string(),
    title: v.string(),
    normalizedKey: v.string(),
    sourceUrl: v.string(),
    priceOriginal: v.number(),
    currencyOriginal: CurrencyCode,
    priceTRY: v.number(),
    priceUSD: v.number(),
    inStock: v.optional(v.boolean()),
    fetchedAt: v.number(),
    matchedAt: v.number(),
    matchConfidence: v.number(),
    createdAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  })
    .index("by_productId", ["productId"])
    .index("by_productSlug", ["productSlug"])
    .index("by_storeId", ["storeId"])
    .index("by_storeSlug", ["storeSlug"])
    .index("by_sourceId", ["sourceId"])
    .index("by_sourceId_sourceItemId", ["sourceId", "sourceItemId"])
    .index("by_dedupeKey", ["dedupeKey"])
    .index("by_productId_storeId", ["productId", "storeId"]),

  ingestionRuns: defineTable({
    sourceId: v.id("sources"),
    sourceSlug: v.string(),
    storeId: v.id("stores"),
    storeSlug: v.string(),
    status: IngestionStatus,
    mode: IngestionMode,
    error: v.optional(v.string()),
    fetchedCount: v.number(),
    dedupedCount: v.number(),
    matchedCount: v.number(),
    reviewCount: v.number(),
    startedAt: v.number(),
    completedAt: v.number(),
  })
    .index("by_sourceId", ["sourceId"])
    .index("by_sourceSlug", ["sourceSlug"])
    .index("by_status", ["status"])
    .index("by_completedAt", ["completedAt"]),

  reviewQueue: defineTable({
    sourceId: v.id("sources"),
    sourceSlug: v.string(),
    storeId: v.id("stores"),
    storeSlug: v.string(),
    rawTitle: v.string(),
    normalizedTitle: v.string(),
    normalizedKey: v.string(),
    dedupeKey: v.string(),
    reason: v.string(),
    confidence: v.number(),
    rawPrice: v.number(),
    currency: CurrencyCode,
    sourceUrl: v.optional(v.string()),
    topCandidates: v.array(
      v.object({
        productSlug: v.string(),
        productName: v.string(),
        score: v.number(),
      }),
    ),
    seenAt: v.number(),
  })
    .index("by_sourceSlug", ["sourceSlug"])
    .index("by_reason", ["reason"])
    .index("by_dedupeKey", ["dedupeKey"])
    .index("by_confidence", ["confidence"]),

  receiptSessions: defineTable({
    fileId: v.string(),
    uploadUrl: v.string(),
    storageId: v.optional(v.id("_storage")),
    originalFileName: v.optional(v.string()),
    mimeType: v.optional(v.string()),
    fileSizeBytes: v.optional(v.number()),
    status: v.union(
      v.literal("created"),
      v.literal("uploaded"),
      v.literal("processing"),
      v.literal("processed"),
      v.literal("confirmed"),
      v.literal("failed"),
    ),
    locale: v.optional(v.string()),
    storeName: v.optional(v.string()),
    purchasedAt: v.optional(v.number()),
    ocrTextRedacted: v.optional(v.string()),
    redactionsApplied: v.optional(v.array(v.string())),
    processingError: v.optional(v.string()),
    sourceImageDeletedAt: v.optional(v.number()),
    expiresAt: v.number(),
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
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_fileId", ["fileId"])
    .index("by_status", ["status"])
    .index("by_expiresAt", ["expiresAt"]),

  verdicts: defineTable({
    publicId: v.string(),
    productId: v.id("products"),
    productSlug: v.string(),
    productName: v.string(),
    medianTRY: v.number(),
    bestTRY: v.number(),
    verdictLabel: VerdictLabel,
    confidenceScore: v.number(),
    reasonCodes: v.array(v.string()),
    computedAt: v.number(),
    userCurrency: CurrencyCode,
    userPriceTRY: v.number(),
    userPriceUSD: v.number(),
    deltaTRY: v.number(),
    deltaPct: v.number(),
    freshOfferCount: v.number(),
    staleOfferCount: v.number(),
    latestOfferFetchedAt: v.optional(v.number()),
    latestFreshOfferFetchedAt: v.optional(v.number()),
    marketFreshness: MarketFreshness,
    fxRate: v.number(),
    fxSyncedAt: v.number(),
    fxSource: v.string(),
    cheapestOfferId: v.optional(v.id("offers")),
    cheapestStoreName: v.optional(v.string()),
  })
    .index("by_publicId", ["publicId"])
    .index("by_productSlug", ["productSlug"])
    .index("by_computedAt", ["computedAt"]),

  scanHistory: defineTable({
    deviceId: v.string(),
    productId: v.id("products"),
    productSlug: v.string(),
    verdictId: v.string(),
    productName: v.string(),
    storeName: v.string(),
    totalTRY: v.number(),
    totalUSD: v.number(),
    verdictLabel: VerdictLabel,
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
    createdAt: v.number(),
  })
    .index("by_deviceId", ["deviceId"])
    .index("by_deviceId_createdAt", ["deviceId", "createdAt"])
    .index("by_deviceId_verdictId", ["deviceId", "verdictId"])
    .index("by_verdictId", ["verdictId"]),
});
