import { createHash } from "node:crypto";

import { ParsedOffer } from "./types.js";

function hash(value: string) {
  return createHash("sha1").update(value).digest("hex").slice(0, 16);
}

export function buildOfferFingerprint(offer: ParsedOffer) {
  return offer.sourceItemId || hash(`${offer.sourceSlug}:${offer.title}:${offer.sourceUrl}`);
}

export function buildDedupeKey(offer: ParsedOffer, normalizedKey: string) {
  return hash(
    [
      offer.sourceSlug,
      offer.storeSlug,
      offer.sourceItemId,
      normalizedKey,
      offer.priceOriginal,
      offer.currencyOriginal,
    ].join("|"),
  );
}

export function dedupeOffers(offers: ParsedOffer[]) {
  const deduped = new Map<string, ParsedOffer>();

  for (const offer of offers) {
    const key = buildOfferFingerprint(offer);
    const existing = deduped.get(key);

    if (!existing) {
      deduped.set(key, offer);
      continue;
    }

    if ((offer.inStock ?? false) && existing.inStock === false) {
      deduped.set(key, offer);
      continue;
    }

    if (offer.fetchedAt > existing.fetchedAt) {
      deduped.set(key, offer);
      continue;
    }

    if (offer.fetchedAt === existing.fetchedAt && offer.priceOriginal < existing.priceOriginal) {
      deduped.set(key, offer);
    }
  }

  return {
    offers: [...deduped.values()],
    droppedCount: offers.length - deduped.size,
  };
}
