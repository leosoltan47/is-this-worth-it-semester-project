import {
  buildFxSnapshot,
  convertPrice,
  getOfferConfidence,
  getOfferFreshnessStatus,
  ONE_HOUR_MS,
  sortOffersByFreshnessThenPrice,
} from "./market";
import {
  evaluateDeterministicVerdict,
  rankProductMatches,
  resolveProductMatch,
} from "./pricingEngine";
import { buildVerdictExplanation } from "./explanationText";
import { buildVerdictId, parseVerdictId } from "./verdictId";

const DEMO_FX_RATE = 36.4;

function hoursAgo(now: number, hours: number) {
  return now - hours * ONE_HOUR_MS;
}

type VerdictLabel = "good" | "average" | "ripoff" | "insufficient";

type ProductRecord = {
  id: string;
  canonicalName: string;
  brand?: string;
  category: string;
  unitLabel?: string;
  names?: Record<string, string>;
  aliases?: string[];
};

type StoreRecord = {
  id: string;
  name: string;
  region: "NCY";
  sourceUrl: string;
  active: boolean;
  lastCrawledAt?: number;
};

type OfferRecord = {
  id: string;
  productId: string;
  storeId: string;
  priceOriginal: number;
  currencyOriginal: "TRY" | "USD";
  priceTRY: number;
  priceUSD: number;
  inStock: boolean;
  fetchedAt: number;
  confidence: number;
  freshnessStatus?: "fresh" | "stale";
  staleAt?: number;
  expiresAt?: number;
};

type HistoryRecord = {
  id: string;
  deviceId: string;
  productId: string;
  verdictId: string;
  productName: string;
  storeName: string;
  totalTRY: number;
  totalUSD: number;
  verdictLabel: VerdictLabel;
  priceDeltaPct: number;
  createdAt: number;
};

type DemoSeedSnapshot = {
  fxSnapshot: ReturnType<typeof getDemoFxSnapshot>;
  stores: StoreRecord[];
  offers: OfferRecord[];
  history: HistoryRecord[];
};

export const demoProducts: ProductRecord[] = [
  {
    id: "prod-rotband-25kg",
    canonicalName: "Knauf Rotband Plaster 25kg",
    brand: "Knauf",
    category: "construction",
    unitLabel: "25kg",
    names: {
      en: "Knauf Rotband Plaster 25kg",
      tr: "Knauf Rotband Siva Alcisi 25kg",
      ru: "Штукатурка Knauf Rotband 25кг",
    },
    aliases: ["rotband 25kg", "knauf rotband 25 kg"],
  },
  {
    id: "prod-weber-flex",
    canonicalName: "Weber Flex Tile Adhesive 25kg",
    brand: "Weber",
    category: "construction",
    unitLabel: "25kg",
    names: {
      en: "Weber Flex Tile Adhesive 25kg",
      tr: "Weber Flex Fayans Yapistiricisi 25kg",
      ru: "Клей для плитки Weber Flex 25кг",
    },
    aliases: ["weber flex 25kg", "tile adhesive 25kg"],
  },
  {
    id: "prod-marshall-paint",
    canonicalName: "Marshall Silicone Paint 20L",
    brand: "Marshall",
    category: "construction",
    unitLabel: "20L",
    names: {
      en: "Marshall Silicone Paint 20L",
      tr: "Marshall Silikonlu Boya 20L",
      ru: "Силиконовая краска Marshall 20л",
    },
    aliases: ["marshall 20l paint", "silicone paint 20l"],
  },
  {
    id: "prod-bosch-bit",
    canonicalName: "Bosch Masonry Drill Bit 8mm",
    brand: "Bosch",
    category: "construction",
    unitLabel: "8mm",
    names: {
      en: "Bosch Masonry Drill Bit 8mm",
      tr: "Bosch Beton Ucu 8mm",
      ru: "Сверло по бетону Bosch 8мм",
    },
    aliases: ["bosch drill bit 8mm", "masonry bit 8mm"],
  },
];

const demoStoreDefinitions: Array<
  Omit<StoreRecord, "lastCrawledAt"> & {
    lastCrawledHoursAgo: number;
  }
