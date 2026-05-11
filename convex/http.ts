import { httpRouter } from "convex/server";

import {
  api,
  httpAction,
} from "./convexCompat";
import {
  validateCheapestOffersRequest,
  validateEvaluatePriceBody,
  validateExplainVerdictBody,
} from "./httpValidation";

const http = httpRouter();

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

function badRequest(message: string) {
  return jsonResponse({ error: message }, 400);
}

async function parseJsonBody(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function isObjectRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSupportedLanguage(
  value: string,
): value is "en" | "tr" | "ru" {
  return value === "en" || value === "tr" || value === "ru";
}

function badRequestFromError(error: unknown) {
  return badRequest(
    error instanceof Error ? error.message : "The request was invalid.",
  );
}

http.route({
  path: "/api/uploads/create-receipt-upload-session",
  method: "POST",
  handler: httpAction(async (ctx) => {
    const result = await ctx.runMutation(api.uploads.createReceiptUploadSession, {});
    return jsonResponse(result);
  }),
});

http.route({
  path: "/api/receipts/process",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await parseJsonBody(request);

    if (
      !isObjectRecord(body) ||
      typeof body.fileId !== "string" ||
      typeof body.locale !== "string"
    ) {
      return badRequest("Expected JSON body with string fileId and locale.");
    }

    const result = await ctx.runAction(api.receipts.process, {
      fileId: body.fileId,
      locale: body.locale,
    });

    return jsonResponse(result);
  }),
});

http.route({
  path: "/api/products/search",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const text = url.searchParams.get("text");
    const language = url.searchParams.get("language");
    const category = url.searchParams.get("category") ?? undefined;

    if (!text?.trim() || !language?.trim()) {
      return badRequest("Expected query params text and language.");
    }

    if (!isSupportedLanguage(language)) {
      return badRequest("Unsupported language.");
    }

    const result = await ctx.runQuery(api.products.search, {
      text,
      language,
      category,
    });

    return jsonResponse(result);
  }),
});

http.route({
  path: "/api/offers/cheapest",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    try {
      const args = validateCheapestOffersRequest(url);

      const result = await ctx.runQuery(api.offers.cheapest, args);
      return jsonResponse(result);
    } catch (error) {
      return badRequestFromError(error);
    }
  }),
});

http.route({
  path: "/api/prices/evaluate",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await parseJsonBody(request);

    try {
      const args = validateEvaluatePriceBody(body);

      const result = await ctx.runQuery(api.prices.evaluate, args);
      return jsonResponse(result);
    } catch (error) {
      return badRequestFromError(error);
    }
  }),
});

http.route({
  path: "/api/explain/verdict",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await parseJsonBody(request);

    try {
      const args = validateExplainVerdictBody(body);

      const result = await ctx.runAction(api.explain.verdict, args);
      return jsonResponse(result);
    } catch (error) {
      return badRequestFromError(error);
    }
  }),
});

http.route({
  path: "/api/history/list",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const deviceId = url.searchParams.get("deviceId");
    const page = Number(url.searchParams.get("page") ?? "0");

    if (!deviceId?.trim() || !Number.isInteger(page) || page < 0) {
      return badRequest("Expected query params deviceId and numeric page.");
    }

    const result = await ctx.runQuery(api.history.list, {
      deviceId,
      page,
    });

    return jsonResponse(result);
  }),
});

export default http;
