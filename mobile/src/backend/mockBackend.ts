import type {
  CheapestOffersParams,
  EvaluatePriceParams,
  ExplainVerdictParams,
  ExplanationResponse,
  FxSnapshot,
  Offer,
  PriceVerdict,
  ProductCandidate,
  ProductSearchParams,
  ReceiptExtractionResult,
  ReceiptProcessParams,
  ReceiptUploadSession,
  RegisterReceiptUploadParams,
} from "./types";
import { convertPrice } from "./market";
import {
  evaluateDeterministicVerdict,
  rankProductMatches,
  resolveProductMatch,
} from "./pricingEngine";
import { buildVerdictId, parseVerdictId } from "./verdictId";

const usdToTry = 36.4;
const ONE_HOUR_MS = 3_600_000;
const ONE_DAY_MS = 86_400_000;
const OFFER_MAX_AGE_MS = 7 * ONE_DAY_MS;
const fxSyncedAt = hoursAgo(6);

function hoursAgo(hours: number) {
  return Date.now() - hours * ONE_HOUR_MS;
}

const fxSnapshot: FxSnapshot = {
  baseCurrency: "USD",
  quoteCurrency: "TRY",
  rate: usdToTry,
  syncedAt: fxSyncedAt,
  staleAt: fxSyncedAt + ONE_DAY_MS,
  isStale: false,
  source: "mock-seed",
};

type MockOfferSeed = Omit<
  Offer,
  "freshnessStatus" | "isFresh" | "isStale" | "staleAt" | "expiresAt"
>;

type MockProductRecord = Omit<ProductCandidate, "confidence"> & {
  aliases?: string[];
};

const products: MockProductRecord[] = [
  {
    id: "prod-rotband-25kg",
    canonicalName: "Knauf Rotband Plaster 25kg",
    brand: "Knauf",
    category: "construction",
    unitLabel: "25kg",
    aliases: [
      "rotband 25kg",
      "knauf rotband 25 kg",
      "knauf rotband siva alcisi 25kg",
    ],
  },
  {
    id: "prod-weber-flex",
    canonicalName: "Weber Flex Tile Adhesive 25kg",
    brand: "Weber",
    category: "construction",
    unitLabel: "25kg",
    aliases: [
      "weber flex 25kg",
      "tile adhesive 25kg",
      "weber flex fayans yapistiricisi 25kg",
    ],
  },
  {
    id: "prod-marshall-paint",
    canonicalName: "Marshall Silicone Paint 20L",
    brand: "Marshall",
    category: "construction",
    unitLabel: "20L",
    aliases: [
      "marshall 20l paint",
      "silicone paint 20l",
      "marshall silikonlu boya 20l",
    ],
  },
  {
    id: "prod-bosch-bit",
    canonicalName: "Bosch Masonry Drill Bit 8mm",
    brand: "Bosch",
    category: "construction",
    unitLabel: "8mm",
    aliases: ["bosch drill bit 8mm", "masonry bit 8mm", "bosch beton ucu 8mm"],
  },
];

