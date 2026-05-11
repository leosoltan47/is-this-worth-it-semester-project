import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { demoProducts, getDemoOffers, getDemoSeedSnapshot } from "../../convex/demoData";
import { runDemoCatalogSeed } from "../../convex/seedHelpers";
import { listRecentVerdicts } from "../../convex/verdictHelpers";

type TableName =
  | "fxRates"
  | "products"
  | "stores"
  | "offers"
  | "verdicts"
  | "scanHistory";

type TableRow = Record<string, any> & { _id: string };
type TestTables = Record<TableName, TableRow[]>;
type QueryLog = {
  collectCalls: number;
  indexes: string[];
  orders: Array<"asc" | "desc">;
  takeArgs: number[];
};

const tableNames: TableName[] = [
  "fxRates",
  "products",
  "stores",
  "offers",
  "verdicts",
  "scanHistory",
];

function createEmptyTables(): TestTables {
  return {
    fxRates: [],
    products: [],
    stores: [],
    offers: [],
    verdicts: [],
    scanHistory: [],
  };
}

function createQueryLog(): Record<TableName, QueryLog> {
  return {
    fxRates: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
    products: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
    stores: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
    offers: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
    verdicts: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
    scanHistory: { collectCalls: 0, indexes: [], orders: [], takeArgs: [] },
  };
}

function cloneRows(rows: Record<string, any>[] = []) {
  return rows.map((row) => ({ ...row }));
}

function getIndexSortField(tableName: TableName, indexName?: string) {
  if (tableName === "verdicts" && indexName === "by_computedAt") {
    return "computedAt";
  }

  return undefined;
}

function createEqFilter(
  selector?: (builder: {
    eq(field: string, value: unknown): unknown;
  }) => unknown,
) {
  if (!selector) {
    return [] as Array<{ field: string; value: unknown }>;
  }

  const filters: Array<{ field: string; value: unknown }> = [];
  const chain = {
    eq(field: string, value: unknown) {
      filters.push({ field, value });
      return chain;
    },
  };

  selector(chain);

  return filters;
}

function createTestCtx(initial?: Partial<Record<TableName, Record<string, any>[]>>) {
  const tables = createEmptyTables();
  const queryLog = createQueryLog();
  const rowsById = new Map<string, TableRow>();
  const idCounters = new Map<TableName, number>();

  for (const tableName of tableNames) {
    tables[tableName] = cloneRows(initial?.[tableName]).map((row, index) => {
      const _id = String(row._id ?? `${tableName}-${index + 1}`);
      const clonedRow = {
        ...row,
        _id,
      };

      rowsById.set(_id, clonedRow);
      return clonedRow;
    });
    idCounters.set(tableName, tables[tableName].length);
  }

  const db = {
    query(tableName: TableName) {
      const buildQuery = (
        currentRows: TableRow[],
        indexName?: string,
      ) => ({
        async collect() {
          queryLog[tableName].collectCalls += 1;
          return currentRows.map((row) => ({ ...row }));
        },
        withIndex(
          nextIndexName: string,
          selector?: (builder: {
            eq(field: string, value: unknown): unknown;
          }) => unknown,
        ) {
          queryLog[tableName].indexes.push(nextIndexName);
          const filters = createEqFilter(selector);

          return buildQuery(
            currentRows.filter((row) =>
              filters.every((filter) => row[filter.field] === filter.value),
            ),
            nextIndexName,
          );
        },
        order(direction: "asc" | "desc") {
          queryLog[tableName].orders.push(direction);
          const sortField = getIndexSortField(tableName, indexName);

          if (!sortField) {
            return buildQuery([...currentRows], indexName);
          }

          const sortedRows = [...currentRows].sort((left, right) => {
            const leftValue = Number(left[sortField] ?? 0);
            const rightValue = Number(right[sortField] ?? 0);

            return direction === "desc"
              ? rightValue - leftValue
              : leftValue - rightValue;
          });

          return buildQuery(sortedRows, indexName);
        },
        async take(limit: number) {
          queryLog[tableName].takeArgs.push(limit);
          return currentRows.slice(0, limit).map((row) => ({ ...row }));
        },
        async unique() {
          return currentRows[0] ? { ...currentRows[0] } : null;
        },
      });

      return buildQuery(tables[tableName]);
    },
    async insert(tableName: TableName, value: Record<string, unknown>) {
      const nextId = (idCounters.get(tableName) ?? 0) + 1;
      idCounters.set(tableName, nextId);
      const row = {
        ...value,
        _id: `${tableName}-${nextId}`,
      } as TableRow;

      tables[tableName].push(row);
      rowsById.set(row._id, row);

      return row._id;
    },
    async patch(id: string, value: Record<string, unknown>) {
      const row = rowsById.get(id);

      if (!row) {
        throw new Error(`Unknown row ${id}`);
      }

      Object.assign(row, value);
    },
  };

  return {
    ctx: {
      db,
    } as any,
    queryLog,
    tables,
  };
}

