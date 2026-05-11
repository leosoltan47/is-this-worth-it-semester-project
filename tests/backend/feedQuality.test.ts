import { describe, expect, it } from "vitest";

import { demoProducts, getDemoSeedSnapshot } from "../../convex/demoData";
import { assertFeedQuality, evaluateFeedQuality } from "../../convex/feedQuality";

describe("feed quality checks", () => {
  const snapshot = getDemoSeedSnapshot();
  const syntheticNow =
    Math.max(
      ...snapshot.stores.map((store) => store.lastCrawledAt ?? 0),
      ...snapshot.offers.map((offer) => offer.fetchedAt),
    ) +
    8 * 24 * 3_600_000;

  it("accepts the seeded demo feed snapshot", () => {
    const summary = assertFeedQuality({
      products: demoProducts,
      stores: snapshot.stores,
      offers: snapshot.offers,
    });

    expect(summary.issues).toEqual([]);
    expect(summary.activeStoreCount).toBe(snapshot.stores.length);
    expect(summary.productsBelowOfferFloor).toEqual([]);
  });

  it("flags stale feeds, duplicate offers, broken references, and thin coverage", () => {
    const summary = evaluateFeedQuality(
      {
        products: demoProducts,
        stores: snapshot.stores.map((store, index) =>
          index === 0
            ? {
                ...store,
                lastCrawledAt: syntheticNow - 14 * 24 * 3_600_000,
              }
            : store,
        ),
        offers: [
          ...snapshot.offers.filter((offer) => offer.productId !== "prod-bosch-bit"),
          {
            ...snapshot.offers[0],
            id: "offer-duplicate",
          },
          {
            ...snapshot.offers[1],
            id: "offer-bad-ref",
            storeId: "missing-store",
          },
        ],
      },
      {
        now: syntheticNow,
      },
    );

    expect(summary.staleStoreCount).toBeGreaterThan(0);
    expect(summary.staleOfferCount).toBeGreaterThan(0);
    expect(summary.duplicateOfferCount).toBe(1);
    expect(summary.unknownStoreRefs).toBe(1);
    expect(summary.productsBelowOfferFloor).toContain("prod-bosch-bit");
    expect(summary.issues.length).toBeGreaterThan(0);
  });
});