const offers: MockOfferSeed[] = [
  {
    id: "offer-1",
    productId: "prod-rotband-25kg",
    storeId: "sah-yapi",
    storeName: "Sah Yapi Market",
    sourceUrl: "https://example.com/sah-yapi/rotband",
    region: "NCY",
    priceOriginal: 194,
    currencyOriginal: "TRY",
    priceTRY: 194,
    priceUSD: 194 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(6.5),
    confidence: 0.94,
  },
  {
    id: "offer-2",
    productId: "prod-rotband-25kg",
    storeId: "ileli",
    storeName: "Ileli Building Supply",
    sourceUrl: "https://example.com/ileli/rotband",
    region: "NCY",
    priceOriginal: 206,
    currencyOriginal: "TRY",
    priceTRY: 206,
    priceUSD: 206 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(2),
    confidence: 0.92,
  },
  {
    id: "offer-3",
    productId: "prod-rotband-25kg",
    storeId: "lemar-home",
    storeName: "Lemar Home",
    sourceUrl: "https://example.com/lemar-home/rotband",
    region: "NCY",
    priceOriginal: 212,
    currencyOriginal: "TRY",
    priceTRY: 212,
    priceUSD: 212 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(23),
    confidence: 0.88,
  },
  {
    id: "offer-4",
    productId: "prod-weber-flex",
    storeId: "sah-yapi",
    storeName: "Sah Yapi Market",
    sourceUrl: "https://example.com/sah-yapi/weber-flex",
    region: "NCY",
    priceOriginal: 312,
    currencyOriginal: "TRY",
    priceTRY: 312,
    priceUSD: 312 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(7),
    confidence: 0.91,
  },
  {
    id: "offer-5",
    productId: "prod-weber-flex",
    storeId: "kibris-insaat",
    storeName: "Kibris Insaat",
    sourceUrl: "https://example.com/kibris-insaat/weber-flex",
    region: "NCY",
    priceOriginal: 329,
    currencyOriginal: "TRY",
    priceTRY: 329,
    priceUSD: 329 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(30),
    confidence: 0.9,
  },
  {
    id: "offer-6",
    productId: "prod-weber-flex",
    storeId: "yapi-depo",
    storeName: "Yapi Depo",
    sourceUrl: "https://example.com/yapi-depo/weber-flex",
    region: "NCY",
    priceOriginal: 338,
    currencyOriginal: "TRY",
    priceTRY: 338,
    priceUSD: 338 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(53),
    confidence: 0.87,
  },
  {
    id: "offer-7",
    productId: "prod-marshall-paint",
    storeId: "lemar-home",
    storeName: "Lemar Home",
    sourceUrl: "https://example.com/lemar-home/marshall-paint",
    region: "NCY",
    priceOriginal: 1740,
    currencyOriginal: "TRY",
    priceTRY: 1740,
    priceUSD: 1740 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(4),
    confidence: 0.94,
  },
  {
    id: "offer-8",
    productId: "prod-marshall-paint",
    storeId: "decor-center",
    storeName: "Decor Center",
    sourceUrl: "https://example.com/decor-center/marshall-paint",
    region: "NCY",
    priceOriginal: 1795,
    currencyOriginal: "TRY",
    priceTRY: 1795,
    priceUSD: 1795 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(27),
    confidence: 0.9,
  },
  {
    id: "offer-9",
    productId: "prod-marshall-paint",
    storeId: "yapi-depo",
    storeName: "Yapi Depo",
    sourceUrl: "https://example.com/yapi-depo/marshall-paint",
    region: "NCY",
    priceOriginal: 1830,
    currencyOriginal: "TRY",
    priceTRY: 1830,
    priceUSD: 1830 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(51),
    confidence: 0.88,
  },
  {
    id: "offer-10",
    productId: "prod-bosch-bit",
    storeId: "kibris-insaat",
    storeName: "Kibris Insaat",
    sourceUrl: "https://example.com/kibris-insaat/bosch-bit",
    region: "NCY",
    priceOriginal: 96,
    currencyOriginal: "TRY",
    priceTRY: 96,
    priceUSD: 96 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(6),
    confidence: 0.86,
  },
  {
    id: "offer-11",
    productId: "prod-bosch-bit",
    storeId: "tool-hub",
    storeName: "Tool Hub Kyrenia",
    sourceUrl: "https://example.com/tool-hub/bosch-bit",
    region: "NCY",
    priceOriginal: 103,
    currencyOriginal: "TRY",
    priceTRY: 103,
    priceUSD: 103 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(8),
    confidence: 0.84,
  },
  {
    id: "offer-12",
    productId: "prod-bosch-bit",
    storeId: "yapi-depo",
    storeName: "Yapi Depo",
    sourceUrl: "https://example.com/yapi-depo/bosch-bit",
    region: "NCY",
    priceOriginal: 107,
    currencyOriginal: "TRY",
    priceTRY: 107,
    priceUSD: 107 / usdToTry,
    inStock: true,
    fetchedAt: hoursAgo(22),
    confidence: 0.82,
  },
];

const observedPricesTRY: Record<string, number> = {
  "prod-rotband-25kg": 190,
  "prod-weber-flex": 333,
  "prod-marshall-paint": 1940,
  "prod-bosch-bit": 98,
};

function getProduct(productId: string): MockProductRecord {
  const product = products.find((entry) => entry.id === productId);

  if (!product) {
    throw new Error(`Unknown mock product: ${productId}`);
  }

  return product;
}

