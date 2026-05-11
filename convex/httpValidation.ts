import {
  assertOptionalPrice,
  assertOptionalQuestion,
  assertProductId,
  assertVerdictId,
} from "./publicValidation";

function getRequiredQueryParam(url: URL, name: string) {
  const value = url.searchParams.get(name);

  return value && value.trim().length > 0 ? value : null;
}

function isObjectRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwnProperty(
  value: Record<string, unknown>,
  key: string,
) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function isSupportedLanguage(
  value: string,
): value is "en" | "tr" | "ru" {
  return value === "en" || value === "tr" || value === "ru";
}

export function validateCheapestOffersRequest(url: URL) {
  const productId = getRequiredQueryParam(url, "productId");
  const region = getRequiredQueryParam(url, "region");

  if (!productId || !region) {
    throw new Error("Expected query params productId and region.");
  }

  if (region !== "NCY") {
    throw new Error("Unsupported region.");
  }

  assertProductId(productId);

  return {
    productId,
    region: "NCY" as const,
  };
}

export function validateEvaluatePriceBody(body: unknown) {
  if (
    !isObjectRecord(body) ||
    typeof body.productId !== "string" ||
    (body.userCurrency !== "TRY" && body.userCurrency !== "USD")
  ) {
    throw new Error("Expected JSON body with productId and userCurrency.");
  }

  if (
    hasOwnProperty(body, "userPrice") &&
    body.userPrice !== undefined &&
    typeof body.userPrice !== "number"
  ) {
    throw new Error("Expected userPrice to be a number.");
  }

  const userPrice =
    typeof body.userPrice === "number" ? body.userPrice : undefined;

  assertProductId(body.productId);
  assertOptionalPrice(userPrice);

  return {
    productId: body.productId,
    userCurrency: body.userCurrency as "TRY" | "USD",
    userPrice,
  };
}

export function validateExplainVerdictBody(body: unknown) {
  if (
    !isObjectRecord(body) ||
    typeof body.verdictId !== "string" ||
    typeof body.language !== "string"
  ) {
    throw new Error("Expected JSON body with verdictId and language.");
  }

  if (
    hasOwnProperty(body, "question") &&
    body.question !== undefined &&
    typeof body.question !== "string"
  ) {
    throw new Error("Expected question to be a string.");
  }

  if (!isSupportedLanguage(body.language)) {
    throw new Error("Unsupported language.");
  }

  const question =
    typeof body.question === "string" ? body.question : undefined;

  assertVerdictId(body.verdictId);
  assertOptionalQuestion(question);

  return {
    verdictId: body.verdictId,
    question,
    language: body.language,
  };
}
