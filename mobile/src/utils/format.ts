import type { CurrencyCode } from '../backend/types';
import type { AppLanguage } from '../i18n/translations';

const localeByLanguage: Record<AppLanguage, string> = {
  en: 'en-US',
  tr: 'tr-TR',
  ru: 'ru-RU',
};

export function formatMoney(value: number, currency: CurrencyCode, language: AppLanguage): string {
  return new Intl.NumberFormat(localeByLanguage[language], {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(value);
}

export function parseFormattedNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  const isNegative = trimmed.includes('-');
  const numeric = trimmed.replace(/[^\d.,]/g, '');
  if (!numeric) {
    return null;
  }

  const lastComma = numeric.lastIndexOf(',');
  const lastDot = numeric.lastIndexOf('.');
  const normalized = lastComma > lastDot
    ? numeric.replace(/\./g, '').replace(',', '.')
    : numeric.replace(/,/g, '');

  const parsed = Number.parseFloat(normalized);
  if (!Number.isFinite(parsed)) {
    return null;
  }

  return isNegative ? -parsed : parsed;
}

export function formatDateTime(timestamp: number, language: AppLanguage): string {
  return new Intl.DateTimeFormat(localeByLanguage[language], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatPercent(value: number, language: AppLanguage): string {
  const absoluteValue = new Intl.NumberFormat(localeByLanguage[language], {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(Math.abs(value));

  if (value > 0) {
    return `+${absoluteValue}`;
  }

  if (value < 0) {
    return `-${absoluteValue}`;
  }

  return absoluteValue;
}

export function formatMinutesLabel(value: number, language: AppLanguage): string {
  return language === 'tr'
    ? `${value} dk`
    : language === 'ru'
      ? `${value} мин`
      : `${value} min`;
}

export function formatHistoryCountLabel(value: number, language: AppLanguage): string {
  return language === 'tr'
    ? `${value} tarama`
    : language === 'ru'
      ? `${value} сканов`
      : `${value} scans`;
}
