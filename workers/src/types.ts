export type CurrencyCode = "TRY" | "USD";
export type SourceParserType = "htmlCatalog" | "jsonApi" | "manualFeed";
export type RobotsPolicy = "respect" | "manual-only";
export type ManualFeedFormat = "json" | "csv" | "tsv";
export type IngestionMode = "crawl" | "manual" | "manualFallback";
export type IngestionStatus = "success" | "partial" | "failed";

export interface CatalogProductSnapshot {
  slug: string;
  brand: string;
  name: string;
  names: Record<string, string>;
  category: string;
  unitLabel?: string;
  normalizedTokens?: string[];
}

export interface CatalogStoreSnapshot {
  slug: string;
  name: string;
  region: string;
  sourceUrl?: string;
  active: boolean;
}

export interface SourceRegistryEntry {
  slug: string;
  storeSlug: string;
  baseUrl: string;
  parserType: SourceParserType;
  robotsPolicy: RobotsPolicy;
  crawlWindow: string;
  active: boolean;
  manualFallbackEnabled: boolean;
  notes?: string;
}

export interface ManualFeedSnapshot {
  sourceSlug: string;
  storeSlug: string;
  format: ManualFeedFormat;
  payload: string;
  endpoint?: string;
  active: boolean;
  checksum?: string;
}

export interface CatalogSnapshot {
  fxRateUsdToTry: number;
  products: CatalogProductSnapshot[];
  stores: CatalogStoreSnapshot[];
  sources: SourceRegistryEntry[];
  manualFeeds: ManualFeedSnapshot[];
}

export interface CrawlDocument {
  body: string;
  contentType: string;
  fetchedAt: number;
  finalUrl: string;
}

export interface ParsedOffer {
  sourceSlug: string;
  storeSlug: string;
  sourceItemId: string;
  title: string;
  sourceUrl: string;
  priceOriginal: number;
  currencyOriginal: CurrencyCode;
  inStock?: boolean;
  fetchedAt: number;
}

export interface NormalizedProductDescriptor {
  normalizedTitle: string;
  normalizedKey: string;
  tokens: string[];
  unitToken?: string;
  brandToken?: string;
}

export interface NormalizedOffer extends ParsedOffer, NormalizedProductDescriptor {}

export interface CandidateScore {
  productSlug: string;
  productName: string;
  score: number;
}

export interface ProductCandidateIndex {
  productSlug: string;
  productName: string;
  tokens: string[];
  unitToken?: string;
  brandToken?: string;
}

export interface MatchResult {
  matched: boolean;
  score: number;
  product?: ProductCandidateIndex;
  topCandidates: CandidateScore[];
}

export interface MatchedOfferRecord {
  sourceItemId: string;
  dedupeKey: string;
  title: string;
  normalizedKey: string;
  sourceUrl: string;
  productSlug: string;
  priceOriginal: number;
  currencyOriginal: CurrencyCode;
  priceTRY: number;
  priceUSD: number;
  inStock?: boolean;
  fetchedAt: number;
  matchConfidence: number;
}

export interface ReviewQueueRecord {
  rawTitle: string;
  normalizedTitle: string;
  normalizedKey: string;
  reason: string;
  confidence: number;
  rawPrice: number;
  currency: CurrencyCode;
  sourceUrl?: string;
  topCandidates: CandidateScore[];
}

export interface PipelineResult {
  sourceSlug: string;
  storeSlug: string;
  status: IngestionStatus;
  mode: IngestionMode;
  startedAt: number;
  completedAt: number;
  fetchedCount: number;
  dedupedCount: number;
  matchedOffers: MatchedOfferRecord[];
  reviewItems: ReviewQueueRecord[];
  warnings: string[];
  error?: string;
}

export interface PipelineOptions {
  now?: number;
  fetchImpl?: typeof fetch;
  matchThreshold?: number;
  crawlTimeoutMs?: number;
  crawlMaxBodyBytes?: number;
  batchConcurrency?: number;
}
