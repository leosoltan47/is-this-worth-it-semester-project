import {
  actionGeneric,
  anyApi,
  httpActionGeneric,
  internalActionGeneric,
  internalMutationGeneric,
  internalQueryGeneric,
  mutationGeneric,
  queryGeneric,
  type GenericQueryCtx,
} from "convex/server";
import type { GenericId as ConvexId } from "convex/values";

// Clean checkouts should not depend on ignored Convex codegen artifacts.
export const api = anyApi;
export const internal = anyApi;
export const action = actionGeneric;
export const httpAction = httpActionGeneric;
export const internalAction = internalActionGeneric;
export const internalMutation = internalMutationGeneric;
export const internalQuery = internalQueryGeneric;
export const mutation = mutationGeneric;
export const query = queryGeneric;

export type QueryCtx = GenericQueryCtx<any>;
export type Id<TableName extends string> = ConvexId<TableName>;
