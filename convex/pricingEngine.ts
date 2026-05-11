import { OFFER_FRESH_WINDOW_MS } from "./market";

export type SearchableProduct = {
  id: string;
  canonicalName: string;
  brand?: string;
  category: string;
  unitLabel?: string;
  aliases?: string[];
};

export type MarketOffer = {
  storeId: string;
  priceTRY: number;
  fetchedAt: number;
};

export const MATCH_SEARCH_THRESHOLD = 0.45;
export const MATCH_ASSIGNMENT_THRESHOLD = 0.6;
export const MATCH_ASSIGNMENT_MARGIN = 0.08;
export const VERDICT_CONFIDENCE_THRESHOLD = 0.55;

const PRODUCT_MATCH_WEIGHTS = {
  tokenCoverage: 0.45,
  unit: 0.2,
  brand: 0.25,
  phrase: 0.1,
} as const;
const UNIT_SCORE_NO_QUERY_UNITS = 0.7;
const UNIT_SCORE_PARTIAL_MATCH = 0.55;
const UNIT_SCORE_MISMATCH = 0.15;
const BRAND_SCORE_UNKNOWN = 0.7;
const BRAND_SCORE_MATCH = 1;
const BRAND_SCORE_MISMATCH = 0.15;
const PHRASE_SCORE_MATCH = 1;
const RECENCY_SCORE_FLOOR = 0.35;
const RECENCY_SCORE_DECAY = 0.65;
const MAX_OFFERS_FOR_CONFIDENCE = 4;
const MAX_PRODUCT_SEARCH_CACHE_SIZE = 250;
const PRODUCT_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000;
const MIN_OFFERS_FOR_VERDICT = 3;
const SOURCE_DIVERSITY_OK_THRESHOLD = 0.75;
const MATCH_CONFIDENCE_HIGH_THRESHOLD = 0.75;
const FRESH_OFFERS_REASON_THRESHOLD = 0.75;
const GOOD_PRICE_RATIO = 0.92;
const RIPOFF_PRICE_RATIO = 1.08;
const MEASUREMENT_PATTERN =
  /(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gram|grams|l|lt|ltr|liter|liters|litre|litres|ml|mm|cm|m)\b/giu;
const UNIT_TOKEN_PATTERN = /^\d+(?:\.\d+)?(?:kg|g|l|ml|mm|cm|m)$/u;
const productSearchCache = new Map<
  string,
  {
    cachedAt: number;
    normalizedTexts: string[];
    candidateTokens: Set<string>;
    candidateUnits: Set<string>;
    brandTokens: string[];
  }
>();

