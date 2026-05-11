import assert from "node:assert/strict";
import test from "node:test";

import { recomputeTouchedProductsSequentially } from "../productStatsRecompute";

async function waitForNextTurn() {
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
}

test("recomputeTouchedProductsSequentially dedupes product ids and runs one recompute at a time", async () => {
  const lifecycle: string[] = [];
  const completions: Array<() => void> = [];
  let activeRecomputes = 0;
  let maxActiveRecomputes = 0;

  const recomputePromise = recomputeTouchedProductsSequentially(
    ["product-1", "product-1", "product-2"],
    async (productId) => {
      activeRecomputes += 1;
      maxActiveRecomputes = Math.max(maxActiveRecomputes, activeRecomputes);
      lifecycle.push(`start:${productId}`);

      await new Promise<void>((resolve) => {
        completions.push(() => {
          lifecycle.push(`end:${productId}`);
          activeRecomputes -= 1;
          resolve();
        });
      });
    },
  );

  await waitForNextTurn();
  assert.deepEqual(lifecycle, ["start:product-1"]);
  assert.equal(completions.length, 1);

  completions.shift()!();

  await waitForNextTurn();
  assert.deepEqual(lifecycle, ["start:product-1", "end:product-1", "start:product-2"]);
  assert.equal(completions.length, 1);

  completions.shift()!();

  await recomputePromise;

  assert.equal(maxActiveRecomputes, 1);
  assert.deepEqual(lifecycle, [
    "start:product-1",
    "end:product-1",
    "start:product-2",
    "end:product-2",
  ]);
});
