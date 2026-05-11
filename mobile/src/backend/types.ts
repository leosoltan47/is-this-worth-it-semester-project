import type { AppLanguage } from "../i18n/translations";
import type { VerdictLabel } from "../types";

export type CurrencyCode = "USD" | "TRY";
export type FreshnessStatus = "fresh" | "stale" | "expired";

export type FxSnapshot = {
  baseCurrency: "USD";
  quoteCurrency: "TRY";
  rate: number;
  syncedAt: number;
  staleAt: number;
  isStale: boolean;
  source: string;
};

export type ReceiptUploadSession = {
  uploadUrl: string;
  fileId: string;
};

export type RegisterReceiptUploadParams = {
  fileId: string;
  storageId: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
};

export type ReceiptLineItem = {
  id: string;
  name: string;
  price: number;
  currency: string;
  quantity?: number;
  matchedProductId?: string;
};

export type ReceiptExtractionResult = {
  fileId: string;
  locale: AppLanguage;
  storeName: string;
  purchasedAt: number;
  lineItems: ReceiptLineItem[];
  status: "success" | "needs_review" | "error";
  redactionsApplied: string[];
  ocrTextPreview?: string;
};

export type ProductCandidate = {
  id: string;
  canonicalName: string;
  brand?: string;
  category: string;
  unitLabel?: string;
  confidence: number;
};

export type Offer = {
  id: string;
  productId: string;
  storeId: string;
  storeName: string;
  sourceUrl: string;
  region: "NCY";
  priceOriginal: number;
  currencyOriginal: string;
  priceTRY: number;
  priceUSD: number;
  inStock: boolean;
  fetchedAt: number;
  confidence: number;
  freshnessStatus: Exclude<FreshnessStatus, "expired">;
  isFresh: boolean;
  isStale: boolean;
  staleAt: number;
  expiresAt: number;
};

export type PriceVerdict = {
  id: string;
  productId: string;
  productName: string;
  medianTRY: number;
  bestTRY: number;
  verdictLabel: VerdictLabel;
  confidenceScore: number;
  reasonCodes: string[];
  computedAt: number;
  userCurrency: CurrencyCode;
  userPriceTRY: number;
  userPriceUSD: number;
  deltaTRY: number;
  deltaPct: number;
  freshOfferCount: number;
  staleOfferCount: number;
  latestOfferFetchedAt?: number;
  latestFreshOfferFetchedAt?: number;
  marketFreshness: Exclude<FreshnessStatus, "expired">;
  fx: FxSnapshot;
  cheapestOffer?: Offer;
};

export type ExplanationCitation = {
  storeName: string;
  priceTRY: number;
  fetchedAt: number;
  sourceUrl: string;
};

export type ExplanationResponse = {
  verdictId: string;
  answer: string;
  citations: ExplanationCitation[];
};

export type ScanHistoryEntry = {
  id: string;
  deviceId: string;
  productId: string;
  verdictId: string;
  productName: string;
  storeName: string;
  totalTRY: number;
  totalUSD: number;
  verdictLabel: VerdictLabel;
  priceDeltaPct: number;
  createdAt: number;
};

export type ProductSearchParams = {
  text: string;
  language: AppLanguage;
  category?: string;
};

export type EvaluatePriceParams = {
  productId: string;
  userCurrency: CurrencyCode;
  userPrice?: number;
  matchConfidence?: number;
};

export type CheapestOffersParams = {
  productId: string;
  region: "NCY";
};

export type ExplainVerdictParams = {
  verdictId: string;
  question?: string;
  language: AppLanguage;
};

export type ReceiptProcessParams = {
  fileId: string;
  locale: AppLanguage;
};

export type ConfirmReceiptReviewParams = {
  fileId: string;
  storeName: string;
  lineItems: ReceiptLineItem[];
};

export type BackendSource = "live" | "mock";

export type BackendResponse<T> = {
  data: T;
  source: BackendSource;
  warning?: string;
};
