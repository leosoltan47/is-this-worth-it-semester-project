import { demoProducts, evaluateDemoPrice, getDemoSeedSnapshot } from "./demoData";

type SeedCounts = {
  fxRates: number;
  products: number;
  stores: number;
  offers: number;
  verdicts: number;
  history: number;
};

type SeedCtx = {
  db: {
    query(tableName: string): {
      collect(): Promise<any[]>;
    };
    insert(tableName: string, value: Record<string, unknown>): Promise<any>;
    patch(id: any, value: Record<string, unknown>): Promise<void>;
  };
};

function createSeedCounts(): SeedCounts {
  return {
    fxRates: 0,
    products: 0,
    stores: 0,
    offers: 0,
    verdicts: 0,
    history: 0,
  };
}

function getSeededVerdictId(productId: string) {
  return `verdict-${productId}`;
}

function getOfferSeedKey(productSlug: string, storeSlug: string) {
  return `${productSlug}|${storeSlug}`;
}

function getHistorySeedKey(deviceId: string, verdictId: string) {
  return `${deviceId}|${verdictId}`;
}

function getRecordSortKey(
  record: Partial<{
    updatedAt: number;
    computedAt: number;
    fetchedAt: number;
    createdAt: number;
  }>,
) {
  return (
    record.updatedAt ??
    record.computedAt ??
    record.fetchedAt ??
    record.createdAt ??
    0
  );
}

function setNewestRecord<
  T extends {
    _id: any;
    updatedAt?: number;
    computedAt?: number;
    fetchedAt?: number;
    createdAt?: number;
  },
>(
  map: Map<string, T>,
  key: string,
  value: T,
) {
  const existing = map.get(key);

  if (!existing || getRecordSortKey(value) >= getRecordSortKey(existing)) {
    map.set(key, value);
  }
}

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