describe("demo data, seed, and recent verdict helpers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps demo offer freshness stable across long process uptimes", () => {
    const firstNow = Date.UTC(2026, 2, 28, 10, 0, 0);
    const secondNow = firstNow + 30 * 24 * 60 * 60 * 1000;

    vi.setSystemTime(firstNow);
    const firstOffers = getDemoOffers({
      productId: "prod-rotband-25kg",
      region: "NCY",
    });

    vi.setSystemTime(secondNow);
    const secondOffers = getDemoOffers({
      productId: "prod-rotband-25kg",
      region: "NCY",
    });

    expect(firstOffers).toHaveLength(3);
    expect(secondOffers).toHaveLength(3);
    expect(secondOffers.map((offer) => offer.freshnessStatus)).toEqual(
      firstOffers.map((offer) => offer.freshnessStatus),
    );
    expect(secondOffers.map((offer) => offer.id)).toEqual(
      firstOffers.map((offer) => offer.id),
    );
    expect(secondOffers[0]?.fetchedAt).toBe(
      (firstOffers[0]?.fetchedAt ?? 0) + secondNow - firstNow,
    );
  });

  it("uses the computedAt index and take limit for recent verdicts", async () => {
    const { ctx, queryLog } = createTestCtx({
      verdicts: [
        {
          _id: "verdict-a",
          publicId: "verdict-a",
          productSlug: "prod-a",
          productName: "A",
          medianTRY: 100,
          bestTRY: 90,
          verdictLabel: "good",
          confidenceScore: 0.9,
          reasonCodes: ["best-price"],
          computedAt: 100,
          userCurrency: "TRY",
          userPriceTRY: 90,
          userPriceUSD: 2.5,
          deltaTRY: -10,
          deltaPct: -0.1,
          freshOfferCount: 1,
          staleOfferCount: 0,
          marketFreshness: "fresh",
          fxRate: 36.4,
          fxSyncedAt: 50,
          fxSource: "seed",
        },
        {
          _id: "verdict-b",
          publicId: "verdict-b",
          productSlug: "prod-b",
          productName: "B",
          medianTRY: 110,
          bestTRY: 100,
          verdictLabel: "average",
          confidenceScore: 0.8,
          reasonCodes: ["median-match"],
          computedAt: 300,
          userCurrency: "TRY",
          userPriceTRY: 110,
          userPriceUSD: 3,
          deltaTRY: 0,
          deltaPct: 0,
          freshOfferCount: 2,
          staleOfferCount: 0,
          marketFreshness: "fresh",
          fxRate: 36.4,
          fxSyncedAt: 60,
          fxSource: "seed",
        },
        {
          _id: "verdict-c",
          publicId: "verdict-c",
          productSlug: "prod-c",
          productName: "C",
          medianTRY: 120,
          bestTRY: 110,
          verdictLabel: "ripoff",
          confidenceScore: 0.7,
          reasonCodes: ["above-market"],
          computedAt: 200,
          userCurrency: "TRY",
          userPriceTRY: 135,
          userPriceUSD: 3.7,
          deltaTRY: 15,
          deltaPct: 0.125,
          freshOfferCount: 1,
          staleOfferCount: 1,
          marketFreshness: "stale",
          fxRate: 36.4,
          fxSyncedAt: 70,
          fxSource: "seed",
        },
      ],
    });

    const verdicts = await listRecentVerdicts(ctx, { limit: 2 });

    expect(verdicts.map((verdict) => verdict.id)).toEqual([
      "verdict-b",
      "verdict-c",
    ]);
    expect(queryLog.verdicts.indexes).toContain("by_computedAt");
    expect(queryLog.verdicts.orders).toEqual(["desc"]);
    expect(queryLog.verdicts.takeArgs).toEqual([2]);
    expect(queryLog.verdicts.collectCalls).toBe(0);
  });

  it("updates seeded demo rows on rerun instead of growing the tables", async () => {
    const { ctx, tables } = createTestCtx();
    const firstNow = Date.UTC(2026, 2, 28, 12, 0, 0);
    const secondNow = firstNow + 10 * 24 * 60 * 60 * 1000;

    vi.setSystemTime(firstNow);
    const firstRun = await runDemoCatalogSeed(ctx, firstNow);

    vi.setSystemTime(secondNow);
    const secondRun = await runDemoCatalogSeed(ctx, secondNow);
    const secondSnapshot = getDemoSeedSnapshot(secondNow);

    expect(firstRun.insertedCounts).toEqual({
      fxRates: 1,
      products: demoProducts.length,
      stores: secondSnapshot.stores.length,
      offers: secondSnapshot.offers.length,
      verdicts: demoProducts.length,
      history: secondSnapshot.history.length,
    });
    expect(secondRun.inserted).toBe(false);
    expect(secondRun.updated).toBe(true);
    expect(secondRun.insertedCounts).toEqual({
      fxRates: 0,
      products: 0,
      stores: 0,
      offers: 0,
      verdicts: 0,
      history: 0,
    });
    expect(secondRun.updatedCounts).toEqual({
      fxRates: 1,
      products: demoProducts.length,
      stores: secondSnapshot.stores.length,
      offers: secondSnapshot.offers.length,
      verdicts: demoProducts.length,
      history: secondSnapshot.history.length,
    });
    expect(secondRun.products).toBe(demoProducts.length);
    expect(secondRun.stores).toBe(secondSnapshot.stores.length);
    expect(secondRun.offers).toBe(secondSnapshot.offers.length);
    expect(secondRun.verdicts).toBe(demoProducts.length);
    expect(secondRun.history).toBe(secondSnapshot.history.length);

    const rotbandOffer = tables.offers.find(
      (offer) =>
        offer.productSlug === "prod-rotband-25kg" &&
        offer.storeSlug === "sah-yapi",
    );
    const rotbandVerdict = tables.verdicts.find(
      (verdict) => verdict.publicId === "verdict-prod-rotband-25kg",
    );
    const rotbandHistory = tables.scanHistory.find(
      (entry) => entry.verdictId === "verdict-prod-rotband-25kg",
    );

    expect(rotbandOffer?.fetchedAt).toBe(
      secondSnapshot.offers.find((offer) => offer.id === "offer-1")?.fetchedAt,
    );
    expect(rotbandOffer?.updatedAt).toBe(secondNow);
    expect(rotbandVerdict?.computedAt).toBe(secondNow);
    expect(rotbandHistory?.createdAt).toBe(
      secondSnapshot.history.find(
        (entry) => entry.verdictId === "verdict-prod-rotband-25kg",
      )?.createdAt,
    );
  });
});
