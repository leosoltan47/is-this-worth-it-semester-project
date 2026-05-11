export type FeedQualityProduct = {
  id: string;
};

export type FeedQualityStore = {
  id: string;
  active: boolean;
  lastCrawledAt?: number;
};

export type FeedQualityOffer = {
  id: string;
  productId: string;
  storeId: string;
  priceOriginal: number;
  priceTRY: number;
  priceUSD: number;
  fetchedAt: number;
  inStock: boolean;
};

export type FeedQualitySnapshot = {
  products: FeedQualityProduct[];
  stores: FeedQualityStore[];
  offers: FeedQualityOffer[];
};

export type FeedQualityOptions = {
  now?: number;
  maxStoreAgeHours?: number;
  maxOfferAgeHours?: number;
  minActiveStores?: number;
  minOffersPerProduct?: number;
};

export type FeedQualitySummary = {
  referenceNow: number;
  activeStoreCount: number;
  freshStoreCount: number;
  staleStoreCount: number;
  inStockOfferCount: number;
  freshOfferCount: number;
  staleOfferCount: number;
  unknownStoreRefs: number;
  unknownProductRefs: number;
  invalidPriceCount: number;
  futureOfferCount: number;
  duplicateOfferCount: number;
  productsMeetingOfferFloor: number;
  productsBelowOfferFloor: string[];
  issues: string[];
};

const defaultOptions = {
  maxStoreAgeHours: 24,
  maxOfferAgeHours: 24 * 7,
  minActiveStores: 7,
  minOffersPerProduct: 3,
} satisfies Required<Omit<FeedQualityOptions, "now">>;

function resolveReferenceNow(snapshot: FeedQualitySnapshot, explicitNow?: number) {
  if (explicitNow !== undefined) {
    return explicitNow;
  }

  const latestTimestamp = Math.max(
    0,
    ...snapshot.stores.map((store) => store.lastCrawledAt ?? 0),
    ...snapshot.offers.map((offer) => offer.fetchedAt),
  );

  return latestTimestamp === 0 ? Date.now() : latestTimestamp;
}

function countBy<T>(items: T[], predicate: (item: T) => boolean) {
  return items.reduce((count, item) => count + (predicate(item) ? 1 : 0), 0);
}

export function evaluateFeedQuality(
  snapshot: FeedQualitySnapshot,
  options: FeedQualityOptions = {},
): FeedQualitySummary {
  const resolvedOptions = {
    ...defaultOptions,
    ...options,
  };
  const referenceNow = resolveReferenceNow(snapshot, resolvedOptions.now);
  const activeStores = snapshot.stores.filter((store) => store.active);
  const staleStoreThresholdMs = resolvedOptions.maxStoreAgeHours * 3_600_000;
  const staleOfferThresholdMs = resolvedOptions.maxOfferAgeHours * 3_600_000;
  const productIds = new Set(snapshot.products.map((product) => product.id));
  const storeIds = new Set(snapshot.stores.map((store) => store.id));
  const freshStoreCount = countBy(
    activeStores,
    (store) =>
      store.lastCrawledAt !== undefined && referenceNow - store.lastCrawledAt <= staleStoreThresholdMs,
  );
  const staleStoreCount = activeStores.length - freshStoreCount;
  const inStockOffers = snapshot.offers.filter((offer) => offer.inStock);
  const freshOfferCount = countBy(
    inStockOffers,
    (offer) => referenceNow - offer.fetchedAt <= staleOfferThresholdMs,
  );
  const staleOfferCount = inStockOffers.length - freshOfferCount;
  const unknownStoreRefs = countBy(snapshot.offers, (offer) => !storeIds.has(offer.storeId));
  const unknownProductRefs = countBy(snapshot.offers, (offer) => !productIds.has(offer.productId));
  const invalidPriceCount = countBy(
    snapshot.offers,
    (offer) => offer.priceOriginal <= 0 || offer.priceTRY <= 0 || offer.priceUSD <= 0,
  );
  const futureOfferCount = countBy(snapshot.offers, (offer) => offer.fetchedAt > referenceNow);
  const duplicateKeys = new Set<string>();
  const duplicates = new Set<string>();

  for (const offer of snapshot.offers) {
    const key = `${offer.productId}|${offer.storeId}|${offer.fetchedAt}|${offer.priceTRY}`;
    if (duplicateKeys.has(key)) {
      duplicates.add(key);
      continue;
    }

    duplicateKeys.add(key);
  }

  const validOffersByProduct = new Map<string, number>();

  for (const offer of inStockOffers) {
    if (
      !productIds.has(offer.productId) ||
      !storeIds.has(offer.storeId) ||
      offer.fetchedAt > referenceNow ||
      referenceNow - offer.fetchedAt > staleOfferThresholdMs ||
      offer.priceOriginal <= 0 ||
      offer.priceTRY <= 0 ||
      offer.priceUSD <= 0
    ) {
      continue;
    }

    validOffersByProduct.set(offer.productId, (validOffersByProduct.get(offer.productId) ?? 0) + 1);
  }

  const productsBelowOfferFloor = snapshot.products
    .map((product) => product.id)
    .filter(
      (productId) => (validOffersByProduct.get(productId) ?? 0) < resolvedOptions.minOffersPerProduct,
    );
  const issues: string[] = [];

  if (activeStores.length < resolvedOptions.minActiveStores) {
    issues.push(
      `Expected at least ${resolvedOptions.minActiveStores} active feeds, found ${activeStores.length}.`,
    );
  }

  if (staleStoreCount > 0) {
    issues.push(`${staleStoreCount} active feed(s) are missing a crawl inside the freshness window.`);
  }

  if (staleOfferCount > 0) {
    issues.push(`${staleOfferCount} in-stock offer(s) are older than the freshness window.`);
  }

  if (unknownStoreRefs > 0) {
    issues.push(`${unknownStoreRefs} offer(s) reference an unknown store.`);
  }

  if (unknownProductRefs > 0) {
    issues.push(`${unknownProductRefs} offer(s) reference an unknown product.`);
  }

  if (invalidPriceCount > 0) {
    issues.push(`${invalidPriceCount} offer(s) contain non-positive pricing data.`);
  }

  if (futureOfferCount > 0) {
    issues.push(`${futureOfferCount} offer(s) have a future fetch timestamp.`);
  }

  if (duplicates.size > 0) {
    issues.push(`${duplicates.size} duplicate offer key(s) were detected.`);
  }

  if (productsBelowOfferFloor.length > 0) {
    issues.push(
      `${productsBelowOfferFloor.length} product(s) fell below the minimum offer floor: ${productsBelowOfferFloor.join(", ")}.`,
    );
  }

  return {
    referenceNow,
    activeStoreCount: activeStores.length,
    freshStoreCount,
    staleStoreCount,
    inStockOfferCount: inStockOffers.length,
    freshOfferCount,
    staleOfferCount,
    unknownStoreRefs,
    unknownProductRefs,
    invalidPriceCount,
    futureOfferCount,
    duplicateOfferCount: duplicates.size,
    productsMeetingOfferFloor: snapshot.products.length - productsBelowOfferFloor.length,
    productsBelowOfferFloor,
    issues,
  };
}

export function assertFeedQuality(
  snapshot: FeedQualitySnapshot,
  options: FeedQualityOptions = {},
): FeedQualitySummary {
  const summary = evaluateFeedQuality(snapshot, options);

  if (summary.issues.length > 0) {
    throw new Error(`Feed quality validation failed:\n- ${summary.issues.join("\n- ")}`);
  }

  return summary;
}