export async function runDemoCatalogSeed(
  ctx: SeedCtx,
  now = Date.now(),
) {
  const snapshot = getDemoSeedSnapshot(now);
  const existingFxRates = await ctx.db.query("fxRates").collect();
  const existingProducts = await ctx.db.query("products").collect();
  const existingStores = await ctx.db.query("stores").collect();
  const existingOffers = await ctx.db.query("offers").collect();
  const existingVerdicts = await ctx.db.query("verdicts").collect();
  const existingHistory = await ctx.db.query("scanHistory").collect();
  const medianByProduct = new Map<string, number>();
  const bestByProduct = new Map<string, number>();
  const insertedCounts = createSeedCounts();
  const updatedCounts = createSeedCounts();

  for (const product of demoProducts) {
    const prices = snapshot.offers
      .filter((offer) => offer.productId === product.id)
      .map((offer) => offer.priceTRY);
    const median = getMedian(prices);

    medianByProduct.set(product.id, median);
    bestByProduct.set(
      product.id,
      [...prices].sort((left, right) => left - right)[0] ?? median,
    );
  }

  const existingDemoFx = existingFxRates.find(
    (rate) =>
      rate.baseCurrency === snapshot.fxSnapshot.baseCurrency &&
      rate.quoteCurrency === snapshot.fxSnapshot.quoteCurrency &&
      rate.source === snapshot.fxSnapshot.source,
  );

  if (existingDemoFx) {
    await ctx.db.patch(existingDemoFx._id, {
      rate: snapshot.fxSnapshot.rate,
      syncedAt: snapshot.fxSnapshot.syncedAt,
      staleAt: snapshot.fxSnapshot.staleAt,
      updatedAt: now,
    });
    updatedCounts.fxRates += 1;
  } else {
    await ctx.db.insert("fxRates", {
      baseCurrency: snapshot.fxSnapshot.baseCurrency,
      quoteCurrency: snapshot.fxSnapshot.quoteCurrency,
      rate: snapshot.fxSnapshot.rate,
      source: snapshot.fxSnapshot.source,
      syncedAt: snapshot.fxSnapshot.syncedAt,
      staleAt: snapshot.fxSnapshot.staleAt,
      createdAt: now,
      updatedAt: now,
    });
    insertedCounts.fxRates += 1;
  }

  const productRecords = new Map(
    existingProducts.map((product) => [product.slug as string, product]),
  );
  const storeRecords = new Map(
    existingStores.map((store) => [store.slug as string, store]),
  );
  const offerRecords = new Map<string, any>();
  const verdictRecords = new Map<string, any>();
  const historyRecords = new Map<string, any>();
  const productIds = new Map<string, any>();
  const storeIds = new Map<string, any>();
  const offerIds = new Map<string, any>();

  for (const offer of existingOffers) {
    setNewestRecord(
      offerRecords,
      getOfferSeedKey(offer.productSlug, offer.storeSlug),
      offer,
    );
  }

  for (const verdict of existingVerdicts) {
    if (typeof verdict.publicId === "string") {
      setNewestRecord(verdictRecords, verdict.publicId, verdict);
    }
  }

  for (const entry of existingHistory) {
    setNewestRecord(
      historyRecords,
      getHistorySeedKey(entry.deviceId, entry.verdictId),
      entry,
    );
  }

  for (const product of demoProducts) {
    const existingProduct = productRecords.get(product.id);
    const productPatch = {
      slug: product.id,
      brand: product.brand ?? "",
      name: product.canonicalName,
      names: product.names ?? {
        en: product.canonicalName,
      },
      category: product.category,
      unitLabel: product.unitLabel,
      medianTRY: medianByProduct.get(product.id) ?? 0,
      bestTRY: bestByProduct.get(product.id) ?? 0,
      statsComputedAt: now,
    };

    if (existingProduct) {
      await ctx.db.patch(existingProduct._id, productPatch);
      productIds.set(product.id, existingProduct._id);
      updatedCounts.products += 1;
      continue;
    }

    const id = await ctx.db.insert("products", {
      ...productPatch,
      createdAt: now,
    });

    productIds.set(product.id, id);
    insertedCounts.products += 1;
  }

  for (const store of snapshot.stores) {
    const existingStore = storeRecords.get(store.id);
    const storePatch = {
      slug: store.id,
      name: store.name,
      region: store.region,
      parserType: "manual",
      robotsPolicy: "respect-robots",
      crawlWindowHours: 24,
      sourceUrl: store.sourceUrl,
      active: store.active,
      lastCrawledAt: store.lastCrawledAt,
    };

    if (existingStore) {
      await ctx.db.patch(existingStore._id, storePatch);
      storeIds.set(store.id, existingStore._id);
      updatedCounts.stores += 1;
      continue;
    }

    const id = await ctx.db.insert("stores", storePatch);

    storeIds.set(store.id, id);
    insertedCounts.stores += 1;
  }

  for (const offer of snapshot.offers) {
    const productId = productIds.get(offer.productId);
    const storeId = storeIds.get(offer.storeId);

    if (!productId || !storeId) {
      continue;
    }

    const offerKey = getOfferSeedKey(offer.productId, offer.storeId);
    const existingOffer = offerRecords.get(offerKey);
    const offerPatch = {
      productId,
      productSlug: offer.productId,
      storeId,
      storeSlug: offer.storeId,
      priceOriginal: offer.priceOriginal,
      currencyOriginal: offer.currencyOriginal,
      priceTRY: offer.priceTRY,
      priceUSD: offer.priceUSD,
      inStock: offer.inStock,
      fetchedAt: offer.fetchedAt,
      updatedAt: now,
    };

    if (existingOffer) {
      await ctx.db.patch(existingOffer._id, offerPatch);
      offerIds.set(offerKey, existingOffer._id);
      updatedCounts.offers += 1;
      continue;
    }

    const id = await ctx.db.insert("offers", {
      ...offerPatch,
      createdAt: now,
    });

    offerIds.set(offerKey, id);
    insertedCounts.offers += 1;
  }

  for (const product of demoProducts) {
    const productRef = productIds.get(product.id);

    if (!productRef) {
      continue;
    }

    const verdict = evaluateDemoPrice({
      productId: product.id,
      userCurrency: "TRY",
      now,
    });
    const verdictId = getSeededVerdictId(product.id);
    const cheapestOffer = verdict.cheapestOffer;
    const cheapestOfferId = cheapestOffer
      ? offerIds.get(
          getOfferSeedKey(cheapestOffer.productId, cheapestOffer.storeId),
        )
      : undefined;
    const existingVerdict = verdictRecords.get(verdictId);
    const verdictPatch = {
      publicId: verdictId,
      productId: productRef,
      productSlug: verdict.productId,
      productName: verdict.productName,
      medianTRY: verdict.medianTRY,
      bestTRY: verdict.bestTRY,
      verdictLabel: verdict.verdictLabel,
      confidenceScore: verdict.confidenceScore,
      reasonCodes: verdict.reasonCodes,
      computedAt: verdict.computedAt,
      userCurrency: verdict.userCurrency,
      userPriceTRY: verdict.userPriceTRY,
      userPriceUSD: verdict.userPriceUSD,
      deltaTRY: verdict.deltaTRY,
      deltaPct: verdict.deltaPct,
      freshOfferCount: verdict.freshOfferCount,
      staleOfferCount: verdict.staleOfferCount,
      latestOfferFetchedAt: verdict.latestOfferFetchedAt,
      latestFreshOfferFetchedAt: verdict.latestFreshOfferFetchedAt,
      marketFreshness: verdict.marketFreshness as "fresh" | "stale",
      fxRate: verdict.fx.rate,
      fxSyncedAt: verdict.fx.syncedAt,
      fxSource: verdict.fx.source,
      cheapestOfferId,
      cheapestStoreName: cheapestOffer?.storeName,
    };

    if (existingVerdict) {
      await ctx.db.patch(existingVerdict._id, verdictPatch);
      updatedCounts.verdicts += 1;
      continue;
    }

    await ctx.db.insert("verdicts", verdictPatch);
    insertedCounts.verdicts += 1;
  }

  for (const entry of snapshot.history) {
    const productRef = productIds.get(entry.productId);
    const historyKey = getHistorySeedKey(entry.deviceId, entry.verdictId);
    const existingEntry = historyRecords.get(historyKey);

    if (!productRef) {
      continue;
    }

    const historyPatch = {
      deviceId: entry.deviceId,
      productId: productRef,
      productSlug: entry.productId,
      verdictId: entry.verdictId,
      productName: entry.productName,
      storeName: entry.storeName,
      totalTRY: entry.totalTRY,
      totalUSD: entry.totalUSD,
      verdictLabel: entry.verdictLabel,
      priceDeltaPct: entry.priceDeltaPct,
      createdAt: entry.createdAt,
    };

    if (existingEntry) {
      await ctx.db.patch(existingEntry._id, historyPatch);
      updatedCounts.history += 1;
      continue;
    }

    await ctx.db.insert("scanHistory", historyPatch);
    insertedCounts.history += 1;
  }

  return {
    inserted: Object.values(insertedCounts).some((count) => count > 0),
    updated: Object.values(updatedCounts).some((count) => count > 0),
    insertedCounts,
    updatedCounts,
    fxRates: (await ctx.db.query("fxRates").collect()).length,
    products: (await ctx.db.query("products").collect()).length,
    stores: (await ctx.db.query("stores").collect()).length,
    offers: (await ctx.db.query("offers").collect()).length,
    verdicts: (await ctx.db.query("verdicts").collect()).length,
    history: (await ctx.db.query("scanHistory").collect()).length,
  };
}
