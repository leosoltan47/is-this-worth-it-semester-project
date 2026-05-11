import type { AppLanguage } from "../i18n/translations";
import { formatMoney } from "../utils/format";
import type { CurrencyCode, FxSnapshot } from "./types";

export function convertPrice(
  value: number,
  fromCurrency: CurrencyCode,
  targetCurrency: CurrencyCode,
  fx: FxSnapshot,
) {
  if (fromCurrency === targetCurrency) {
    return value;
  }

  if (fromCurrency === "USD" && targetCurrency === "TRY") {
    return value * fx.rate;
  }

  return value / fx.rate;
}

export function formatMarketMoney(
  valueTRY: number,
  currency: CurrencyCode,
  fx: FxSnapshot,
  language: AppLanguage,
) {
  const displayValue =
    currency === "USD" ? convertPrice(valueTRY, "TRY", "USD", fx) : valueTRY;

  return formatMoney(displayValue, currency, language);
}