> = [
  {
    id: "sah-yapi",
    name: "Sah Yapi Market",
    region: "NCY",
    sourceUrl: "https://example.com/sah-yapi",
    active: true,
    lastCrawledHoursAgo: 1,
  },
  {
    id: "ileli",
    name: "Ileli Building Supply",
    region: "NCY",
    sourceUrl: "https://example.com/ileli",
    active: true,
    lastCrawledHoursAgo: 1.5,
  },
  {
    id: "lemar-home",
    name: "Lemar Home",
    region: "NCY",
    sourceUrl: "https://example.com/lemar-home",
    active: true,
    lastCrawledHoursAgo: 2.25,
  },
  {
    id: "kibris-insaat",
    name: "Kibris Insaat",
    region: "NCY",
    sourceUrl: "https://example.com/kibris-insaat",
    active: true,
    lastCrawledHoursAgo: 3,
  },
  {
    id: "yapi-depo",
    name: "Yapi Depo",
    region: "NCY",
    sourceUrl: "https://example.com/yapi-depo",
    active: true,
    lastCrawledHoursAgo: 3.75,
  },
  {
    id: "decor-center",
    name: "Decor Center",
    region: "NCY",
    sourceUrl: "https://example.com/decor-center",
    active: true,
    lastCrawledHoursAgo: 4.25,
  },
  {
    id: "tool-hub",
    name: "Tool Hub Kyrenia",
    region: "NCY",
    sourceUrl: "https://example.com/tool-hub",
    active: true,
    lastCrawledHoursAgo: 5.5,
  },
];

const demoOfferDefinitions: Array<
  Omit<
    OfferRecord,
    "priceUSD" | "fetchedAt" | "freshnessStatus" | "staleAt" | "expiresAt"
  > & {
    fetchedHoursAgo: number;
  }
> = [
  {
    id: "offer-1",
    productId: "prod-rotband-25kg",
    storeId: "sah-yapi",
    priceOriginal: 194,
    currencyOriginal: "TRY",
    priceTRY: 194,
    inStock: true,
    fetchedHoursAgo: 6.5,
    confidence: 0.94,
  },
  {
    id: "offer-2",
    productId: "prod-rotband-25kg",
    storeId: "ileli",
    priceOriginal: 206,
    currencyOriginal: "TRY",
    priceTRY: 206,
    inStock: true,
    fetchedHoursAgo: 2,
    confidence: 0.92,
  },
  {
    id: "offer-3",
    productId: "prod-rotband-25kg",
    storeId: "lemar-home",
    priceOriginal: 212,
    currencyOriginal: "TRY",
    priceTRY: 212,
    inStock: true,
    fetchedHoursAgo: 26,
    confidence: 0.88,
  },
  {
    id: "offer-4",
    productId: "prod-weber-flex",
    storeId: "sah-yapi",
    priceOriginal: 312,
    currencyOriginal: "TRY",
    priceTRY: 312,
    inStock: true,
    fetchedHoursAgo: 7.25,
    confidence: 0.91,
  },
  {
    id: "offer-5",
    productId: "prod-weber-flex",
    storeId: "kibris-insaat",
    priceOriginal: 329,
    currencyOriginal: "TRY",
    priceTRY: 329,
    inStock: true,
    fetchedHoursAgo: 29,
    confidence: 0.9,
  },
  {
    id: "offer-6",
    productId: "prod-weber-flex",
    storeId: "yapi-depo",
    priceOriginal: 338,
    currencyOriginal: "TRY",
    priceTRY: 338,
    inStock: true,
    fetchedHoursAgo: 53,
    confidence: 0.87,
  },
  {
    id: "offer-7",
    productId: "prod-marshall-paint",
    storeId: "lemar-home",
    priceOriginal: 1740,
    currencyOriginal: "TRY",
    priceTRY: 1740,
    inStock: true,
    fetchedHoursAgo: 4,
    confidence: 0.94,
  },
  {
    id: "offer-8",
    productId: "prod-marshall-paint",
    storeId: "decor-center",
    priceOriginal: 1795,
    currencyOriginal: "TRY",
    priceTRY: 1795,
    inStock: true,
    fetchedHoursAgo: 27.5,
    confidence: 0.9,
  },
  {
    id: "offer-9",
    productId: "prod-marshall-paint",
    storeId: "yapi-depo",
    priceOriginal: 1830,
    currencyOriginal: "TRY",
    priceTRY: 1830,
    inStock: true,
    fetchedHoursAgo: 50,
    confidence: 0.88,
  },
  {
    id: "offer-10",
    productId: "prod-bosch-bit",
    storeId: "kibris-insaat",
    priceOriginal: 96,
    currencyOriginal: "TRY",
    priceTRY: 96,
    inStock: true,
    fetchedHoursAgo: 6.9,
    confidence: 0.86,
  },
  {
    id: "offer-11",
    productId: "prod-bosch-bit",
    storeId: "tool-hub",
    priceOriginal: 103,
    currencyOriginal: "TRY",
    priceTRY: 103,
    inStock: true,
    fetchedHoursAgo: 8.3,
    confidence: 0.84,
  },
  {
    id: "offer-12",
    productId: "prod-bosch-bit",
    storeId: "yapi-depo",
    priceOriginal: 107,
    currencyOriginal: "TRY",
    priceTRY: 107,
    inStock: true,
    fetchedHoursAgo: 26.8,
    confidence: 0.82,
  },
];

