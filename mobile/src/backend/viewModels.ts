import type {
  Offer,
  PriceVerdict,
  ProductCandidate,
  ReceiptLineItem,
  ScanHistoryEntry,
} from "./types";
import type { AppLanguage } from "../i18n/translations";
import { t } from "../i18n";
import type {
  HistoryEntry,
  MatchCandidate,
  OcrLineItem,
  VerdictSummary,
} from "../types";
import { formatDateTime, formatMoney, formatPercent } from "../utils/format";
import { formatMarketMoney } from "./market";

function formatReceiptMoney(
  value: number,
  currency: string,
  language: AppLanguage,
): string {
  if (currency === "USD" || currency === "TRY") {
    return formatMoney(value, currency, language);
  }

  return `${value.toFixed(2)} ${currency}`;
}

function humanizeReasonCode(code: string): string {
  const translationMap: Record<string, string> = {
    "offer-count-sufficient": "reason.offerCountSufficient",
    "offer-count-thin": "reason.offerCountThin",
    "not-enough-offers": "reason.notEnoughOffers",
    "fresh-offers": "reason.freshOffers",
    "stale-offers": "reason.staleOffers",
    "source-diversity-ok": "reason.sourceDiversityOk",
    "source-diversity-thin": "reason.sourceDiversityThin",
    "match-confidence-high": "reason.matchConfidenceHigh",
    "match-confidence-limited": "reason.matchConfidenceLimited",
    "confidence-too-low": "reason.confidenceTooLow",
  };

  return translationMap[code] ?? code;
}

function localizeCategory(category: string, language: AppLanguage): string {
  const key = `category.${category}`;
  const translated = t(key, language);

  if (translated !== key) {
    return translated;
  }

  return category
    .split(/[-_]/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function buildVerdictSummary(
  verdict: PriceVerdict,
  language: AppLanguage,
): string {
  const absolutePercent = formatPercent(verdict.deltaPct, language).replace(
    /^[+-]/,
    "",
  );

  if (verdict.verdictLabel === "good") {
    return t("verdict.summaryGood", language, { percent: absolutePercent });
  }

  if (verdict.verdictLabel === "ripoff") {
    return t("verdict.summaryRipoff", language, { percent: absolutePercent });
  }

  if (verdict.verdictLabel === "insufficient") {
    return t("verdict.summaryInsufficient", language);
  }

  return t("verdict.summaryAverage", language);
}

function buildFreshnessSummary(
  verdict: PriceVerdict,
  offers: Offer[],
  language: AppLanguage,
) {
  const latestOffer =
    verdict.latestOfferFetchedAt ??
    offers.slice().sort((left, right) => right.fetchedAt - left.fetchedAt)[0]
      ?.fetchedAt;
  const fxDate = formatDateTime(verdict.fx.syncedAt, language);

  if (verdict.latestFreshOfferFetchedAt) {
    return t("verdict.latestOfferWithFx", language, {
      offerDate: formatDateTime(verdict.latestFreshOfferFetchedAt, language),
      fxDate,
    });
  }

  if (latestOffer) {
    return t("verdict.staleOfferSetWithFx", language, {
      offerDate: formatDateTime(latestOffer, language),
      fxDate,
    });
  }

  return t("verdict.noTrackedOffersWithFx", language, { fxDate });
}

export function toOcrLineItem(
  item: ReceiptLineItem,
  storeName: string,
  language: AppLanguage,
): OcrLineItem {
  return {
    id: item.id,
    name: item.name,
    category: item.matchedProductId
      ? t("receipt.categoryMatched", language)
      : t("receipt.categoryGeneric", language),
    price: formatReceiptMoney(item.price, item.currency, language),
    quantity: item.quantity ? `${item.quantity}x` : "1x",
    storeHint: storeName,
  };
}

export function toMatchCandidate(
  candidate: ProductCandidate,
  language: AppLanguage,
): MatchCandidate {
  return {
    id: candidate.id,
    title: candidate.canonicalName,
    subtitle: [candidate.brand, localizeCategory(candidate.category, language)]
      .filter(Boolean)
      .join(" · "),
    detailChips: [
      candidate.unitLabel,
      t("match.confidenceChip", language, {
        percent: Math.round(candidate.confidence * 100),
      }),
    ].filter((value): value is string => Boolean(value)),
  };
}

export function toHistoryEntry(
  entry: ScanHistoryEntry,
  language: AppLanguage,
): HistoryEntry {
  return {
    id: entry.id,
    title: entry.productName,
    store: entry.storeName,
    total: formatMoney(entry.totalTRY, "TRY", language),
    scannedAt: formatDateTime(entry.createdAt, language),
    label: entry.verdictLabel,
    delta: formatPercent(entry.priceDeltaPct, language),
    itemCount: 1,
  };
}

export function toVerdictSummary(
  verdict: PriceVerdict,
  offers: Offer[],
  language: AppLanguage,
): VerdictSummary {
  const cheapestOffer =
    verdict.cheapestOffer ??
    offers
      .filter((offer) => offer.isFresh)
      .reduce<Offer | null>((cheapest, offer) => {
        if (!cheapest || offer.priceTRY < cheapest.priceTRY) {
          return offer;
        }

        return cheapest;
      }, null);
  const latestOffers = [...offers].sort(
    (left, right) => right.fetchedAt - left.fetchedAt,
  );

  return {
    id: verdict.id,
    store: cheapestOffer?.storeName ?? t("verdict.noTrackedOffer", language),
    scannedAt: formatDateTime(verdict.computedAt, language),
    total:
      verdict.userCurrency === "USD"
        ? formatMoney(verdict.userPriceUSD, "USD", language)
        : formatMoney(verdict.userPriceTRY, "TRY", language),
    totalDelta: formatPercent(verdict.deltaPct, language),
    label: verdict.verdictLabel,
    confidence: `${Math.round(verdict.confidenceScore * 100)}%`,
    headline: verdict.productName,
    summary: buildVerdictSummary(verdict, language),
    cheapestStore:
      cheapestOffer?.storeName ?? t("verdict.noTrackedOffer", language),
    cheapestPrice: cheapestOffer
      ? formatMarketMoney(
          cheapestOffer.priceTRY,
          verdict.userCurrency,
          verdict.fx,
          language,
        )
      : t("verdict.noTrackedOffer", language),
    freshness: buildFreshnessSummary(verdict, offers, language),
    reasons: verdict.reasonCodes.map((code) =>
      t(humanizeReasonCode(code), language),
    ),
    breakdown: [
      {
        itemId: verdict.productId,
        label: verdict.verdictLabel,
        paid:
          verdict.userCurrency === "USD"
            ? formatMoney(verdict.userPriceUSD, "USD", language)
            : formatMoney(verdict.userPriceTRY, "TRY", language),
        average: formatMarketMoney(
          verdict.medianTRY,
          verdict.userCurrency,
          verdict.fx,
          language,
        ),
        best: formatMarketMoney(
          verdict.bestTRY,
          verdict.userCurrency,
          verdict.fx,
          language,
        ),
        note: buildVerdictSummary(verdict, language),
      },
    ],
    recentOffers: latestOffers.slice(0, 3).map((offer) => ({
      store: offer.storeName,
      price: formatMarketMoney(
        offer.priceTRY,
        verdict.userCurrency,
        verdict.fx,
        language,
      ),
      capturedAt: offer.isStale
        ? t("verdict.staleOfferDate", language, {
            date: formatDateTime(offer.fetchedAt, language),
          })
        : formatDateTime(offer.fetchedAt, language),
    })),
  };
}
