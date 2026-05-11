import { performance } from "node:perf_hooks";

import {
  evaluateCatalogPrice,
  explainCatalogVerdict,
  getCatalogOffers,
  searchCatalogProducts,
} from "../convex/catalog";
import { createCatalogQueryCtx, createSyntheticCatalogSnapshot } from "../convex/testing";

type BenchmarkResult = {
  name: string;
  averageMs: number;
  p95Ms: number;
  budgetMs: number;
};

async function benchmark(
  name: string,
  budgetMs: number,
  iterations: number,
  run: () => Promise<unknown>,
): Promise<BenchmarkResult> {
  for (let index = 0; index < 5; index += 1) {
    await run();
  }

  const samples: number[] = [];

  for (let index = 0; index < iterations; index += 1) {
    const startedAt = performance.now();
    await run();
    samples.push(performance.now() - startedAt);
  }

  const sorted = [...samples].sort((left, right) => left - right);
  const p95Index = Math.max(0, Math.ceil(sorted.length * 0.95) - 1);
  const p95Ms = sorted[p95Index] ?? 0;
  const averageMs = samples.reduce((sum, sample) => sum + sample, 0) / samples.length;

  if (p95Ms > budgetMs) {
    throw new Error(`${name} exceeded budget: p95 ${p95Ms.toFixed(2)}ms > ${budgetMs.toFixed(2)}ms`);
  }

  return {
    name,
    averageMs,
    p95Ms,
    budgetMs,
  };
}

async function main() {
  const snapshot = createSyntheticCatalogSnapshot({
    productCount: 2_500,
    storeCount: 12,
    offersPerProduct: 4,
  });
  const ctx = createCatalogQueryCtx(snapshot);
  const queryText = "Construction Product 125";
  const targetProductId = snapshot.products[1_249]?.slug ?? snapshot.products[0]?.slug;

  if (!targetProductId) {
    throw new Error("Synthetic catalog generation failed.");
  }

  const results = await Promise.all([
    benchmark("catalog search", 25, 40, async () => {
      await searchCatalogProducts(ctx, {
        text: queryText,
        category: "construction",
      });
    }),
    benchmark("offer lookup", 10, 75, async () => {
      await getCatalogOffers(ctx, {
        productId: targetProductId,
        region: "NCY",
      });
    }),
    benchmark("price evaluation", 15, 75, async () => {
      await evaluateCatalogPrice(ctx, {
        productId: targetProductId,
        userCurrency: "TRY",
        userPrice: 240,
      });
    }),
    benchmark("verdict explanation", 20, 40, async () => {
      await explainCatalogVerdict(ctx, {
        verdictId: `verdict-${targetProductId}`,
        question: "Why this verdict?",
      });
    }),
  ]);

  console.log("Backend performance checks passed.");
  console.table(
    results.map((result) => ({
      operation: result.name,
      averageMs: Number(result.averageMs.toFixed(2)),
      p95Ms: Number(result.p95Ms.toFixed(2)),
      budgetMs: result.budgetMs,
    })),
  );
}

void main();