export const demoObservedPricesTRY: Record<string, number> = {
  "prod-rotband-25kg": 190,
  "prod-weber-flex": 333,
  "prod-marshall-paint": 1940,
  "prod-bosch-bit": 98,
};

const demoHistoryDefinitions: Array<
  Omit<HistoryRecord, "totalUSD" | "createdAt"> & {
    createdHoursAgo: number;
  }
> = [
  {
    id: "history-1",
    deviceId: "demo-device-ncy",
    productId: "prod-marshall-paint",
    verdictId: "verdict-prod-marshall-paint",
    productName: "Marshall Silicone Paint 20L",
    storeName: "Decor Center",
    totalTRY: 1940,
    verdictLabel: "ripoff",
    priceDeltaPct: 0.094,
    createdHoursAgo: 4,
  },
  {
    id: "history-2",
    deviceId: "demo-device-ncy",
    productId: "prod-rotband-25kg",
    verdictId: "verdict-prod-rotband-25kg",
    productName: "Knauf Rotband Plaster 25kg",
    storeName: "Sah Yapi Market",
    totalTRY: 190,
    verdictLabel: "average",
    priceDeltaPct: -0.049,
    createdHoursAgo: 28,
  },
  {
    id: "history-3",
    deviceId: "demo-device-ncy",
    productId: "prod-bosch-bit",
    verdictId: "verdict-prod-bosch-bit",
    productName: "Bosch Masonry Drill Bit 8mm",
    storeName: "Tool Hub Kyrenia",
    totalTRY: 98,
    verdictLabel: "average",
    priceDeltaPct: -0.02,
    createdHoursAgo: 55,
  },
];

export function getDemoFxSnapshot(now = Date.now()) {
  return buildFxSnapshot(
    DEMO_FX_RATE,
    hoursAgo(now, 6),
    "demo-seed",
    now,
  );
}

export function getDemoStores(now = Date.now()): StoreRecord[] {
  return demoStoreDefinitions.map((store) => ({
    id: store.id,
    name: store.name,
    region: store.region,
    sourceUrl: store.sourceUrl,
    active: store.active,
    lastCrawledAt: hoursAgo(now, store.lastCrawledHoursAgo),
  }));
}

export function getDemoOffersSnapshot(now = Date.now()): OfferRecord[] {
  const usdToTry = getDemoFxSnapshot(now).rate;

  return demoOfferDefinitions.map((offer) => ({
    id: offer.id,
    productId: offer.productId,
    storeId: offer.storeId,
    priceOriginal: offer.priceOriginal,
    currencyOriginal: offer.currencyOriginal,
    priceTRY: offer.priceTRY,
    priceUSD: offer.priceTRY / usdToTry,
    inStock: offer.inStock,
    fetchedAt: hoursAgo(now, offer.fetchedHoursAgo),
    confidence: offer.confidence,
  }));
}

export function getDemoHistorySnapshot(now = Date.now()): HistoryRecord[] {
  const usdToTry = getDemoFxSnapshot(now).rate;

  return demoHistoryDefinitions.map((entry) => ({
    id: entry.id,
    deviceId: entry.deviceId,
    productId: entry.productId,
    verdictId: entry.verdictId,
    productName: entry.productName,
    storeName: entry.storeName,
    totalTRY: entry.totalTRY,
    totalUSD: entry.totalTRY / usdToTry,
    verdictLabel: entry.verdictLabel,
    priceDeltaPct: entry.priceDeltaPct,
    createdAt: hoursAgo(now, entry.createdHoursAgo),
  }));
}

export function getDemoSeedSnapshot(now = Date.now()): DemoSeedSnapshot {
  return {
    fxSnapshot: getDemoFxSnapshot(now),
    stores: getDemoStores(now),
    offers: getDemoOffersSnapshot(now),
    history: getDemoHistorySnapshot(now),
  };
}

function getStore(storeId: string, stores: StoreRecord[]) {
  const store = stores.find((entry) => entry.id === storeId);

  if (!store) {
    throw new Error(`Unknown demo store: ${storeId}`);
  }

  return store;
}

