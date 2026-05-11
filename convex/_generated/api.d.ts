/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as catalog from "../catalog.js";
import type * as demoData from "../demoData.js";
import type * as explain from "../explain.js";
import type * as fx from "../fx.js";
import type * as history from "../history.js";
import type * as maintenance from "../maintenance.js";
import type * as offers from "../offers.js";
import type * as prices from "../prices.js";
import type * as products from "../products.js";
import type * as receipts from "../receipts.js";
import type * as seed from "../seed.js";
import type * as uploads from "../uploads.js";
import type * as verdicts from "../verdicts.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  catalog: typeof catalog;
  demoData: typeof demoData;
  explain: typeof explain;
  fx: typeof fx;
  history: typeof history;
  maintenance: typeof maintenance;
  offers: typeof offers;
  prices: typeof prices;
  products: typeof products;
  receipts: typeof receipts;
  seed: typeof seed;
  uploads: typeof uploads;
  verdicts: typeof verdicts;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
