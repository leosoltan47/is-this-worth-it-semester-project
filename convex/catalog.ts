import type { QueryCtx } from "./convexCompat";

import {
  demoObservedPricesTRY,
  evaluateDemoPrice,
  explainDemoVerdict,
  getDemoFxSnapshot,
  getDemoOffers,
  searchDemoProducts,
} from "./demoData";
import {
  buildFxSnapshot,
  convertPrice,
  getOfferConfidence,
  getOfferFreshnessStatus,
  ONE_DAY_MS,
  sortOffersByFreshnessThenPrice,
  type FxSnapshot,
} from "./market";
import {
  evaluateDeterministicVerdict,
  rankProductMatches,
} from "./pricingEngine";
import { buildVerdictExplanation } from "./explanationText";
import { buildVerdictId, parseVerdictId } from "./verdictId";

type CatalogOffer = {
  id: string;
  productId: string;
  productSlug: string;
  storeId: string;
  storeSlug: string;
  storeName: string;
  sourceUrl: string;
  region: "NCY";
  priceOriginal: number;
  currencyOriginal: "TRY" | "USD";
  priceTRY: number;
  priceUSD: number;
  inStock: boolean;
  fetchedAt: number;
  confidence: number;
  freshnessStatus: "fresh" | "stale";
  staleAt: number;
  expiresAt: number;
  dataSource: "catalog" | "demo";
};

type CatalogStoreEntry = {
  slug: string;
  name: string;
  region: string;
  active: boolean;
  sourceUrl?: string;
};

function getLocalizedProductName(
  product: {
    name: string;
    names?: Record<string, string>;
  },
  language?: string,
) {
  if (!language) {
    return product.name;
  }

  return product.names?.[language] ?? product.name;
}

const OFFER_RESULT_CACHE_MS = 15_000;
const MAX_OFFER_RESULT_CACHE_SIZE = 100;
const SEARCH_RESULT_CACHE_MS = 15_000;
const MAX_SEARCH_RESULT_CACHE_SIZE = 100;
const DEMO_FALLBACK_WARNING_COOLDOWN_MS = 60_000;
const MAX_DEMO_FALLBACK_WARNING_COUNT = 50;
const offerResultCache = new Map<
  string,
  {
    cachedAt: number;
    offers: CatalogOffer[];
  }
>();
const searchResultCache = new Map<
  string,
  {
    cachedAt: number;
    productCount: number;
    results: Awaited<ReturnType<typeof searchDemoProducts>>;
  }
>();
const demoFallbackWarningCache = new Map<string, number>();

function deleteOldestCacheEntry<T>(cache: Map<string, T>) {
  const oldestKey = cache.keys().next().value;

  if (oldestKey !== undefined) {
    cache.delete(oldestKey);
  }
}

function pruneOfferResultCache(now: number) {
  for (const [cacheKey, cachedResult] of offerResultCache.entries()) {
    if (now - cachedResult.cachedAt > OFFER_RESULT_CACHE_MS) {
      offerResultCache.delete(cacheKey);
    }
  }

  while (offerResultCache.size >= MAX_OFFER_RESULT_CACHE_SIZE) {
    deleteOldestCacheEntry(offerResultCache);
  }
}

function pruneSearchResultCache(now: number) {
  for (const [cacheKey, cachedResult] of searchResultCache.entries()) {
    if (now - cachedResult.cachedAt > SEARCH_RESULT_CACHE_MS) {
      searchResultCache.delete(cacheKey);
    }
  }

  while (searchResultCache.size >= MAX_SEARCH_RESULT_CACHE_SIZE) {
    deleteOldestCacheEntry(searchResultCache);
  }
}

function cacheOfferResult(
  cacheKey: string,
  args: {
    cachedAt: number;
    offers: CatalogOffer[];
  },
) {
  pruneOfferResultCache(args.cachedAt);
  offerResultCache.set(cacheKey, args);
}

function warnDemoFallback(reason: string) {
  const now = Date.now();
  const lastWarnedAt = demoFallbackWarningCache.get(reason);

  if (
    lastWarnedAt !== undefined &&
    now - lastWarnedAt < DEMO_FALLBACK_WARNING_COOLDOWN_MS
  ) {
    return;
  }

  if (
    !demoFallbackWarningCache.has(reason) &&
    demoFallbackWarningCache.size >= MAX_DEMO_FALLBACK_WARNING_COUNT
  ) {
    deleteOldestCacheEntry(demoFallbackWarningCache);
  }

  demoFallbackWarningCache.set(reason, now);
  console.warn(`[catalog] Falling back to demo data: ${reason}`);
}

async function getActiveFxSnapshot(ctx: QueryCtx): Promise<FxSnapshot> {
  const usdTryRate = (await ctx.db.query("fxRates").collect()).filter(
    (rate) =>
      rate.baseCurrency === "USD" && rate.quoteCurrency === "TRY",
  );
  const latestRate = usdTryRate.sort(
    (left, right) => right.syncedAt - left.syncedAt,
  )[0];

  if (!latestRate) {
    warnDemoFallback("fxRates collection is empty");
    return getDemoFxSnapshot();
  }

  return buildFxSnapshot(
    latestRate.rate,
    latestRate.syncedAt,
    latestRate.source,
  );
}