function getProduct(productId: string) {
  const product = demoProducts.find((entry) => entry.id === productId);

  if (!product) {
    throw new Error(`Unknown demo product: ${productId}`);
  }

  return product;
}

function getLocalizedProductName(product: ProductRecord, language?: string) {
  if (!language) {
    return product.canonicalName;
  }

  return product.names?.[language] ?? product.canonicalName;
}

function getDemoOffersFromSnapshot(
  snapshot: DemoSeedSnapshot,
  args: {
    productId: string;
    region: "NCY";
    now: number;
  },
) {
  const baselineOffers = snapshot.offers
    .filter((offer) => offer.productId === args.productId && offer.inStock)
    .filter(
      (offer) =>
        getOfferFreshnessStatus(offer.fetchedAt, args.now) !== "expired",
    );
  const bestTRY =
    baselineOffers.length > 0
      ? Math.min(...baselineOffers.map((offer) => offer.priceTRY))
      : 0;

  return sortOffersByFreshnessThenPrice(
    snapshot.offers
      .filter((offer) => offer.productId === args.productId && offer.inStock)
      .map((offer) => {
        const store = getStore(offer.storeId, snapshot.stores);

        if (store.region !== args.region) {
          return null;
        }

        const freshnessStatus = getOfferFreshnessStatus(
          offer.fetchedAt,
          args.now,
        );

        if (freshnessStatus === "expired") {
          return null;
        }

        return {
          ...offer,
          productSlug: offer.productId,
          storeSlug: offer.storeId,
          confidence: getOfferConfidence(
            offer.priceTRY,
            bestTRY,
            offer.fetchedAt,
            args.now,
          ),
          storeName: store.name,
          sourceUrl: `${store.sourceUrl}/${args.productId}`,
          region: store.region,
          freshnessStatus,
          staleAt: offer.fetchedAt + 86_400_000,
          expiresAt: offer.fetchedAt + 604_800_000,
          dataSource: "demo",
        } as const;
      })
      .filter((offer): offer is NonNullable<typeof offer> => Boolean(offer)),
  );
}

export function searchDemoProducts({
  text,
  language,
  category,
}: {
  text: string;
  language?: string;
  category?: string;
}) {
  const query = text.trim().toLowerCase();

  if (!query) {
    return [];
  }

  return rankProductMatches(
    demoProducts.map((product) => ({
      id: product.id,
      canonicalName: getLocalizedProductName(product, language),
      brand: product.brand,
      category: product.category,
      unitLabel: product.unitLabel,
      aliases: [
        ...(product.aliases ?? []),
        ...Object.values(product.names ?? {}),
      ],
    })),
    {
      text: query,
      category,
    },
  ).map(
    ({
      id,
      canonicalName,
      brand,
      category: resultCategory,
      unitLabel,
      confidence,
    }) => ({
      id,
      canonicalName,
      brand,
      category: resultCategory,
      unitLabel,
      confidence,
    }),
  );
}

export function getDemoOffers({
  productId,
  region,
  now = Date.now(),
}: {
  productId: string;
  region: "NCY";
  now?: number;
}) {
  return getDemoOffersFromSnapshot(getDemoSeedSnapshot(now), {
    productId,
    region,
    now,
  });
}

