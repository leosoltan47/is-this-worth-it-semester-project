export interface ReviewQueueLookupRecord {
  _id: unknown;
  dedupeKey: string;
}

export interface ReviewQueueDb<T extends { dedupeKey: string }> {
  query(table: "reviewQueue"): {
    withIndex(
      indexName: string,
      selector: (query: { eq(field: string, value: string): any }) => any,
    ): {
      collect(): Promise<ReviewQueueLookupRecord[]>;
    };
  };
  patch(id: unknown, payload: T): Promise<unknown>;
  insert(table: "reviewQueue", payload: T): Promise<unknown>;
}

export function dedupeReviewQueueItems<T extends { dedupeKey: string }>(items: T[]) {
  const itemsByDedupeKey = new Map<string, T>();

  for (const item of items) {
    itemsByDedupeKey.set(item.dedupeKey, item);
  }

  return [...itemsByDedupeKey.values()];
}

export async function loadExistingReviewQueueItems<T extends { dedupeKey: string }>(
  db: ReviewQueueDb<T>,
  sourceSlug: string,
  dedupeKeys: Iterable<string>,
) {
  const dedupeKeySet = new Set(dedupeKeys);

  if (dedupeKeySet.size === 0) {
    return new Map<string, ReviewQueueLookupRecord>();
  }

  const existingItems = await db
    .query("reviewQueue")
    .withIndex("by_sourceSlug", (query) => query.eq("sourceSlug", sourceSlug))
    .collect();

  return new Map(
    existingItems
      .filter((item) => dedupeKeySet.has(item.dedupeKey))
      .map((item) => [item.dedupeKey, item]),
  );
}

export async function upsertReviewQueueItems<T extends { dedupeKey: string }>(
  db: ReviewQueueDb<T>,
  sourceSlug: string,
  items: T[],
) {
  const dedupedItems = dedupeReviewQueueItems(items);
  const existingItemsByDedupeKey = await loadExistingReviewQueueItems(
    db,
    sourceSlug,
    dedupedItems.map((item) => item.dedupeKey),
  );
  let inserted = 0;

  for (const item of dedupedItems) {
    const existingItem = existingItemsByDedupeKey.get(item.dedupeKey);

    if (existingItem) {
      await db.patch(existingItem._id, item);
      continue;
    }

    const insertedId = await db.insert("reviewQueue", item);
    existingItemsByDedupeKey.set(item.dedupeKey, {
      _id: insertedId,
      dedupeKey: item.dedupeKey,
    });
    inserted += 1;
  }

  return inserted;
}