export async function searchCatalogProducts(
  ctx: QueryCtx,
  args: {
    text: string;
    language?: string;
    category?: string;
  },
) {
  const now = Date.now();
  const dbProducts = await ctx.db.query("products").collect();

  if (dbProducts.length === 0) {
    warnDemoFallback("products collection is empty");
    return searchDemoProducts(args);
  }

  const query = args.text.trim().toLowerCase();

  if (!query) {
    return [];
  }

  const cacheKey = [
    query,
    args.language ?? "",
    args.category ?? "",
  ].join("|");
  pruneSearchResultCache(now);
  const cachedResult = searchResultCache.get(cacheKey);

  if (
    cachedResult &&
    cachedResult.productCount === dbProducts.length &&
    now - cachedResult.cachedAt <= SEARCH_RESULT_CACHE_MS
  ) {
    return cachedResult.results;
  }

  const results = rankProductMatches(
    dbProducts.map((product) => ({
      id: product.slug,
      canonicalName: getLocalizedProductName(product, args.language),
      brand: product.brand,
      category: product.category,
      unitLabel: product.unitLabel,
      aliases: [
        product.slug,
        product.name,
        ...Object.values(product.names ?? {}),
      ],
    })),
    {
      text: query,
      category: args.category,
    },
  ).map(({ id, canonicalName, brand, category, unitLabel, confidence }) => ({
    id,
    canonicalName,
    brand,
    category,
    unitLabel,
    confidence,
    dataSource: "catalog" as const,
  }));

  searchResultCache.set(cacheKey, {
    cachedAt: now,
    productCount: dbProducts.length,
    results,
  });

  return results;
}

export async function getCatalogOffers(
  ctx: QueryCtx,
  args: {
    productId: string;
    region: "NCY";
  },
): Promise<CatalogOffer[]> {
  const now = Date.now();
  const cacheKey = `${args.productId}:${args.region}`;
  pruneOfferResultCache(now);
  const cachedResult = offerResultCache.get(cacheKey);

  if (cachedResult && now - cachedResult.cachedAt <= OFFER_RESULT_CACHE_MS) {
    return cachedResult.offers;
  }

  const dbOffers = await ctx.db
    .query("offers")
    .withIndex("by_productSlug", (q) => q.eq("productSlug", args.productId))
    .collect();

  if (dbOffers.length === 0) {
    warnDemoFallback(`offers collection is empty for ${args.productId}`);
    return getDemoOffers(args);
  }

  const regionStores = (await ctx.db
    .query("stores")
    .withIndex("by_region", (q) => q.eq("region", args.region))
    .collect()) as CatalogStoreEntry[];
  const storesBySlug = new Map(
    regionStores
      .filter((store) => store.active)
      .map((store) => [store.slug, store] as const),
  );
  const activeOffers: typeof dbOffers = [];
  let bestTRY = Number.POSITIVE_INFINITY;

  for (const offer of dbOffers) {
    if (offer.inStock === false) {
      continue;
    }

    if (getOfferFreshnessStatus(offer.fetchedAt, now) === "expired") {
      continue;
    }

    activeOffers.push(offer);

    if (offer.priceTRY < bestTRY) {
      bestTRY = offer.priceTRY;
    }
  }

  if (activeOffers.length === 0) {
    return [];
  }

  const catalogOffers: CatalogOffer[] = [];

  for (const offer of activeOffers) {
    const store = storesBySlug.get(offer.storeSlug);

    if (!store) {
      continue;
    }

    const freshnessStatus = getOfferFreshnessStatus(offer.fetchedAt, now);

    if (freshnessStatus === "expired") {
      continue;
    }

    catalogOffers.push({
      id: String(offer._id),
      productId: offer.productSlug,
      productSlug: offer.productSlug,
      storeId: store.slug,
      storeSlug: store.slug,
      storeName: store.name,
      sourceUrl: store.sourceUrl
        ? `${store.sourceUrl}/${offer.productSlug}`
        : `https://example.com/${store.slug}/${offer.productSlug}`,
      region: store.region as "NCY",
      priceOriginal: offer.priceOriginal,
      currencyOriginal: offer.currencyOriginal,
      priceTRY: offer.priceTRY,
      priceUSD: offer.priceUSD,
      inStock: true,
      fetchedAt: offer.fetchedAt,
      confidence: getOfferConfidence(
        offer.priceTRY,
        bestTRY,
        offer.fetchedAt,
        now,
      ),
      freshnessStatus,
      staleAt: offer.fetchedAt + ONE_DAY_MS,
      expiresAt: offer.fetchedAt + 7 * ONE_DAY_MS,
      dataSource: "catalog",
    });
  }

  const sortedOffers = sortOffersByFreshnessThenPrice(catalogOffers);

  cacheOfferResult(cacheKey, {
    cachedAt: now,
    offers: sortedOffers,
  });

  return sortedOffers;
}

