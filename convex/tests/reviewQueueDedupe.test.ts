import assert from "node:assert/strict";
import test from "node:test";

import { upsertReviewQueueItems } from "../reviewQueueDedupe";

type ReviewQueuePayload = {
  dedupeKey: string;
  rawTitle: string;
};

test("upsertReviewQueueItems preloads review queue records once per source", async () => {
  let collectCalls = 0;
  const indexSelections: Array<{ field: string; value: string }> = [];
  const patches: Array<{ id: unknown; payload: ReviewQueuePayload }> = [];
  const inserts: ReviewQueuePayload[] = [];

  const db = {
    query(table: "reviewQueue") {
      assert.equal(table, "reviewQueue");
      return {
        withIndex(
          indexName: "by_sourceSlug",
          selector: (query: { eq: (field: "sourceSlug", value: string) => unknown }) => unknown,
        ) {
          assert.equal(indexName, "by_sourceSlug");
          selector({
            eq(field, value) {
              indexSelections.push({ field, value });
              return undefined;
            },
          });
          return {
            async collect() {
              collectCalls += 1;
              return [
                { _id: "existing-review", dedupeKey: "existing-key" },
                { _id: "ignored-review", dedupeKey: "ignored-key" },
              ];
            },
          };
        },
      };
    },
    async patch(id: unknown, payload: ReviewQueuePayload) {
      patches.push({ id, payload });
    },
    async insert(table: "reviewQueue", payload: ReviewQueuePayload) {
      assert.equal(table, "reviewQueue");
      inserts.push(payload);
      return `inserted-${inserts.length}`;
    },
  };

  const inserted = await upsertReviewQueueItems(db, "ileli-html", [
    { dedupeKey: "existing-key", rawTitle: "Patch existing" },
    { dedupeKey: "new-key", rawTitle: "First insert candidate" },
    { dedupeKey: "new-key", rawTitle: "Last insert candidate wins" },
  ]);

  assert.equal(collectCalls, 1);
  assert.deepEqual(indexSelections, [{ field: "sourceSlug", value: "ileli-html" }]);
  assert.equal(inserted, 1);
  assert.deepEqual(patches, [
    {
      id: "existing-review",
      payload: { dedupeKey: "existing-key", rawTitle: "Patch existing" },
    },
  ]);
  assert.deepEqual(inserts, [
    { dedupeKey: "new-key", rawTitle: "Last insert candidate wins" },
  ]);
});

test("upsertReviewQueueItems skips the source preload when there is nothing to upsert", async () => {
  let queryCalls = 0;

  const db = {
    query() {
      queryCalls += 1;
      throw new Error("query should not run");
    },
    async patch() {
      throw new Error("patch should not run");
    },
    async insert() {
      throw new Error("insert should not run");
    },
  };

  const inserted = await upsertReviewQueueItems(
    db as unknown as Parameters<typeof upsertReviewQueueItems<ReviewQueuePayload>>[0],
    "ileli-html",
    [],
  );

  assert.equal(inserted, 0);
  assert.equal(queryCalls, 0);
});
