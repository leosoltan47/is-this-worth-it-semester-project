import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

import { CatalogSnapshot, PipelineResult } from "./types.js";

const snapshotQuery = makeFunctionReference<"query", Record<string, never>, CatalogSnapshot>(
  "ingestion:snapshot",
);

const commitMutation = makeFunctionReference<
  "mutation",
  Omit<PipelineResult, "storeSlug" | "warnings">,
  { runId: string; offersUpserted: number; reviewQueued: number }
>("ingestion:commitSourceRun");

export async function loadSnapshotFromConvex(convexUrl: string) {
  const client = new ConvexHttpClient(convexUrl);
  return client.query(snapshotQuery, {});
}

export async function commitResultToConvex(convexUrl: string, result: PipelineResult) {
  const client = new ConvexHttpClient(convexUrl);
  return client.mutation(commitMutation, {
    sourceSlug: result.sourceSlug,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
    status: result.status,
    mode: result.mode,
    error: result.error,
    fetchedCount: result.fetchedCount,
    dedupedCount: result.dedupedCount,
    matchedOffers: result.matchedOffers,
    reviewItems: result.reviewItems,
  });
}