export async function evaluateCatalogPrice(
  ctx: QueryCtx,
  args: {
    productId: string;
    userCurrency: "TRY" | "USD";
    userPrice?: number;
    matchConfidence?: number;
  },
) {
  const product = await ctx.db
    .query("products")
    .withIndex("by_slug", (q) => q.eq("slug", args.productId))
    .unique();

  if (!product) {
    warnDemoFallback(`product ${args.productId} was not found in the catalog`);
    return evaluateDemoPrice(args);
  }

  const productOffers = await getCatalogOffers(ctx, {
    productId: args.productId,
    region: "NCY",
  });

  if (productOffers.length === 0) {
    warnDemoFallback(`no active offers were found for ${args.productId}`);
    return evaluateDemoPrice(args);
  }

  const fx = await getActiveFxSnapshot(ctx);
  const freshOffers = productOffers.filter(
    (offer) => offer.freshnessStatus === "fresh",
  );
  const baselineEvaluation = evaluateDeterministicVerdict(productOffers, {
    userPriceTRY: 0,
    matchConfidence: args.matchConfidence,
  });
  const fallbackPriceTRY = product.medianTRY ?? baselineEvaluation.medianTRY;
  const userPriceTRY =
    args.userCurrency === "USD"
      ? convertPrice(
          args.userPrice ?? fallbackPriceTRY / fx.rate,
          "USD",
          "TRY",
          fx,
        )
      : (args.userPrice ?? fallbackPriceTRY);
  const evaluation = evaluateDeterministicVerdict(productOffers, {
    userPriceTRY,
    matchConfidence: args.matchConfidence,
  });
  const userPriceUSD = convertPrice(userPriceTRY, "TRY", "USD", fx);
  const deltaTRY = userPriceTRY - evaluation.medianTRY;
  const deltaPct =
    evaluation.medianTRY === 0 ? 0 : deltaTRY / evaluation.medianTRY;
  const latestOfferFetchedAt = productOffers
    .slice()
    .sort((left, right) => right.fetchedAt - left.fetchedAt)[0]?.fetchedAt;
  const latestFreshOfferFetchedAt = freshOffers
    .slice()
    .sort((left, right) => right.fetchedAt - left.fetchedAt)[0]?.fetchedAt;
  const computedAt = Date.now();

  return {
    id: buildVerdictId({
      productId: args.productId,
      userPriceTRY,
      matchConfidence: args.matchConfidence,
      computedAt,
    }),
    productId: args.productId,
    productName: product.name,
    medianTRY: evaluation.medianTRY,
    bestTRY: evaluation.bestTRY,
    verdictLabel: evaluation.verdictLabel,
    confidenceScore: evaluation.confidenceScore,
    reasonCodes: evaluation.reasonCodes,
    computedAt,
    userCurrency: args.userCurrency,
    userPriceTRY,
    userPriceUSD,
    deltaTRY,
    deltaPct,
    freshOfferCount: freshOffers.length,
    staleOfferCount: productOffers.length - freshOffers.length,
    latestOfferFetchedAt,
    latestFreshOfferFetchedAt,
    marketFreshness: freshOffers.length > 0 ? "fresh" : "stale",
    fx,
    cheapestOffer: evaluation.offersUsed[0],
    dataSource: "catalog" as const,
  };
}

export async function explainCatalogVerdict(
  ctx: QueryCtx,
  args: {
    verdictId: string;
    question?: string;
    language?: string;
  },
) {
  const parsedVerdictId = parseVerdictId(args.verdictId);
  const productId =
    parsedVerdictId?.productId ?? args.verdictId.replace("verdict-", "");
  const product = await ctx.db
    .query("products")
    .withIndex("by_slug", (q) => q.eq("slug", productId))
    .unique();

  if (!product) {
    warnDemoFallback(
      `product ${productId} was not found while explaining verdict ${args.verdictId}`,
    );
    return explainDemoVerdict(args);
  }

  const verdict = await evaluateCatalogPrice(ctx, {
    productId,
    userCurrency: "TRY",
    userPrice: parsedVerdictId?.userPriceTRY,
    matchConfidence: parsedVerdictId?.matchConfidence,
  });
  const productOffers = (
    await getCatalogOffers(ctx, { productId, region: "NCY" })
  ).slice(0, 3);

  if (productOffers.length === 0) {
    warnDemoFallback(
      `no active offers were found while explaining verdict ${args.verdictId}`,
    );
    return explainDemoVerdict(args);
  }

  const answer = buildVerdictExplanation({
    productName: getLocalizedProductName(product, args.language),
    verdictLabel: verdict.verdictLabel,
    question: args.question,
    citations: productOffers,
    language: args.language,
  });

  return {
    verdictId: args.verdictId,
    answer,
    citations: productOffers.map((offer) => ({
      storeName: offer.storeName,
      priceTRY: offer.priceTRY,
      fetchedAt: offer.fetchedAt,
      sourceUrl: offer.sourceUrl,
    })),
    dataSource: "catalog" as const,
  };
}
