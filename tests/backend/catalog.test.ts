import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  evaluateCatalogPrice,
  explainCatalogVerdict,
  getCatalogOffers,
  searchCatalogProducts,
} from "../../convex/catalog";
import { createCatalogQueryCtx, type CatalogSnapshot } from "../../convex/testing";

function createSeededCatalogSnapshot(): CatalogSnapshot {
  return {
    fxRates: [
      {
        _id: "fx-usd-try",
        baseCurrency: "USD",
        quoteCurrency: "TRY",
        rate: 36.4,
        source: "seed",
        syncedAt: Date.UTC(2026, 2, 17, 15, 45),
        staleAt: Date.UTC(2026, 2, 18, 15, 45),
        createdAt: Date.UTC(2026, 2, 17, 15, 45),
        updatedAt: Date.UTC(2026, 2, 17, 15, 45),
      },
    ],
    products: [
      {
        _id: "product-1",
        slug: "prod-rotband-25kg",
        brand: "Knauf",
        name: "Knauf Rotband Plaster 25kg",
        names: {
          en: "Knauf Rotband Plaster 25kg",
          tr: "Knauf Rotband Siva 25kg",
        },
        category: "construction",
        unitLabel: "25kg",
        medianTRY: 200,
        bestTRY: 190,
        statsComputedAt: Date.UTC(2026, 2, 17, 16, 0),
        createdAt: Date.UTC(2026, 2, 16, 10, 0),
      },
    ],
    stores: [
      {
        _id: "store-1",
        slug: "budget-build",
        name: "Budget Build",
        region: "NCY",
        sourceUrl: "https://example.com/budget-build",
        active: true,
        lastCrawledAt: Date.UTC(2026, 2, 17, 15, 30),
      },
      {
        _id: "store-2",
        slug: "trusted-tools",
        name: "Trusted Tools",
        region: "NCY",
        sourceUrl: "https://example.com/trusted-tools",
        active: true,
        lastCrawledAt: Date.UTC(2026, 2, 17, 14, 45),
      },
      {
        _id: "store-3",
        slug: "warehouse-plus",
        name: "Warehouse Plus",
        region: "NCY",
        sourceUrl: "https://example.com/warehouse-plus",
        active: true,
        lastCrawledAt: Date.UTC(2026, 2, 17, 14, 10),
      },
      {
        _id: "store-4",
        slug: "south-shop",
        name: "South Shop",
        region: "SOUTH",
        sourceUrl: "https://example.com/south-shop",
        active: true,
        lastCrawledAt: Date.UTC(2026, 2, 17, 14, 0),
      },
    ],
    offers: [
      {
        _id: "offer-1",
        productId: "product-1",
        productSlug: "prod-rotband-25kg",
        storeId: "store-1",
        storeSlug: "budget-build",
        priceOriginal: 190,
        currencyOriginal: "TRY",
        priceTRY: 190,
        priceUSD: 190 / 36.4,
        inStock: true,
        fetchedAt: Date.UTC(2026, 2, 17, 15, 0),
      },
      {
        _id: "offer-2",
        productId: "product-1",
        productSlug: "prod-rotband-25kg",
        storeId: "store-2",
        storeSlug: "trusted-tools",
        priceOriginal: 200,
        currencyOriginal: "TRY",
        priceTRY: 200,
        priceUSD: 200 / 36.4,
        inStock: true,
        fetchedAt: Date.UTC(2026, 2, 17, 14, 0),
      },
      {
        _id: "offer-3",
        productId: "product-1",
        productSlug: "prod-rotband-25kg",
        storeId: "store-3",
        storeSlug: "warehouse-plus",
        priceOriginal: 210,
        currencyOriginal: "TRY",
        priceTRY: 210,
        priceUSD: 210 / 36.4,
        inStock: true,
        fetchedAt: Date.UTC(2026, 2, 17, 13, 0),
      },
      {
        _id: "offer-4",
        productId: "product-1",
        productSlug: "prod-rotband-25kg",
        storeId: "store-4",
        storeSlug: "south-shop",
        priceOriginal: 170,
        currencyOriginal: "TRY",
        priceTRY: 170,
        priceUSD: 170 / 36.4,
        inStock: true,
        fetchedAt: Date.UTC(2026, 2, 17, 12, 0),
      },
      {
        _id: "offer-5",
        productId: "product-1",
        productSlug: "prod-rotband-25kg",
        storeId: "store-1",
        storeSlug: "budget-build",
        priceOriginal: 188,
        currencyOriginal: "TRY",
        priceTRY: 188,
        priceUSD: 188 / 36.4,
        inStock: false,
        fetchedAt: Date.UTC(2026, 2, 17, 11, 0),
      },
    ],
  };
}

