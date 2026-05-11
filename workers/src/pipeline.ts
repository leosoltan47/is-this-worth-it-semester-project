import { buildDedupeKey, dedupeOffers } from "./dedupe.js";
import { buildProductIndex, matchOfferToCatalog } from "./matcher.js";
import { normalizeOffer } from "./normalization.js";
import {
  crawlSource,
  DEFAULT_MAX_CRAWL_BODY_BYTES,
  DEFAULT_CRAWL_TIMEOUT_MS,
  ManualFeedRequiredError,
} from "./crawlers.js";
import { parseManualFeed, parseSourcePayload } from "./parsers.js";
import {
  CatalogSnapshot,
  IngestionMode,
  IngestionStatus,
  MatchedOfferRecord,
  PipelineOptions,
  PipelineResult,
  ReviewQueueRecord,
  SourceRegistryEntry,
} from "./types.js";

const DEFAULT_MATCH_THRESHOLD = 0.62;
const DEFAULT_BATCH_CONCURRENCY = 4;

function convertPrice(priceOriginal: number, currencyOriginal: "TRY" | "USD", usdToTry: number) {
  if (currencyOriginal === "USD") {
    return {
      priceTRY: Number((priceOriginal * usdToTry).toFixed(2)),
      priceUSD: Number(priceOriginal.toFixed(2)),
    };
  }

  return {
    priceTRY: Number(priceOriginal.toFixed(2)),
    priceUSD: Number((priceOriginal / usdToTry).toFixed(2)),
  };
}

function buildFailureResult(
  source: SourceRegistryEntry,
  startedAt: number,
  mode: IngestionMode,
  error: string,
): PipelineResult {
  return {
    sourceSlug: source.slug,
    storeSlug: source.storeSlug,
    status: "failed",
    mode,
    startedAt,
    completedAt: Date.now(),
    fetchedCount: 0,
    dedupedCount: 0,
    matchedOffers: [],
    reviewItems: [],
    warnings: [],
    error,
  };
}

export async function runSourceIngestion(
  snapshot: CatalogSnapshot,
  source: SourceRegistryEntry,
  options: PipelineOptions = {},
): Promise<PipelineResult> {
  const startedAt = options.now ?? Date.now();
  const fetchImpl = options.fetchImpl ?? fetch;
  const matchThreshold = options.matchThreshold ?? DEFAULT_MATCH_THRESHOLD;
  const productIndex = buildProductIndex(snapshot.products);
  const manualFeed = snapshot.manualFeeds.find(
    (feed) => feed.sourceSlug === source.slug && feed.active,
  );
  const warnings: string[] = [];
  let status: IngestionStatus = "success";
  let mode: IngestionMode = "crawl";
  let parsedOffers = [];

  try {
    if (source.parserType === "manualFeed" || source.robotsPolicy === "manual-only") {
      if (!manualFeed) {
        return buildFailureResult(source, startedAt, "manual", "Manual feed missing.");
      }

      mode = "manual";
      parsedOffers = parseManualFeed(source, manualFeed, startedAt);
    } else {
      try {
        const document = await crawlSource(
          source,
          fetchImpl,
          startedAt,
          options.crawlTimeoutMs ?? DEFAULT_CRAWL_TIMEOUT_MS,
          options.crawlMaxBodyBytes ?? DEFAULT_MAX_CRAWL_BODY_BYTES,
        );
        parsedOffers = parseSourcePayload(source, document.body, document.fetchedAt);
      } catch (error) {
        if (manualFeed && source.manualFallbackEnabled) {
          mode = "manualFallback";
          status = "partial";
          warnings.push(error instanceof Error ? error.message : String(error));
          parsedOffers = parseManualFeed(source, manualFeed, startedAt);
        } else if (error instanceof ManualFeedRequiredError && manualFeed) {
          mode = "manual";
          parsedOffers = parseManualFeed(source, manualFeed, startedAt);
        } else {
          return buildFailureResult(
            source,
            startedAt,
            "crawl",
            error instanceof Error ? error.message : String(error),
          );
        }
      }
    }
  } catch (error) {
    return buildFailureResult(
      source,
      startedAt,
      mode,
      error instanceof Error ? error.message : String(error),
    );
  }

  const deduped = dedupeOffers(parsedOffers);
  const matchedOffers: MatchedOfferRecord[] = [];
  const reviewItems: ReviewQueueRecord[] = [];

  for (const offer of deduped.offers) {
    const normalizedOffer = normalizeOffer(offer);
    const match = matchOfferToCatalog(normalizedOffer, productIndex, matchThreshold);

    if (match.matched && match.product) {
      const converted = convertPrice(
        offer.priceOriginal,
        offer.currencyOriginal,
        snapshot.fxRateUsdToTry,
      );

      matchedOffers.push({
        sourceItemId: offer.sourceItemId,
        dedupeKey: buildDedupeKey(offer, normalizedOffer.normalizedKey),
        title: offer.title,
        normalizedKey: normalizedOffer.normalizedKey,
        sourceUrl: offer.sourceUrl,
        productSlug: match.product.productSlug,
        priceOriginal: offer.priceOriginal,
        currencyOriginal: offer.currencyOriginal,
        priceTRY: converted.priceTRY,
        priceUSD: converted.priceUSD,
        inStock: offer.inStock,
        fetchedAt: offer.fetchedAt,
        matchConfidence: match.score,
      });
      continue;
    }

    reviewItems.push({
      rawTitle: offer.title,
      normalizedTitle: normalizedOffer.normalizedTitle,
      normalizedKey: normalizedOffer.normalizedKey,
      reason: "low-match-confidence",
      confidence: match.score,
      rawPrice: offer.priceOriginal,
      currency: offer.currencyOriginal,
      sourceUrl: offer.sourceUrl,
      topCandidates: match.topCandidates,
    });
  }

  return {
    sourceSlug: source.slug,
    storeSlug: source.storeSlug,
    status,
    mode,
    startedAt,
    completedAt: options.now ?? Date.now(),
    fetchedCount: parsedOffers.length,
    dedupedCount: deduped.offers.length,
    matchedOffers,
    reviewItems,
    warnings,
  };
}

export async function runIngestionBatch(
  snapshot: CatalogSnapshot,
  options: PipelineOptions & { sourceSlug?: string } = {},
) {
  const sources = snapshot.sources.filter(
    (source) => source.active && (!options.sourceSlug || source.slug === options.sourceSlug),
  );

  const results = new Array<PipelineResult>(sources.length);
  const batchConcurrency = Math.max(
    1,
    Math.min(sources.length || 1, options.batchConcurrency ?? DEFAULT_BATCH_CONCURRENCY),
  );
  let nextSourceIndex = 0;

  await Promise.all(
    Array.from({ length: batchConcurrency }, async () => {
      while (true) {
        const sourceIndex = nextSourceIndex;
        nextSourceIndex += 1;

        if (sourceIndex >= sources.length) {
          return;
        }

        const source = sources[sourceIndex];
        results[sourceIndex] = await runSourceIngestion(snapshot, source, options);
      }
    }),
  );

  return results;
}
