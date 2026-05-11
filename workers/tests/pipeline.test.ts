import assert from "node:assert/strict";
import test from "node:test";

import { demoSnapshot } from "../src/demoSnapshot.js";
import { runIngestionBatch, runSourceIngestion } from "../src/pipeline.js";

const htmlPayload = `
  <section>
    <article class="product-card" data-sku="ileli-rotband">
      <a href="/rotband">Knauf Rotband Plaster 25kg</a>
      <span class="price">194 TRY</span>
    </article>
    <article class="product-card" data-sku="ileli-rotband">
      <a href="/rotband">Knauf Rotband Plaster 25kg</a>
      <span class="price">194 TRY</span>
    </article>
    <article class="product-card" data-sku="ileli-flex">
      <a href="/flex">Weber Flex Tile Adhesive 25kg</a>
      <span class="price">318 TRY</span>
    </article>
  </section>
`;

test("ingests html catalogs, matches products, and deduplicates repeated cards", async () => {
  const source = demoSnapshot.sources.find((entry) => entry.slug === "ileli-html");

  assert.ok(source);

  const fetchImpl: typeof fetch = async () =>
    new Response(htmlPayload, {
      status: 200,
      headers: {
        "content-type": "text/html",
      },
    });

  const result = await runSourceIngestion(demoSnapshot, source, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 8, 0),
  });

  assert.equal(result.status, "success");
  assert.equal(result.mode, "crawl");
  assert.equal(result.fetchedCount, 3);
  assert.equal(result.dedupedCount, 2);
  assert.equal(result.matchedOffers.length, 2);
  assert.equal(result.reviewItems.length, 0);
});

test("falls back to manual feeds when crawl fails", async () => {
  const source = demoSnapshot.sources.find((entry) => entry.slug === "yapi-depo-html");

  assert.ok(source);

  const fetchImpl: typeof fetch = async () => {
    throw new Error("HTTP 403");
  };

  const result = await runSourceIngestion(demoSnapshot, source, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 9, 0),
  });

  assert.equal(result.status, "partial");
  assert.equal(result.mode, "manualFallback");
  assert.equal(result.matchedOffers.length, 2);
  assert.equal(result.reviewItems.length, 0);
  assert.equal(result.warnings.length, 1);
});

test("routes low-confidence matches to review queue", async () => {
  const source = demoSnapshot.sources.find((entry) => entry.slug === "ileli-html");

  assert.ok(source);

  const fetchImpl: typeof fetch = async () =>
    new Response(
      `
      <article class="product-card" data-sku="mystery-item">
        <a href="/mystery">Unknown Premium Compound 11kg</a>
        <span class="price">87 TRY</span>
      </article>
      `,
      {
        status: 200,
        headers: {
          "content-type": "text/html",
        },
      },
    );

  const result = await runSourceIngestion(demoSnapshot, source, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 10, 0),
  });

  assert.equal(result.matchedOffers.length, 0);
  assert.equal(result.reviewItems.length, 1);
  assert.equal(result.reviewItems[0]?.reason, "low-match-confidence");
});

test("times out hung crawls instead of stalling forever", async () => {
  const source = demoSnapshot.sources.find((entry) => entry.slug === "ileli-html");

  assert.ok(source);

  const fetchImpl: typeof fetch = async () =>
    new Promise<Response>(() => {
      // Intentionally never resolves.
    });

  const result = await runSourceIngestion(demoSnapshot, source, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 10, 30),
    crawlTimeoutMs: 5,
  });

  assert.equal(result.status, "failed");
  assert.equal(result.mode, "crawl");
  assert.match(result.error ?? "", /timed out/i);
});

test("fails cleanly when a crawl response exceeds the body size limit", async () => {
  const source = demoSnapshot.sources.find((entry) => entry.slug === "ileli-html");

  assert.ok(source);

  const encoder = new TextEncoder();
  const fetchImpl: typeof fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode("<article class=\"product-card\">"));
          controller.enqueue(encoder.encode("X".repeat(128)));
          controller.enqueue(encoder.encode("</article>"));
          controller.close();
        },
      }),
      {
        status: 200,
        headers: {
          "content-type": "text/html",
        },
      },
    );

  const result = await runSourceIngestion(demoSnapshot, source, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 10, 45),
    crawlMaxBodyBytes: 64,
  });

  assert.equal(result.status, "failed");
  assert.equal(result.mode, "crawl");
  assert.match(result.error ?? "", /max body size/i);
});

test("runs ingestion batches in parallel while preserving source order", async () => {
  const batchSnapshot = {
    ...demoSnapshot,
    sources: demoSnapshot.sources.filter((source) => source.slug !== "lemar-manual"),
  };
  const activeRequests = {
    current: 0,
    max: 0,
  };
  const fetchImpl: typeof fetch = async (input) => {
    activeRequests.current += 1;
    activeRequests.max = Math.max(activeRequests.max, activeRequests.current);

    const url = String(input);
    const delayMs = url.includes("ileli") ? 40 : 5;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    activeRequests.current -= 1;

    return new Response(htmlPayload, {
      status: 200,
      headers: {
        "content-type": "text/html",
      },
    });
  };

  const results = await runIngestionBatch(batchSnapshot, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 11, 0),
    batchConcurrency: 2,
  });

  assert.equal(activeRequests.max, 2);
  assert.deepEqual(
    results.map((result) => result.sourceSlug),
    batchSnapshot.sources.map((source) => source.slug),
  );
  assert.ok(results.every((result) => result.status === "success"));
});

test("allows other sources to complete when one parallel crawl times out", async () => {
  const batchSnapshot = {
    ...demoSnapshot,
    sources: demoSnapshot.sources.filter(
      (source) => source.slug === "ileli-html" || source.slug === "yapi-depo-html",
    ),
  };

  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);

    if (url.includes("ileli")) {
      return new Promise<Response>(() => {
        // Intentionally never resolves so the crawl timeout path owns termination.
      });
    }

    return new Response(htmlPayload, {
      status: 200,
      headers: {
        "content-type": "text/html",
      },
    });
  };

  const results = await runIngestionBatch(batchSnapshot, {
    fetchImpl,
    now: Date.UTC(2026, 2, 25, 11, 30),
    batchConcurrency: 2,
    crawlTimeoutMs: 5,
  });

  assert.equal(results.length, 2);
  assert.deepEqual(
    results.map((result) => result.sourceSlug),
    batchSnapshot.sources.map((source) => source.slug),
  );
  assert.equal(results[0]?.status, "failed");
  assert.match(results[0]?.error ?? "", /timed out/i);
  assert.equal(results[1]?.status, "success");
  assert.equal(results[1]?.matchedOffers.length, 2);
});
