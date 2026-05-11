import { MAX_PUBLIC_PRICE_MINOR_VALUE } from "./publicLimits";

const VERDICT_ID_PREFIX = "verdict";
const LEGACY_VERDICT_ID_PREFIX = "verdict-";
const UNKNOWN_MATCH_CONFIDENCE = "na";
const PRODUCT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export type ParsedVerdictId = {
  productId: string;
  userPriceTRY?: number;
  matchConfidence?: number;
  computedAt?: number;
};

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function isValidProductId(productId: string) {
  return PRODUCT_ID_PATTERN.test(productId);
}

export function buildVerdictId(args: {
  productId: string;
  userPriceTRY: number;
  matchConfidence?: number;
  computedAt: number;
}) {
  return [
    VERDICT_ID_PREFIX,
    args.productId,
    Math.round(args.userPriceTRY * 100),
    args.matchConfidence === undefined
      ? UNKNOWN_MATCH_CONFIDENCE
      : Math.round(clamp(args.matchConfidence) * 1000),
    Math.round(args.computedAt),
  ].join(":");
}

export function parseVerdictId(verdictId: string): ParsedVerdictId | null {
  if (verdictId.startsWith(LEGACY_VERDICT_ID_PREFIX)) {
    const productId = verdictId.slice(LEGACY_VERDICT_ID_PREFIX.length);
    return isValidProductId(productId) ? { productId } : null;
  }

  const parts = verdictId.split(":");

  if (parts.length !== 5) {
    return null;
  }

  const [prefix, productId, priceMinorRaw, matchConfidenceRaw, computedAtRaw] =
    parts;

  if (
    prefix !== VERDICT_ID_PREFIX ||
    !productId ||
    !priceMinorRaw ||
    !matchConfidenceRaw ||
    !computedAtRaw ||
    !isValidProductId(productId)
  ) {
    return null;
  }

  const priceMinor = Number(priceMinorRaw);
  const computedAt = Number(computedAtRaw);

  if (
    !Number.isSafeInteger(priceMinor) ||
    priceMinor < 0 ||
    priceMinor > MAX_PUBLIC_PRICE_MINOR_VALUE ||
    !Number.isSafeInteger(computedAt) ||
    computedAt < 0
  ) {
    return null;
  }

  if (matchConfidenceRaw === UNKNOWN_MATCH_CONFIDENCE) {
    return {
      productId,
      userPriceTRY: priceMinor / 100,
      computedAt,
    };
  }

  const matchConfidencePermille = Number(matchConfidenceRaw);

  if (
    !Number.isInteger(matchConfidencePermille) ||
    matchConfidencePermille < 0 ||
    matchConfidencePermille > 1000
  ) {
    return null;
  }

  return {
    productId,
    userPriceTRY: priceMinor / 100,
    matchConfidence: matchConfidencePermille / 1000,
    computedAt,
  };
}
