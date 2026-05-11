import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";

import {
  backendConfig,
  endpointPaths,
  hasLiveBackend,
  liveBackendKind,
} from "./config";
import { mockBackend } from "./mockBackend";
import type {
  BackendResponse,
  CheapestOffersParams,
  ConfirmReceiptReviewParams,
  EvaluatePriceParams,
  ExplainVerdictParams,
  ProductSearchParams,
  RegisterReceiptUploadParams,
  ReceiptProcessParams,
  ReceiptUploadSession,
} from "./types";
import type {
  ExplanationResponse,
  Offer,
  PriceVerdict,
  ProductCandidate,
  ReceiptExtractionResult,
} from "./types";

type QueryValue = string | number | boolean | undefined;

const convexFunctions = {
  createReceiptUploadSession: makeFunctionReference<"mutation">(
    "uploads:createReceiptUploadSession",
  ),
  registerReceiptUpload: makeFunctionReference<"mutation">(
    "uploads:registerReceiptUpload",
  ),
  processReceipt: makeFunctionReference<"action">("receipts:process"),
  confirmReceiptReview: makeFunctionReference<"mutation">(
    "receipts:confirmReview",
  ),
  searchProducts: makeFunctionReference<"query">("products:search"),
  evaluatePrice: makeFunctionReference<"query">("prices:evaluate"),
  getCheapestOffers: makeFunctionReference<"query">("offers:cheapest"),
  explainVerdict: makeFunctionReference<"action">("explain:verdict"),
} as const;

class HttpBackendClient {
  constructor(private readonly baseUrl: string) {}

  createReceiptUploadSession(): Promise<ReceiptUploadSession> {
    return this.request<ReceiptUploadSession>(
      endpointPaths.createReceiptUploadSession,
      {
        method: "POST",
      },
    );
  }

  registerReceiptUpload(params: RegisterReceiptUploadParams): Promise<void> {
    return this.request<void>(endpointPaths.registerReceiptUpload, {
      method: "POST",
      body: params,
    });
  }

  processReceipt(
    params: ReceiptProcessParams,
  ): Promise<ReceiptExtractionResult> {
    return this.request<ReceiptExtractionResult>(endpointPaths.processReceipt, {
      method: "POST",
      body: params,
    });
  }

  confirmReceiptReview(
    params: ConfirmReceiptReviewParams,
  ): Promise<ReceiptExtractionResult> {
    return this.request<ReceiptExtractionResult>(
      endpointPaths.confirmReceiptReview,
      {
        method: "POST",
        body: params,
      },
    );
  }

  searchProducts(params: ProductSearchParams): Promise<ProductCandidate[]> {
    return this.request<ProductCandidate[]>(endpointPaths.searchProducts, {
      method: "GET",
      query: params,
    });
  }

  evaluatePrice(params: EvaluatePriceParams): Promise<PriceVerdict> {
    return this.request<PriceVerdict>(endpointPaths.evaluatePrice, {
      method: "POST",
      body: params,
    });
  }

  getCheapestOffers(params: CheapestOffersParams): Promise<Offer[]> {
    return this.request<Offer[]>(endpointPaths.getCheapestOffers, {
      method: "GET",
      query: params,
    });
  }

  explainVerdict(params: ExplainVerdictParams): Promise<ExplanationResponse> {
    return this.request<ExplanationResponse>(endpointPaths.explainVerdict, {
      method: "POST",
      body: params,
    });
  }

