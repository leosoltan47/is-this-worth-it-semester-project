import { v } from "convex/values";

import { isValidProductId, parseVerdictId } from "./verdictId";

export const SupportedLanguage = v.union(
  v.literal("en"),
  v.literal("tr"),
  v.literal("ru"),
);

const CATEGORY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const SUPPORTED_LANGUAGES = new Set(["en", "tr", "ru"]);
const MAX_SEARCH_TEXT_LENGTH = 160;
const MAX_CATEGORY_LENGTH = 64;
const MAX_QUESTION_LENGTH = 500;
const MAX_PRICE_VALUE = 1_000_000;
const MAX_LIST_LIMIT = 50;

function assertCondition(
  condition: unknown,
  message: string,
): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertTrimmedString(
  value: string,
  fieldName: string,
  maxLength: number,
  allowEmpty = false,
) {
  assertCondition(
    value.trim() === value,
    `${fieldName} must not include leading or trailing whitespace.`,
  );
  assertCondition(value.length <= maxLength, `${fieldName} is too long.`);

  if (!allowEmpty) {
    assertCondition(value.length > 0, `${fieldName} is required.`);
  }
}

export function assertSupportedLanguage(language: string) {
  assertCondition(SUPPORTED_LANGUAGES.has(language), "Unsupported language.");
}

export function assertSearchText(text: string) {
  assertTrimmedString(text, "text", MAX_SEARCH_TEXT_LENGTH);
}

export function assertOptionalCategory(category?: string) {
  if (category === undefined) {
    return;
  }

  assertTrimmedString(category, "category", MAX_CATEGORY_LENGTH);
  assertCondition(CATEGORY_PATTERN.test(category), "Invalid category.");
}

export function assertProductId(productId: string) {
  assertTrimmedString(productId, "productId", 120);
  assertCondition(isValidProductId(productId), "Invalid productId.");
}

export function assertOptionalQuestion(question?: string) {
  if (question === undefined) {
    return;
  }

  assertTrimmedString(question, "question", MAX_QUESTION_LENGTH);
}

export function assertOptionalPrice(price?: number) {
  if (price === undefined) {
    return;
  }

  assertCondition(Number.isFinite(price), "Invalid price.");
  assertCondition(price >= 0, "Price must be non-negative.");
  assertCondition(price <= MAX_PRICE_VALUE, "Price is too large.");
}

export function assertOptionalMatchConfidence(matchConfidence?: number) {
  if (matchConfidence === undefined) {
    return;
  }

  assertCondition(Number.isFinite(matchConfidence), "Invalid matchConfidence.");
  assertCondition(
    matchConfidence >= 0 && matchConfidence <= 1,
    "matchConfidence must be between 0 and 1.",
  );
}

export function assertVerdictId(verdictId: string) {
  assertTrimmedString(verdictId, "verdictId", 200);
  assertCondition(parseVerdictId(verdictId) !== null, "Invalid verdictId.");
}

export function assertOptionalListLimit(limit?: number) {
  if (limit === undefined) {
    return;
  }

  assertCondition(Number.isInteger(limit), "limit must be an integer.");
  assertCondition(
    limit >= 1 && limit <= MAX_LIST_LIMIT,
    "limit is out of range.",
  );
}
