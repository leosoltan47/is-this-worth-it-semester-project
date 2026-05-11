import type { QueryCtx } from "./convexCompat";

export type CatalogProductDoc = {
  _id: string;
  slug: string;
  brand: string;
  name: string;
  names: Record<string, string>;
  category: string;
  unitLabel?: string;
  medianTRY: number;
  bestTRY: number;
  statsComputedAt: number;
  createdAt: number;
};

export type CatalogStoreDoc = {
  _id: string;
  slug: string;
  name: string;
  region: string;
  sourceUrl?: string;
  active: boolean;
  lastCrawledAt?: number;
};

export type CatalogOfferDoc = {
  _id: string;
  productId: string;
  productSlug: string;
  storeId: string;
  storeSlug: string;
  priceOriginal: number;
  currencyOriginal: "TRY" | "USD";
  priceTRY: number;
  priceUSD: number;
  inStock?: boolean;
  fetchedAt: number;
};

export type FxRateDoc = {
  _id: string;
  baseCurrency: "TRY" | "USD";
  quoteCurrency: "TRY" | "USD";
  rate: number;
  source: string;
  syncedAt: number;
  staleAt: number;
  createdAt: number;
  updatedAt: number;
};

export type CatalogSnapshot = {
  fxRates: FxRateDoc[];
  products: CatalogProductDoc[];
  stores: CatalogStoreDoc[];
  offers: CatalogOfferDoc[];
};

type TableName = keyof CatalogSnapshot;
type EqFilter = Array<{
  field: string;
  value: unknown;
}>;

function createQueryResult<T extends Record<string, unknown>>(rows: T[]) {
  return {
    async collect() {
      return [...rows];
    },
    async unique() {
      return rows[0] ?? null;
    },
    withIndex(
      _indexName: string,
      selector: (builder: { eq(field: string, value: unknown): EqFilter }) => EqFilter,
    ) {
      const filter = selector({
        eq(field: string, value: unknown) {
          const filters: EqFilter = [{ field, value }];

          return Object.assign(filters, {
            eq(nextField: string, nextValue: unknown) {
              filters.push({ field: nextField, value: nextValue });
              return filters;
            },
          });
        },
      });

      return createQueryResult(
        rows.filter((row) => filter.every((entry) => row[entry.field] === entry.value)),
      );
    },
  };
}

export function createCatalogQueryCtx(snapshot: CatalogSnapshot): QueryCtx {
  const docsById = new Map<string, Record<string, unknown>>();

  for (const tableName of Object.keys(snapshot) as TableName[]) {
    for (const row of snapshot[tableName]) {
      docsById.set(String(row._id), row);
    }
  }

  return {
    db: {
      query(tableName: TableName) {
        return createQueryResult(snapshot[tableName] as Record<string, unknown>[]);
      },
      async get(id: string) {
        return docsById.get(String(id)) ?? null;
      },
    },
  } as unknown as QueryCtx;
}

export function createSyntheticCatalogSnapshot(options: {
  productCount: number;
  storeCount?: number;
  offersPerProduct?: number;
  now?: number;
}): CatalogSnapshot {
  const now = options.now ?? Date.now();
  const storeCount = options.storeCount ?? 12;
  const offersPerProduct = options.offersPerProduct ?? 4;
  const stores: CatalogStoreDoc[] = Array.from({ length: storeCount }, (_, index) => ({
    _id: `store-${index + 1}`,
    slug: `store-${index + 1}`,
    name: `Store ${index + 1}`,
    region: "NCY",
    sourceUrl: `https://example.com/store-${index + 1}`,
    active: true,
    lastCrawledAt: now - index * 900_000,
  }));
  const products: CatalogProductDoc[] = [];
  const offers: CatalogOfferDoc[] = [];

  for (let productIndex = 0; productIndex < options.productCount; productIndex += 1) {
    const slug = `prod-${productIndex + 1}`;
    const basePrice = 150 + productIndex * 0.75;
    const offerPrices = Array.from({ length: offersPerProduct }, (_, offerIndex) =>
      Number((basePrice + offerIndex * 4.5).toFixed(2)),
    );
    const middle = Math.floor(offerPrices.length / 2);
    const medianTRY =
      offerPrices.length % 2 === 0
        ? (offerPrices[middle - 1] + offerPrices[middle]) / 2
        : offerPrices[middle];

    products.push({
      _id: `product-${productIndex + 1}`,
      slug,
      brand: `Brand ${productIndex % 50}`,
      name: `Construction Product ${productIndex + 1}`,
      names: {
        en: `Construction Product ${productIndex + 1}`,
      },
      category: "construction",
      unitLabel: "25kg",
      medianTRY,
      bestTRY: offerPrices[0] ?? medianTRY,
      statsComputedAt: now,
      createdAt: now - 86_400_000,
    });

    for (let offerIndex = 0; offerIndex < offersPerProduct; offerIndex += 1) {
      const store = stores[(productIndex + offerIndex) % stores.length];
      const priceTRY = offerPrices[offerIndex] ?? basePrice;

      offers.push({
        _id: `offer-${productIndex + 1}-${offerIndex + 1}`,
        productId: `product-${productIndex + 1}`,
        productSlug: slug,
        storeId: store?._id ?? "store-1",
        storeSlug: store?.slug ?? "store-1",
        priceOriginal: priceTRY,
        currencyOriginal: "TRY",
        priceTRY,
        priceUSD: Number((priceTRY / 36.4).toFixed(4)),
        inStock: true,
        fetchedAt: now - offerIndex * 3_600_000,
      });
    }
  }

  return {
    fxRates: [
      {
        _id: "fx-usd-try",
        baseCurrency: "USD",
        quoteCurrency: "TRY",
        rate: 36.4,
        source: "synthetic",
        syncedAt: now,
        staleAt: now + 86_400_000,
        createdAt: now,
        updatedAt: now,
      },
    ],
    products,
    stores,
    offers,
  };
}
