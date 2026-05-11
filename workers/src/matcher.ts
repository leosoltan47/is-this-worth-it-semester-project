import {
  CandidateScore,
  CatalogProductSnapshot,
  MatchResult,
  NormalizedOffer,
  ProductCandidateIndex,
} from "./types.js";
import { normalizeCatalogProduct } from "./normalization.js";

function roundScore(score: number) {
  return Number(Math.max(0, Math.min(1, score)).toFixed(3));
}

function scoreTokenSets(offerTokens: string[], productTokens: string[]) {
  const offerSet = new Set(offerTokens);
  const productSet = new Set(productTokens);
  let intersection = 0;

  for (const token of offerSet) {
    if (productSet.has(token)) {
      intersection += 1;
    }
  }

  const union = new Set([...offerSet, ...productSet]).size || 1;
  const coverage = productTokens.length === 0 ? 0 : intersection / productTokens.length;
  const jaccard = intersection / union;

  return { coverage, jaccard };
}

function scoreCandidate(offer: NormalizedOffer, product: ProductCandidateIndex) {
  const { coverage, jaccard } = scoreTokenSets(offer.tokens, product.tokens);
  const brandBonus =
    offer.brandToken && product.brandToken && offer.brandToken === product.brandToken ? 0.2 : 0;
  const unitBonus =
    offer.unitToken && product.unitToken && offer.unitToken === product.unitToken ? 0.15 : 0;
  const unitPenalty =
    offer.unitToken && product.unitToken && offer.unitToken !== product.unitToken ? 0.15 : 0;

  return roundScore(jaccard * 0.65 + coverage * 0.15 + brandBonus + unitBonus - unitPenalty);
}

export function buildProductIndex(products: CatalogProductSnapshot[]) {
  return products.map((product) => normalizeCatalogProduct(product));
}

export function matchOfferToCatalog(
  offer: NormalizedOffer,
  products: ProductCandidateIndex[],
  threshold = 0.62,
): MatchResult {
  const candidates = products
    .map((product) => ({
      productSlug: product.productSlug,
      productName: product.productName,
      score: scoreCandidate(offer, product),
      product,
    }))
    .sort((left, right) => right.score - left.score);

  const topCandidates: CandidateScore[] = candidates.slice(0, 3).map((candidate) => ({
    productSlug: candidate.productSlug,
    productName: candidate.productName,
    score: candidate.score,
  }));
  const best = candidates[0];

  if (!best || best.score < threshold) {
    return {
      matched: false,
      score: best?.score ?? 0,
      topCandidates,
    };
  }

  return {
    matched: true,
    score: best.score,
    product: best.product,
    topCandidates,
  };
}