function pruneProductSearchCache(now: number) {
  for (const [productId, cachedEntry] of productSearchCache.entries()) {
    if (now - cachedEntry.cachedAt > PRODUCT_SEARCH_CACHE_TTL_MS) {
      productSearchCache.delete(productId);
    }
  }

  while (productSearchCache.size >= MAX_PRODUCT_SEARCH_CACHE_SIZE) {
    const oldestProductId = productSearchCache.keys().next().value;

    if (oldestProductId === undefined) {
      break;
    }

    productSearchCache.delete(oldestProductId);
  }
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function roundScore(value: number) {
  return Number(clamp(value).toFixed(2));
}

function normalizeUnit(unit: string) {
  const normalized = unit.toLowerCase();

  if (normalized === "gr" || normalized === "gram" || normalized === "grams") {
    return "g";
  }

  if (
    normalized === "lt" ||
    normalized === "ltr" ||
    normalized === "liter" ||
    normalized === "liters" ||
    normalized === "litre" ||
    normalized === "litres"
  ) {
    return "l";
  }

  return normalized;
}

function normalizeAmount(value: string) {
  const numeric = Number(value.replace(",", "."));

  if (!Number.isFinite(numeric)) {
    return value;
  }

  return String(numeric);
}

function canonicalizeMeasurements(value: string) {
  return value.replace(
    MEASUREMENT_PATTERN,
    (_match, amount: string, unit: string) =>
      `${normalizeAmount(amount)}${normalizeUnit(unit)}`,
  );
}

export function normalizeSearchText(value: string) {
  return canonicalizeMeasurements(value)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokenize(value: string) {
  const normalized = normalizeSearchText(value);

  if (!normalized) {
    return [];
  }

  return normalized.split(" ").filter(Boolean);
}

function extractUnitTokens(value: string) {
  return tokenize(value).filter((token) => UNIT_TOKEN_PATTERN.test(token));
}

function getBrandTokens(value?: string) {
  return tokenize(value ?? "").filter(
    (token) => !UNIT_TOKEN_PATTERN.test(token),
  );
}

function getCandidateTexts(product: SearchableProduct) {
  return [
    product.canonicalName,
    product.brand ?? "",
    product.unitLabel ?? "",
    ...(product.aliases ?? []),
  ].filter(Boolean);
}

function getCachedProductSearchData(product: SearchableProduct) {
  const now = Date.now();
  const cached = productSearchCache.get(product.id);

  if (cached && now - cached.cachedAt <= PRODUCT_SEARCH_CACHE_TTL_MS) {
    return cached;
  }

  if (cached) {
    productSearchCache.delete(product.id);
  }

  const normalizedTexts = getCandidateTexts(product).map((text) =>
    normalizeSearchText(text),
  );
  const candidateTokens = new Set(
    normalizedTexts.flatMap((text) =>
      text ? text.split(" ").filter(Boolean) : [],
    ),
  );
  const candidateUnits = new Set(
    normalizedTexts.flatMap((text) => extractUnitTokens(text)),
  );
  const brandTokens = getBrandTokens(product.brand);
  const searchData = {
    cachedAt: now,
    normalizedTexts,
    candidateTokens,
    candidateUnits,
    brandTokens,
  };

  pruneProductSearchCache(now);

  productSearchCache.set(product.id, searchData);

  return searchData;
}

function getKnownBrandTokens(products: SearchableProduct[]) {
  const tokens = new Set<string>();

  for (const product of products) {
    for (const token of getBrandTokens(product.brand)) {
      tokens.add(token);
    }
  }

  return tokens;
}

function getTokenCoverageScore(
  queryTokens: string[],
  candidateTokens: Set<string>,
) {
  if (queryTokens.length === 0) {
    return 0;
  }

  const matches = queryTokens.filter((token) =>
    candidateTokens.has(token),
  ).length;
  return matches / queryTokens.length;
}

function getUnitScore(queryUnits: Set<string>, candidateUnits: Set<string>) {
  if (queryUnits.size === 0) {
    return UNIT_SCORE_NO_QUERY_UNITS;
  }

  let matches = 0;

  for (const unit of queryUnits) {
    if (candidateUnits.has(unit)) {
      matches += 1;
    }
  }

  if (matches === queryUnits.size) {
    return 1;
  }

  if (matches > 0) {
    return UNIT_SCORE_PARTIAL_MATCH;
  }

  return UNIT_SCORE_MISMATCH;
}

function getBrandScore(
  queryTokens: Set<string>,
  brandTokens: string[],
  knownBrandTokens: Set<string>,
) {
  if (brandTokens.length === 0) {
    return BRAND_SCORE_UNKNOWN;
  }

  if (brandTokens.some((token) => queryTokens.has(token))) {
    return BRAND_SCORE_MATCH;
  }

  const queryContainsAnotherBrand = [...queryTokens].some((token) =>
    knownBrandTokens.has(token),
  );
  return queryContainsAnotherBrand ? BRAND_SCORE_MISMATCH : BRAND_SCORE_UNKNOWN;
}

function getPhraseScore(normalizedQuery: string, normalizedTexts: string[]) {
  if (!normalizedQuery) {
    return 0;
  }

  return normalizedTexts.some((text) => text.includes(normalizedQuery))
    ? PHRASE_SCORE_MATCH
    : 0;
}

function scoreProductMatch(
  query: {
    normalized: string;
    tokens: string[];
    tokenSet: Set<string>;
    units: Set<string>;
  },
  product: SearchableProduct,
  knownBrandTokens: Set<string>,
) {
  const searchData = getCachedProductSearchData(product);
  const tokenCoverage = getTokenCoverageScore(
    query.tokens,
    searchData.candidateTokens,
  );
  const unitScore = getUnitScore(query.units, searchData.candidateUnits);
  const brandScore = getBrandScore(
    query.tokenSet,
    searchData.brandTokens,
    knownBrandTokens,
  );
  const phraseScore = getPhraseScore(
    query.normalized,
    searchData.normalizedTexts,
  );

  return roundScore(
    tokenCoverage * PRODUCT_MATCH_WEIGHTS.tokenCoverage +
      unitScore * PRODUCT_MATCH_WEIGHTS.unit +
      brandScore * PRODUCT_MATCH_WEIGHTS.brand +
      phraseScore * PRODUCT_MATCH_WEIGHTS.phrase,
  );
}

export function rankProductMatches<T extends SearchableProduct>(
  products: T[],
  args: {
    text: string;
    category?: string;
  },
) {
  const query = args.text.trim();

  if (!query) {
    return [];
  }

  const queryTokens = tokenize(query);
  const queryIndex = {
    normalized: normalizeSearchText(query),
    tokens: queryTokens,
    tokenSet: new Set(queryTokens),
    units: new Set(extractUnitTokens(query)),
  };
  const knownBrandTokens = getKnownBrandTokens(products);

  return products
    .filter((product) => !args.category || product.category === args.category)
    .map((product) => ({
      ...product,
      confidence: scoreProductMatch(queryIndex, product, knownBrandTokens),
    }))
    .filter((product) => product.confidence >= MATCH_SEARCH_THRESHOLD)
    .sort((left, right) => {
      if (right.confidence !== left.confidence) {
        return right.confidence - left.confidence;
      }

      return left.canonicalName.localeCompare(right.canonicalName);
    });
}

export function resolveProductMatch<T extends SearchableProduct>(
  products: T[],
  args: {
    text: string;
    category?: string;
  },
) {
  const ranked = rankProductMatches(products, args);
  const best = ranked[0];
  const runnerUp = ranked[1];

  if (!best) {
    return null;
  }

  if (best.confidence < MATCH_ASSIGNMENT_THRESHOLD) {
    return null;
  }

  if (
    runnerUp &&
    best.confidence - runnerUp.confidence < MATCH_ASSIGNMENT_MARGIN
  ) {
    return null;
  }

  return best;
}

export function getMedian(values: number[]) {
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

function getRecencyScore(offers: MarketOffer[], now: number) {
  if (offers.length === 0) {
    return 0;
  }

  const total = offers.reduce((sum, offer) => {
    const ageRatio = clamp((now - offer.fetchedAt) / OFFER_FRESH_WINDOW_MS);
    return (
      sum + Math.max(RECENCY_SCORE_FLOOR, 1 - ageRatio * RECENCY_SCORE_DECAY)
    );
  }, 0);

  return roundScore(total / offers.length);
}

function getConfidenceScore(
  matchConfidence: number,
  offerCount: number,
  uniqueStoreCount: number,
  recencyScore: number,
) {
  const sourceCountScore = clamp(
    Math.min(offerCount, MAX_OFFERS_FOR_CONFIDENCE) / MAX_OFFERS_FOR_CONFIDENCE,
  );
  const sourceDiversityScore =
    offerCount === 0 ? 0 : clamp(uniqueStoreCount / offerCount);

  return roundScore(
    clamp(matchConfidence) * 0.4 +
      sourceCountScore * 0.25 +
      sourceDiversityScore * 0.2 +
      recencyScore * 0.15,
  );
}

function getVerdictLabel(
  userPriceTRY: number,
  medianTRY: number,
  confidenceScore: number,
  offerCount: number,
) {
  if (
    offerCount < MIN_OFFERS_FOR_VERDICT ||
    confidenceScore < VERDICT_CONFIDENCE_THRESHOLD
  ) {
    return "insufficient" as const;
  }

  if (userPriceTRY <= medianTRY * GOOD_PRICE_RATIO) {
    return "good" as const;
  }

  if (userPriceTRY >= medianTRY * RIPOFF_PRICE_RATIO) {
    return "ripoff" as const;
  }

  return "average" as const;
}

function buildReasonCodes({
  matchConfidence,
  offerCount,
  sourceDiversity,
  recencyScore,
  confidenceScore,
}: {
  matchConfidence: number;
  offerCount: number;
  sourceDiversity: number;
  recencyScore: number;
  confidenceScore: number;
}) {
  const reasonCodes = [
    offerCount >= MIN_OFFERS_FOR_VERDICT
      ? "offer-count-sufficient"
      : "not-enough-offers",
    sourceDiversity >= SOURCE_DIVERSITY_OK_THRESHOLD
      ? "source-diversity-ok"
      : "source-diversity-thin",
    recencyScore >= FRESH_OFFERS_REASON_THRESHOLD
      ? "fresh-offers"
      : "stale-offers",
    matchConfidence >= MATCH_CONFIDENCE_HIGH_THRESHOLD
      ? "match-confidence-high"
      : "match-confidence-limited",
  ];

  if (confidenceScore < VERDICT_CONFIDENCE_THRESHOLD) {
    reasonCodes.push("confidence-too-low");
  }

  return reasonCodes;
}

export function evaluateDeterministicVerdict<T extends MarketOffer>(
  offers: T[],
  args: {
    userPriceTRY: number;
    matchConfidence?: number;
  },
) {
  const now = Date.now();

  if (offers.length === 0) {
    return {
      offersUsed: [] as T[],
      medianTRY: 0,
      bestTRY: 0,
      confidenceScore: 0,
      verdictLabel: "insufficient" as const,
      reasonCodes: ["not-enough-offers", "confidence-too-low"],
      freshestAt: 0,
    };
  }

  const freshestAt = Math.max(...offers.map((offer) => offer.fetchedAt));
  const offersUsed = offers
    .filter(
      (offer) => Math.max(0, now - offer.fetchedAt) <= OFFER_FRESH_WINDOW_MS,
    )
    .sort((left, right) => left.priceTRY - right.priceTRY);
  const medianTRY = getMedian(offersUsed.map((offer) => offer.priceTRY));
  const bestTRY = offersUsed[0]?.priceTRY ?? medianTRY;
  const offerCount = offersUsed.length;
  const uniqueStoreCount = new Set(offersUsed.map((offer) => offer.storeId))
    .size;
  const sourceDiversity = offerCount === 0 ? 0 : uniqueStoreCount / offerCount;
  const recencyScore = getRecencyScore(offersUsed, now);
  const matchConfidence = clamp(args.matchConfidence ?? 1);
  const confidenceScore = getConfidenceScore(
    matchConfidence,
    offerCount,
    uniqueStoreCount,
    recencyScore,
  );

  return {
    offersUsed,
    medianTRY,
    bestTRY,
    confidenceScore,
    verdictLabel: getVerdictLabel(
      args.userPriceTRY,
      medianTRY,
      confidenceScore,
      offerCount,
    ),
    reasonCodes: buildReasonCodes({
      matchConfidence,
      offerCount,
      sourceDiversity,
      recencyScore,
      confidenceScore,
    }),
    freshestAt,
  };
}
