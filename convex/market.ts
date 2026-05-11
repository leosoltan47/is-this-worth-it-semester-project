export const ONE_HOUR_MS = 3_600_000;
export const ONE_DAY_MS = 24 * ONE_HOUR_MS;
export const OFFER_FRESH_WINDOW_MS = ONE_DAY_MS;
export const OFFER_MAX_AGE_MS = 7 * ONE_DAY_MS;
export const FX_MAX_AGE_MS = ONE_DAY_MS;

export type CurrencyCode = "TRY" | "USD";
export type FreshnessStatus = "fresh" | "stale" | "expired";

export type FxSnapshot = {
  baseCurrency: "USD";
  quoteCurrency: "TRY";
  rate: number;
  syncedAt: number;
  staleAt: number;
  isStale: boolean;
  source: string;
};

export function buildFxSnapshot(
  rate: number,
  syncedAt: number,
  source = "seed",
  now = Date.now(),
): FxSnapshot {
  return {
    baseCurrency: "USD",
    quoteCurrency: "TRY",
    rate,
    syncedAt,
    staleAt: syncedAt + FX_MAX_AGE_MS,
    isStale: now > syncedAt + FX_MAX_AGE_MS,
    source,
  };
}

export function convertPrice(
  value: number,
  fromCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  fx: FxSnapshot,
) {
  if (fromCurrency === targetCurrency) {
    return value;
  }

  if (fromCurrency === "USD" && targetCurrency === "TRY") {
    return value * fx.rate;
  }

  return value / fx.rate;
}

export function getOfferFreshnessStatus(
  fetchedAt: number,
  now = Date.now(),
): FreshnessStatus {
  const ageMs = Math.max(0, now - fetchedAt);

  if (ageMs > OFFER_MAX_AGE_MS) {
    return "expired";
  }

  if (ageMs > OFFER_FRESH_WINDOW_MS) {
    return "stale";
  }

  return "fresh";
}

export function getOfferConfidence(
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
      ? 1 - (ageMs / OFFER_FRESH_WINDOW_MS) * 0.15
      : Math.max(
          0.25,
          0.85 -
            ((ageMs - OFFER_FRESH_WINDOW_MS) /
              Math.max(1, OFFER_MAX_AGE_MS - OFFER_FRESH_WINDOW_MS)) *
              0.6,
        );
  const priceSpreadPenalty =
    bestTRY === 0
      ? 0
      : Math.min(0.15, Math.max(0, (priceTRY - bestTRY) / bestTRY));

  return Number(Math.max(0, freshnessScore - priceSpreadPenalty).toFixed(2));
}

export function sortOffersByFreshnessThenPrice<
  T extends {
    freshnessStatus: FreshnessStatus;
    priceTRY: number;
    fetchedAt: number;
  },
>(offers: T[]) {
  return [...offers].sort((left, right) => {
    const leftIsFresh = left.freshnessStatus === "fresh";
    const rightIsFresh = right.freshnessStatus === "fresh";

    if (leftIsFresh !== rightIsFresh) {
      return leftIsFresh ? -1 : 1;
    }

    if (left.priceTRY !== right.priceTRY) {
      return left.priceTRY - right.priceTRY;
    }

    return right.fetchedAt - left.fetchedAt;
  });
}
