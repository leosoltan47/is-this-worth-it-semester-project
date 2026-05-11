import { demoProducts, evaluateDemoPrice } from "./demoData";

type QueryCtxLike = {
  db: any;
};

type StoredVerdictRecord = {
  publicId: string;
  productSlug: string;
  productName: string;
  medianTRY: number;
  bestTRY: number;
  verdictLabel: "good" | "average" | "ripoff" | "insufficient";
  confidenceScore: number;
  reasonCodes: string[];
  computedAt: number;
  userCurrency: "TRY" | "USD";
  userPriceTRY: number;
  userPriceUSD: number;
  deltaTRY: number;
  deltaPct: number;
  freshOfferCount: number;
  staleOfferCount: number;
  latestOfferFetchedAt?: number;
  latestFreshOfferFetchedAt?: number;
  marketFreshness: "fresh" | "stale";
  fxRate: number;
  fxSyncedAt: number;
  fxSource: string;
};

export function mapStoredVerdict(verdict: StoredVerdictRecord) {
  return {
    id: verdict.publicId,
    productId: verdict.productSlug,
    productName: verdict.productName,
    medianTRY: verdict.medianTRY,
    bestTRY: verdict.bestTRY,
    verdictLabel: verdict.verdictLabel,
    confidenceScore: verdict.confidenceScore,
    reasonCodes: verdict.reasonCodes,
    computedAt: verdict.computedAt,
    userCurrency: verdict.userCurrency,
    userPriceTRY: verdict.userPriceTRY,
    userPriceUSD: verdict.userPriceUSD,
    deltaTRY: verdict.deltaTRY,
    deltaPct: verdict.deltaPct,
    freshOfferCount: verdict.freshOfferCount,
    staleOfferCount: verdict.staleOfferCount,
    latestOfferFetchedAt: verdict.latestOfferFetchedAt,
    latestFreshOfferFetchedAt: verdict.latestFreshOfferFetchedAt,
    marketFreshness: verdict.marketFreshness,
    fx: {
      baseCurrency: "USD" as const,
      quoteCurrency: "TRY" as const,
      rate: verdict.fxRate,
      syncedAt: verdict.fxSyncedAt,
      staleAt: verdict.fxSyncedAt + 24 * 60 * 60 * 1000,
      isStale: Date.now() > verdict.fxSyncedAt + 24 * 60 * 60 * 1000,
      source: verdict.fxSource,
    },
  };
}

export async function listRecentVerdicts(
  ctx: QueryCtxLike,
  args: { limit: number },
) {
  const verdicts = (await ctx.db
    .query("verdicts")
    .withIndex("by_computedAt")
    .order("desc")
    .take(args.limit)) as StoredVerdictRecord[];

  if (verdicts.length === 0) {
    const now = Date.now();

    return demoProducts
      .map((product) =>
        evaluateDemoPrice({
          productId: product.id,
          userCurrency: "TRY",
          now,
        }),
      )
      .sort((left, right) => right.computedAt - left.computedAt)
      .slice(0, args.limit);
  }

  return verdicts.map(mapStoredVerdict);
}