export function evaluateDemoPrice({
  productId,
  userCurrency,
  userPrice,
  matchConfidence,
  now = Date.now(),
}: {
  productId: string;
  userCurrency: "TRY" | "USD";
  userPrice?: number;
  matchConfidence?: number;
  now?: number;
}) {
  const snapshot = getDemoSeedSnapshot(now);
  const fxSnapshot = snapshot.fxSnapshot;
  const product = getProduct(productId);
  const productOffers = getDemoOffersFromSnapshot(snapshot, {
    productId,
    region: "NCY",
    now,
  });
  const freshOffers = productOffers.filter(
    (offer) => offer.freshnessStatus === "fresh",
  );
  const baselineEvaluation = evaluateDeterministicVerdict(productOffers, {
    userPriceTRY: 0,
    matchConfidence,
  });
  const fallbackPriceTRY =
    demoObservedPricesTRY[productId] ?? baselineEvaluation.medianTRY;
  const userPriceTRY =
    userCurrency === "USD"
      ? convertPrice(
          userPrice ?? fallbackPriceTRY / fxSnapshot.rate,
          "USD",
          "TRY",
          fxSnapshot,
        )
      : (userPrice ?? fallbackPriceTRY);
  const evaluation = evaluateDeterministicVerdict(productOffers, {
    userPriceTRY,
    matchConfidence,
  });
  const userPriceUSD = convertPrice(userPriceTRY, "TRY", "USD", fxSnapshot);
  const deltaTRY = userPriceTRY - evaluation.medianTRY;
  const deltaPct =
    evaluation.medianTRY === 0 ? 0 : deltaTRY / evaluation.medianTRY;
  const latestOfferFetchedAt = productOffers[0]?.fetchedAt;
  const latestFreshOfferFetchedAt = freshOffers
    .slice()
    .sort((left, right) => right.fetchedAt - left.fetchedAt)[0]?.fetchedAt;
  const computedAt = now;

  return {
    id: buildVerdictId({
      productId,
      userPriceTRY,
      matchConfidence,
      computedAt,
    }),
    productId,
    productName: product.canonicalName,
    medianTRY: evaluation.medianTRY,
    bestTRY: evaluation.bestTRY,
    verdictLabel: evaluation.verdictLabel as VerdictLabel,
    confidenceScore: evaluation.confidenceScore,
    reasonCodes: evaluation.reasonCodes,
    computedAt,
    userCurrency,
    userPriceTRY,
    userPriceUSD,
    deltaTRY,
    deltaPct,
    freshOfferCount: freshOffers.length,
    staleOfferCount: productOffers.length - freshOffers.length,
    latestOfferFetchedAt,
    latestFreshOfferFetchedAt,
    marketFreshness: freshOffers.length > 0 ? "fresh" : "stale",
    fx: fxSnapshot,
    cheapestOffer: evaluation.offersUsed[0],
  };
}

export function explainDemoVerdict({
  verdictId,
  question,
  language,
  now = Date.now(),
}: {
  verdictId: string;
  question?: string;
  language?: string;
  now?: number;
}) {
  const parsedVerdictId = parseVerdictId(verdictId);
  const productId =
    parsedVerdictId?.productId ?? verdictId.replace("verdict-", "");
  const product = getProduct(productId);
  const verdict = evaluateDemoPrice({
    productId,
    userCurrency: "TRY",
    userPrice: parsedVerdictId?.userPriceTRY,
    matchConfidence: parsedVerdictId?.matchConfidence,
    now,
  });
  const productOffers = getDemoOffers({
    productId,
    region: "NCY",
    now,
  }).slice(0, 3);

  const answer = buildVerdictExplanation({
    productName: getLocalizedProductName(product, language),
    verdictLabel: verdict.verdictLabel,
    question,
    citations: productOffers,
    language,
  });

  return {
    verdictId,
    answer,
    citations: productOffers.map((offer) => ({
      storeName: offer.storeName,
      priceTRY: offer.priceTRY,
      fetchedAt: offer.fetchedAt,
      sourceUrl: offer.sourceUrl,
    })),
  };
}

export function listDemoHistory({
  deviceId,
  now = Date.now(),
}: {
  deviceId: string;
  now?: number;
}) {
  return getDemoHistorySnapshot(now).filter((entry) => entry.deviceId === deviceId);
}

export function createDemoUploadSession() {
  return {
    fileId: `mock-file-${Date.now()}`,
    uploadUrl: "https://mock-upload.ncy.local/receipts/upload",
  };
}

export function processDemoReceipt({
  fileId,
  locale,
  now = Date.now(),
}: {
  fileId: string;
  locale: string;
  now?: number;
}) {
  return {
    fileId,
    locale,
    storeName: "Sah Yapi Market",
    purchasedAt: hoursAgo(now, 4),
    status: "success" as const,
    redactionsApplied: ["phone", "card_fragment"],
    lineItems: [
      {
        id: "line-1",
        name: "Knauf Rotband 25 kg",
        price: 190,
        currency: "TRY",
        quantity: 1,
      },
      {
        id: "line-2",
        name: "Bosch drill bit 8 mm",
        price: 98,
        currency: "TRY",
        quantity: 1,
      },
    ].map((lineItem) => {
      const match = resolveProductMatch(
        demoProducts.map((product) => ({
          id: product.id,
          canonicalName: product.canonicalName,
          brand: product.brand,
          category: product.category,
          unitLabel: product.unitLabel,
          aliases: [
            ...(product.aliases ?? []),
            ...Object.values(product.names ?? {}),
          ],
        })),
        {
          text: lineItem.name,
          category: "construction",
        },
      );

      return {
        ...lineItem,
        matchedProductId: match?.id,
      };
    }),
  };
}
