const env = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env;

export const endpointPaths = {
  createReceiptUploadSession: "/api/uploads/create-receipt-upload-session",
  registerReceiptUpload: "/api/uploads/register-receipt-upload",
  processReceipt: "/api/receipts/process",
  confirmReceiptReview: "/api/receipts/confirm-review",
  searchProducts: "/api/products/search",
  evaluatePrice: "/api/prices/evaluate",
  getCheapestOffers: "/api/offers/cheapest",
  explainVerdict: "/api/explain/verdict",
} as const;

export const backendConfig = {
  apiBaseUrl: (env?.EXPO_PUBLIC_API_BASE_URL ?? "").trim().replace(/\/+$/, ""),
  convexUrl: (env?.EXPO_PUBLIC_CONVEX_URL ?? "").trim().replace(/\/+$/, ""),
  endpointPaths,
};

export const liveBackendKind =
  backendConfig.convexUrl.length > 0
    ? "convex"
    : backendConfig.apiBaseUrl.length > 0
      ? "http"
      : "mock";

export const hasLiveBackend = liveBackendKind !== "mock";
