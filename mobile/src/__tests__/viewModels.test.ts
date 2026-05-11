import { toVerdictSummary } from "../backend/viewModels";
import type { Offer, PriceVerdict } from "../backend/types";
import { formatDateTime } from "../utils/format";

const fx = {
  baseCurrency: "USD" as const,
  quoteCurrency: "TRY" as const,
  rate: 36.4,
  syncedAt: Date.parse("2026-03-18T09:00:00.000Z"),
  staleAt: Date.parse("2026-03-19T09:00:00.000Z"),
  isStale: false,
  source: "test",
};

describe("toVerdictSummary", () => {
  it("uses a store-like fallback instead of the product name", () => {
    const verdict: PriceVerdict = {
      id: "verdict-prod-rotband-25kg",
      productId: "prod-rotband-25kg",
      productName: "Knauf Rotband Plaster 25kg",
      medianTRY: 200,
      bestTRY: 190,
      verdictLabel: "good",
      confidenceScore: 0.91,
      reasonCodes: ["fresh-offers"],
      computedAt: Date.parse("2026-03-18T16:18:00.000Z"),
      userCurrency: "TRY",
      userPriceTRY: 190,
      userPriceUSD: 5.2,
      deltaTRY: -10,
      deltaPct: -0.05,
      freshOfferCount: 1,
      staleOfferCount: 0,
      latestOfferFetchedAt: Date.parse("2026-03-18T15:18:00.000Z"),
      latestFreshOfferFetchedAt: Date.parse("2026-03-18T15:18:00.000Z"),
      marketFreshness: "fresh",
      fx,
    };

    const offers: Offer[] = [
      {
        id: "offer-1",
        productId: "prod-rotband-25kg",
        storeId: "sah-yapi",
        storeName: "Sah Yapi Market",
        sourceUrl: "https://example.com/sah-yapi/rotband",
        region: "NCY",
        priceOriginal: 190,
        currencyOriginal: "TRY",
        priceTRY: 190,
        priceUSD: 5.2,
        inStock: true,
        fetchedAt: Date.parse("2026-03-18T15:18:00.000Z"),
        confidence: 0.94,
        freshnessStatus: "fresh",
        isFresh: true,
        isStale: false,
        staleAt: Date.parse("2026-03-19T15:18:00.000Z"),
        expiresAt: Date.parse("2026-03-25T15:18:00.000Z"),
      },
    ];

    expect(toVerdictSummary(verdict, offers, "en").store).toBe(
      "Sah Yapi Market",
    );
  });

  it("derives freshness and recent offers from fetch recency instead of cheapest-price order", () => {
    const verdict: PriceVerdict = {
      id: "verdict-prod-rotband-25kg",
      productId: "prod-rotband-25kg",
      productName: "Knauf Rotband Plaster 25kg",
      medianTRY: 200,
      bestTRY: 190,
      verdictLabel: "good",
      confidenceScore: 0.91,
      reasonCodes: ["fresh-offers"],
      computedAt: Date.parse("2026-03-18T16:18:00.000Z"),
      userCurrency: "TRY",
      userPriceTRY: 190,
      userPriceUSD: 5.2,
      deltaTRY: -10,
      deltaPct: -0.05,
      freshOfferCount: 2,
      staleOfferCount: 1,
      latestOfferFetchedAt: Date.parse("2026-03-17T14:00:00.000Z"),
      latestFreshOfferFetchedAt: Date.parse("2026-03-17T14:00:00.000Z"),
      marketFreshness: "fresh",
      fx,
    };

    const offers: Offer[] = [
      {
        id: "offer-1",
        productId: "prod-rotband-25kg",
        storeId: "cheap-old",
        storeName: "Cheap Old Offer",
        sourceUrl: "https://example.com/old",
        region: "NCY",
        priceOriginal: 190,
        currencyOriginal: "TRY",
        priceTRY: 190,
        priceUSD: 5.2,
        inStock: true,
        fetchedAt: Date.parse("2026-03-17T09:30:00.000Z"),
        confidence: 0.94,
        freshnessStatus: "fresh",
        isFresh: true,
        isStale: false,
        staleAt: Date.parse("2026-03-18T09:30:00.000Z"),
        expiresAt: Date.parse("2026-03-24T09:30:00.000Z"),
      },
      {
        id: "offer-2",
        productId: "prod-rotband-25kg",
        storeId: "latest-mid",
        storeName: "Latest Mid Offer",
        sourceUrl: "https://example.com/latest",
        region: "NCY",
        priceOriginal: 206,
        currencyOriginal: "TRY",
        priceTRY: 206,
        priceUSD: 5.6,
        inStock: true,
        fetchedAt: Date.parse("2026-03-17T14:00:00.000Z"),
        confidence: 0.92,
        freshnessStatus: "fresh",
        isFresh: true,
        isStale: false,
        staleAt: Date.parse("2026-03-18T14:00:00.000Z"),
        expiresAt: Date.parse("2026-03-24T14:00:00.000Z"),
      },
      {
        id: "offer-3",
        productId: "prod-rotband-25kg",
        storeId: "expensive-older",
        storeName: "Expensive Older Offer",
        sourceUrl: "https://example.com/older",
        region: "NCY",
        priceOriginal: 212,
        currencyOriginal: "TRY",
        priceTRY: 212,
        priceUSD: 5.8,
        inStock: true,
        fetchedAt: Date.parse("2026-03-16T16:45:00.000Z"),
        confidence: 0.88,
        freshnessStatus: "stale",
        isFresh: false,
        isStale: true,
        staleAt: Date.parse("2026-03-17T16:45:00.000Z"),
        expiresAt: Date.parse("2026-03-23T16:45:00.000Z"),
      },
    ];

    const summary = toVerdictSummary(verdict, offers, "en");

    expect(summary.freshness).toContain("Mar 17");
    expect(summary.freshness).toContain(
      formatDateTime(offers[1].fetchedAt, "en"),
    );
    expect(summary.recentOffers[0]?.store).toBe("Latest Mid Offer");
    expect(summary.recentOffers[1]?.store).toBe("Cheap Old Offer");
    expect(summary.recentOffers[2]?.store).toBe("Expensive Older Offer");
    expect(summary.recentOffers[2]?.capturedAt).toContain("Stale");
  });

  it("renders USD market values and stale-only freshness copy when no fresh offers remain", () => {
    const verdict: PriceVerdict = {
      id: "verdict-prod-rotband-25kg",
      productId: "prod-rotband-25kg",
      productName: "Knauf Rotband Plaster 25kg",
      medianTRY: 200,
      bestTRY: 200,
      verdictLabel: "insufficient",
      confidenceScore: 0.42,
      reasonCodes: ["offer-count-thin", "stale-offers"],
      computedAt: Date.parse("2026-03-18T16:18:00.000Z"),
      userCurrency: "USD",
      userPriceTRY: 190,
      userPriceUSD: 190 / fx.rate,
      deltaTRY: -10,
      deltaPct: -0.05,
      freshOfferCount: 0,
      staleOfferCount: 1,
      latestOfferFetchedAt: Date.parse("2026-03-16T16:45:00.000Z"),
      marketFreshness: "stale",
      fx,
    };

    const offers: Offer[] = [
      {
        id: "offer-1",
        productId: "prod-rotband-25kg",
        storeId: "stale-only",
        storeName: "Stale Only Offer",
        sourceUrl: "https://example.com/stale",
        region: "NCY",
        priceOriginal: 212,
        currencyOriginal: "TRY",
        priceTRY: 212,
        priceUSD: 212 / fx.rate,
        inStock: true,
        fetchedAt: Date.parse("2026-03-16T16:45:00.000Z"),
        confidence: 0.4,
        freshnessStatus: "stale",
        isFresh: false,
        isStale: true,
        staleAt: Date.parse("2026-03-17T16:45:00.000Z"),
        expiresAt: Date.parse("2026-03-23T16:45:00.000Z"),
      },
    ];

    const summary = toVerdictSummary(verdict, offers, "en");

    expect(summary.total).toContain("$");
    expect(summary.breakdown[0]?.average).toContain("$");
    expect(summary.freshness).toContain("Only stale offers");
    expect(summary.freshness).toContain(formatDateTime(fx.syncedAt, "en"));
  });
});