function getOffersForProduct(productId: string): Offer[] {
  const now = Date.now();
  const activeOffers = offers
    .filter((offer) => offer.productId === productId && offer.inStock)
    .filter(
      (offer) => getOfferFreshnessStatus(offer.fetchedAt, now) !== "expired",
    );
  const bestTRY =
    activeOffers.length > 0
      ? Math.min(...activeOffers.map((offer) => offer.priceTRY))
      : 0;

  return sortOffersByFreshnessThenPrice(
    activeOffers.map((offer) => {
      const freshnessStatus = getOfferFreshnessStatus(
        offer.fetchedAt,
        now,
      ) as Offer["freshnessStatus"];

      return {
        ...offer,
        confidence: getOfferConfidence(
          offer.priceTRY,
          bestTRY,
          offer.fetchedAt,
          now,
        ),
        freshnessStatus,
        isFresh: freshnessStatus === "fresh",
        isStale: freshnessStatus === "stale",
        staleAt: offer.fetchedAt + ONE_DAY_MS,
        expiresAt: offer.fetchedAt + OFFER_MAX_AGE_MS,
      };
    }),
  );
}

function getOfferFreshnessStatus(
  fetchedAt: number,
  now = Date.now(),
): "fresh" | "stale" | "expired" {
  const ageMs = Math.max(0, now - fetchedAt);

  if (ageMs > OFFER_MAX_AGE_MS) {
    return "expired";
  }

  if (ageMs > ONE_DAY_MS) {
    return "stale";
  }

  return "fresh";
}

function getOfferConfidence(
  priceTRY: number,
  bestTRY: number,
  fetchedAt: number,
  now = Date.now(),
) {
  const freshnessStatus = getOfferFreshnessStatus(fetchedAt, now);

  if (freshnessStatus === "expired") {
    return 0;
  }

  const ageMs = Math.max(0, now - fetchedAt);
  const freshnessScore =
    freshnessStatus === "fresh"
      ? 1 - (ageMs / ONE_DAY_MS) * 0.15
      : Math.max(
          0.25,
          0.85 - ((ageMs - ONE_DAY_MS) / (OFFER_MAX_AGE_MS - ONE_DAY_MS)) * 0.6,
        );
  const priceSpreadPenalty =
    bestTRY === 0
      ? 0
      : Math.min(0.15, Math.max(0, (priceTRY - bestTRY) / bestTRY));

  return Number(Math.max(0, freshnessScore - priceSpreadPenalty).toFixed(2));
}

function sortOffersByFreshnessThenPrice(entries: Offer[]) {
  return [...entries].sort((left, right) => {
    if (left.isFresh !== right.isFresh) {
      return left.isFresh ? -1 : 1;
    }

    if (left.priceTRY !== right.priceTRY) {
      return left.priceTRY - right.priceTRY;
    }

    return right.fetchedAt - left.fetchedAt;
  });
}