  private async request<T>(
    path: string,
    options: {
      method: "GET" | "POST";
      body?: unknown;
      query?: Record<string, QueryValue>;
    },
  ): Promise<T> {
    const querySuffix =
      options.query && Object.keys(options.query).length > 0
        ? `?${new URLSearchParams(
            Object.entries(options.query).reduce<Record<string, string>>(
              (acc, [key, value]) => {
                if (value !== undefined) {
                  acc[key] = String(value);
                }

                return acc;
              },
              {},
            ),
          ).toString()}`
        : "";

    const response = await fetch(`${this.baseUrl}${path}${querySuffix}`, {
      method: options.method,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
  }
}

class ConvexBackendClient {
  private readonly client: ConvexHttpClient;

  constructor(url: string) {
    this.client = new ConvexHttpClient(url, {
      logger: false,
      skipConvexDeploymentUrlCheck: true,
    });
  }

  createReceiptUploadSession(): Promise<ReceiptUploadSession> {
    return this.client.mutation(convexFunctions.createReceiptUploadSession);
  }

  registerReceiptUpload(params: RegisterReceiptUploadParams): Promise<void> {
    return this.client.mutation(convexFunctions.registerReceiptUpload, params);
  }

  processReceipt(
    params: ReceiptProcessParams,
  ): Promise<ReceiptExtractionResult> {
    return this.client.action(convexFunctions.processReceipt, params);
  }

  confirmReceiptReview(
    params: ConfirmReceiptReviewParams,
  ): Promise<ReceiptExtractionResult> {
    return this.client.mutation(convexFunctions.confirmReceiptReview, params);
  }

  searchProducts(params: ProductSearchParams): Promise<ProductCandidate[]> {
    return this.client.query(convexFunctions.searchProducts, params);
  }

  evaluatePrice(params: EvaluatePriceParams): Promise<PriceVerdict> {
    return this.client.query(convexFunctions.evaluatePrice, params);
  }

  getCheapestOffers(params: CheapestOffersParams): Promise<Offer[]> {
    return this.client.query(convexFunctions.getCheapestOffers, params);
  }

  explainVerdict(params: ExplainVerdictParams): Promise<ExplanationResponse> {
    return this.client.action(convexFunctions.explainVerdict, params);
  }
}

const liveClient =
  liveBackendKind === "convex"
    ? new ConvexBackendClient(backendConfig.convexUrl)
    : hasLiveBackend
      ? new HttpBackendClient(backendConfig.apiBaseUrl)
      : null;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown backend error";
}

async function runBackendOperation<T>(
  operationName: string,
  liveOperation: (() => Promise<T>) | null,
  mockOperation: () => Promise<T>,
): Promise<BackendResponse<T>> {
  if (!liveOperation) {
    return {
      data: await mockOperation(),
      source: "mock",
    };
  }

  try {
    return {
      data: await liveOperation(),
      source: "live",
    };
  } catch (error) {
    throw new Error(`${operationName} failed: ${getErrorMessage(error)}`);
  }
}

export const backendClient = {
  config: {
    apiBaseUrl: backendConfig.apiBaseUrl,
    convexUrl: backendConfig.convexUrl,
    baseUrl:
      liveBackendKind === "convex"
        ? backendConfig.convexUrl
        : liveBackendKind === "http"
          ? backendConfig.apiBaseUrl
          : "",
    liveBackendKind,
    hasLiveBackend,
  },
  createReceiptUploadSession(): Promise<BackendResponse<ReceiptUploadSession>> {
    return runBackendOperation(
      "createReceiptUploadSession",
      liveClient ? () => liveClient.createReceiptUploadSession() : null,
      () => mockBackend.createReceiptUploadSession(),
    );
  },
  registerReceiptUpload(
    params: RegisterReceiptUploadParams,
  ): Promise<BackendResponse<void>> {
    return runBackendOperation(
      "registerReceiptUpload",
      liveClient ? () => liveClient.registerReceiptUpload(params) : null,
      () => mockBackend.registerReceiptUpload(params),
    );
  },
  processReceipt(
    params: ReceiptProcessParams,
  ): Promise<BackendResponse<ReceiptExtractionResult>> {
    return runBackendOperation(
      "processReceipt",
      liveClient ? () => liveClient.processReceipt(params) : null,
      () => mockBackend.processReceipt(params),
    );
  },
  confirmReceiptReview(
    params: ConfirmReceiptReviewParams,
  ): Promise<BackendResponse<ReceiptExtractionResult>> {
    return runBackendOperation(
      "confirmReceiptReview",
      liveClient ? () => liveClient.confirmReceiptReview(params) : null,
      () => mockBackend.confirmReceiptReview(params),
    );
  },
  searchProducts(
    params: ProductSearchParams,
  ): Promise<BackendResponse<ProductCandidate[]>> {
    return runBackendOperation(
      "searchProducts",
      liveClient ? () => liveClient.searchProducts(params) : null,
      () => mockBackend.searchProducts(params),
    );
  },
  evaluatePrice(
    params: EvaluatePriceParams,
  ): Promise<BackendResponse<PriceVerdict>> {
    return runBackendOperation(
      "evaluatePrice",
      liveClient ? () => liveClient.evaluatePrice(params) : null,
      () => mockBackend.evaluatePrice(params),
    );
  },
  getCheapestOffers(
    params: CheapestOffersParams,
  ): Promise<BackendResponse<Offer[]>> {
    return runBackendOperation(
      "getCheapestOffers",
      liveClient ? () => liveClient.getCheapestOffers(params) : null,
      () => mockBackend.getCheapestOffers(params),
    );
  },
  explainVerdict(
    params: ExplainVerdictParams,
  ): Promise<BackendResponse<ExplanationResponse>> {
    return runBackendOperation(
      "explainVerdict",
      liveClient ? () => liveClient.explainVerdict(params) : null,
      () => mockBackend.explainVerdict(params),
    );
  },
};