describe("catalog backend data path", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-17T16:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("falls back to the demo catalog when the database is empty", async () => {
    const ctx = createCatalogQueryCtx({
      fxRates: [],
      products: [],
      stores: [],
      offers: [],
    });

    const matches = await searchCatalogProducts(ctx, {
      text: "rotband",
    });

    expect(matches[0]?.id).toBe("prod-rotband-25kg");
  });

  it("returns sorted in-stock offers scoped to the requested region", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());

    const offers = await getCatalogOffers(ctx, {
      productId: "prod-rotband-25kg",
      region: "NCY",
    });

    expect(offers).toHaveLength(3);
    expect(offers.map((offer) => offer.storeName)).toEqual([
      "Budget Build",
      "Trusted Tools",
      "Warehouse Plus",
    ]);
    expect(offers.every((offer) => offer.inStock)).toBe(true);
    expect(offers.every((offer) => offer.region === "NCY")).toBe(true);
    expect(offers.every((offer) => offer.productSlug === "prod-rotband-25kg")).toBe(true);
    expect(offers.every((offer) => offer.storeSlug.length > 0)).toBe(true);
    expect("isFresh" in offers[0]!).toBe(false);
    expect(offers[0]?.confidence).toBeGreaterThan(0.8);
  });

  it("computes verdicts against the catalog offer median for TRY and USD inputs", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());

    const verdict = await evaluateCatalogPrice(ctx, {
      productId: "prod-rotband-25kg",
      userCurrency: "USD",
      userPrice: 6.1,
    });

    expect(verdict.medianTRY).toBe(200);
    expect(verdict.bestTRY).toBe(190);
    expect(verdict.verdictLabel).toBe("ripoff");
    expect(verdict.userPriceTRY).toBeCloseTo(222.04, 2);
    expect(verdict.deltaPct).toBeCloseTo(0.1102, 3);
    expect(verdict.cheapestOffer?.storeName).toBe("Budget Build");
  });

  it("uses catalog-derived defaults when userPrice is omitted", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());

    const verdict = await evaluateCatalogPrice(ctx, {
      productId: "prod-rotband-25kg",
      userCurrency: "TRY",
    });

    expect(verdict.userPriceTRY).toBe(200);
    expect(verdict.userPriceUSD).toBeCloseTo(200 / 36.4, 4);
  });
  it("builds grounded explanations from the same offer set", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());

    const explanation = await explainCatalogVerdict(ctx, {
      verdictId: "verdict-prod-rotband-25kg",
      question: "Why is this marked high?",
    });

    expect(explanation.citations).toHaveLength(3);
    expect(explanation.answer).toContain("Knauf Rotband Plaster 25kg");
    expect(explanation.answer).toContain("Why is this marked high?");
    expect(explanation.answer).toContain("Budget Build");
  });

  it("generates distinct verdict ids for different observed prices", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());

    const goodVerdict = await evaluateCatalogPrice(ctx, {
      productId: "prod-rotband-25kg",
      userCurrency: "TRY",
      userPrice: 190,
    });
    const ripoffVerdict = await evaluateCatalogPrice(ctx, {
      productId: "prod-rotband-25kg",
      userCurrency: "TRY",
      userPrice: 230,
    });

    expect(goodVerdict.id).not.toBe(ripoffVerdict.id);
  });

  it("localizes explanation copy when a language is provided", async () => {
    const ctx = createCatalogQueryCtx(createSeededCatalogSnapshot());
    const verdict = await evaluateCatalogPrice(ctx, {
      productId: "prod-rotband-25kg",
      userCurrency: "TRY",
      userPrice: 230,
    });

    const explanation = await explainCatalogVerdict(ctx, {
      verdictId: verdict.id,
      language: "tr",
    });

    expect(explanation.answer).toContain("Knauf Rotband Siva 25kg");
    expect(explanation.answer).toContain("isaretlendi");
    expect(explanation.answer).toContain("magazalardan geliyor");
  });
});