export const mockBackend = {
  async createReceiptUploadSession(): Promise<ReceiptUploadSession> {
    return {
      fileId: `mock-file-${Date.now()}`,
      uploadUrl: "https://mock-upload.ncy.local/receipts/upload",
    };
  },
  async registerReceiptUpload(_: RegisterReceiptUploadParams): Promise<void> {
    return undefined;
  },
  async processReceipt(
    params: ReceiptProcessParams,
  ): Promise<ReceiptExtractionResult> {
    const lineItems = [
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
      const match = resolveProductMatch(products, {
        text: lineItem.name,
        category: "construction",
      });

      return {
        ...lineItem,
        matchedProductId: match?.id,
      };
    });

    return {
      fileId: params.fileId,
      locale: params.locale,
      storeName: "Sah Yapi Market",
      purchasedAt: hoursAgo(3),
      status: "needs_review",
      redactionsApplied: ["phone", "card_fragment"],
      ocrTextPreview:
        "SAH YAPI MARKET\nTEL [REDACTED_PHONE]\nKnauf Rotband 25 kg 190 TL\nBosch drill bit 8 mm 98 TL",
      lineItems,
    };
  },
  async confirmReceiptReview({
    fileId,
    lineItems,
    storeName,
  }: {
    fileId: string;
    lineItems: ReceiptExtractionResult["lineItems"];
    storeName: string;
  }): Promise<ReceiptExtractionResult> {
    return {
      fileId,
      locale: "en",
      storeName,
      purchasedAt: hoursAgo(3),
      status: "success",
      redactionsApplied: ["phone", "card_fragment"],
      ocrTextPreview:
        "SAH YAPI MARKET\nTEL [REDACTED_PHONE]\nKnauf Rotband 25 kg 190 TL\nBosch drill bit 8 mm 98 TL",
      lineItems,
    };
  },
  async searchProducts(
    params: ProductSearchParams,
  ): Promise<ProductCandidate[]> {
    const query = params.text.trim().toLowerCase();

    if (!query) {
      return [];
    }

    return rankProductMatches(products, {
      text: query,
      category: params.category,
    }).map(({ id, canonicalName, brand, category, unitLabel, confidence }) => ({
      id,
      canonicalName,
      brand,
      category,
      unitLabel,
      confidence,
    }));
  },
  async evaluatePrice(params: EvaluatePriceParams): Promise<PriceVerdict> {
    const productOffers = getOffersForProduct(params.productId);
    const product = getProduct(params.productId);
    const freshOffers = productOffers.filter((offer) => offer.isFresh);
    const baselineEvaluation = evaluateDeterministicVerdict(productOffers, {
      userPriceTRY: 0,
      matchConfidence: params.matchConfidence,
    });
    const fallbackPriceTRY =
      observedPricesTRY[params.productId] ?? baselineEvaluation.medianTRY;
    const userPriceTRY =
      params.userCurrency === "USD"
        ? convertPrice(
            params.userPrice ?? fallbackPriceTRY / usdToTry,
            "USD",
            "TRY",
            fxSnapshot,
          )
        : (params.userPrice ?? fallbackPriceTRY);
    const evaluation = evaluateDeterministicVerdict(productOffers, {
      userPriceTRY,
      matchConfidence: params.matchConfidence,
    });
    const userPriceUSD = convertPrice(userPriceTRY, "TRY", "USD", fxSnapshot);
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
        productId: params.productId,
        userPriceTRY,
        matchConfidence: params.matchConfidence,
        computedAt,
      }),
      productId: params.productId,
      productName: product.canonicalName,
      medianTRY: evaluation.medianTRY,
      bestTRY: evaluation.bestTRY,
      verdictLabel: evaluation.verdictLabel,
      confidenceScore: evaluation.confidenceScore,
      reasonCodes: evaluation.reasonCodes,
      computedAt,
      userCurrency: params.userCurrency,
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
  },
  async getCheapestOffers(params: CheapestOffersParams): Promise<Offer[]> {
    return getOffersForProduct(params.productId);
  },
  async explainVerdict(
    params: ExplainVerdictParams,
  ): Promise<ExplanationResponse> {
    const parsedVerdictId = parseVerdictId(params.verdictId);
    const productId =
      parsedVerdictId?.productId ?? params.verdictId.replace("verdict-", "");
    const product = getProduct(productId);
    const productOffers = getOffersForProduct(productId).slice(0, 3);
    const verdict = await this.evaluatePrice({
      productId,
      userCurrency: "TRY",
      userPrice: parsedVerdictId?.userPriceTRY,
      matchConfidence: parsedVerdictId?.matchConfidence,
    });

    let answer = `${product.canonicalName} is marked ${verdict.verdictLabel}. `;

    if (verdict.verdictLabel === "good") {
      answer +=
        "The scanned price sits below the market median and remains close to the cheapest tracked source.";
    } else if (verdict.verdictLabel === "ripoff") {
      answer +=
        "The scanned price is materially above the market median, and cheaper tracked offers exist in North Cyprus.";
    } else if (verdict.verdictLabel === "average") {
      answer +=
        "The scanned price is still inside the normal band around the median.";
    } else {
      answer +=
        "There is not enough fresh market data to produce a confident verdict.";
    }

    if (params.question) {
      answer += ` You asked: "${params.question}". `;
    }

    answer += ` The strongest citations come from ${productOffers
      .map((offer) => `${offer.storeName} (${offer.priceTRY.toFixed(0)} TRY)`)
      .join(", ")}.`;

    return {
      verdictId: params.verdictId,
      answer,
      citations: productOffers.map((offer) => ({
        storeName: offer.storeName,
        priceTRY: offer.priceTRY,
        fetchedAt: offer.fetchedAt,
        sourceUrl: offer.sourceUrl,
      })),
    };
  },
};
