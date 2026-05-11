import {
  CurrencyCode,
  ManualFeedSnapshot,
  ParsedOffer,
  SourceRegistryEntry,
} from "./types.js";

function decodeHtml(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function stripTags(text: string) {
  return decodeHtml(text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function getAttributeValue(block: string, attributePattern: RegExp) {
  const match = block.match(attributePattern);
  return match?.[1]?.trim();
}

function parseNumber(rawValue: string) {
  const cleaned = rawValue.replace(/[^0-9,.-]/g, "");
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  const decimalSeparator = lastComma > lastDot ? "," : ".";
  const normalized =
    decimalSeparator === ","
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");

  return Number.parseFloat(normalized);
}

function normalizeCurrency(rawCurrency?: string): CurrencyCode | null {
  const value = (rawCurrency ?? "").toUpperCase();

  if (value.includes("TRY") || value.includes("TL") || value.includes("₺")) {
    return "TRY";
  }

  if (value.includes("USD") || value.includes("$")) {
    return "USD";
  }

  return null;
}

function resolveCurrency(priceText: string, rawCurrency?: string) {
  return normalizeCurrency(rawCurrency) ?? normalizeCurrency(priceText) ?? "TRY";
}

function resolveUrl(baseUrl: string, maybeRelative?: string) {
  if (!maybeRelative) {
    return baseUrl;
  }

  try {
    return new URL(maybeRelative, baseUrl).toString();
  } catch {
    return baseUrl;
  }
}

function buildParsedOffer(
  source: SourceRegistryEntry,
  fetchedAt: number,
  fields: {
    sourceItemId?: string;
    title?: string;
    sourceUrl?: string;
    price?: string | number;
    currency?: string;
    inStock?: boolean;
  },
) {
  const title = fields.title?.trim();
  const sourceItemId = fields.sourceItemId?.trim() || title;
  const priceOriginal =
    typeof fields.price === "number" ? fields.price : parseNumber(fields.price ?? "");

  if (!title || !sourceItemId || !Number.isFinite(priceOriginal)) {
    return null;
  }

  return {
    sourceSlug: source.slug,
    storeSlug: source.storeSlug,
    sourceItemId,
    title,
    sourceUrl: resolveUrl(source.baseUrl, fields.sourceUrl),
    priceOriginal,
    currencyOriginal: resolveCurrency(String(fields.price ?? ""), fields.currency),
    inStock: fields.inStock,
    fetchedAt,
  } satisfies ParsedOffer;
}

function parseHtmlCatalog(source: SourceRegistryEntry, payload: string, fetchedAt: number) {
  const offers: ParsedOffer[] = [];
  const cardPattern = /<(article|div|li)\b([^>]*)>([\s\S]*?)<\/\1>/gi;

  for (const match of payload.matchAll(cardPattern)) {
    const attributes = match[2] ?? "";
    const block = match[3] ?? "";
    const className = getAttributeValue(attributes, /class="([^"]+)"/i) ?? "";

    if (!/product|item|card/i.test(className) && !/data-sku|data-product-id|data-id/i.test(attributes)) {
      continue;
    }

    const title =
      getAttributeValue(attributes, /data-title="([^"]+)"/i) ??
      block.match(/<(h1|h2|h3|h4|a)[^>]*>([\s\S]*?)<\/\1>/i)?.[2];
    const priceText =
      getAttributeValue(attributes, /data-price="([^"]+)"/i) ??
      block.match(/<(span|div)[^>]*class="[^"]*price[^"]*"[^>]*>([\s\S]*?)<\/\1>/i)?.[2];
    const sourceUrl =
      getAttributeValue(attributes, /data-url="([^"]+)"/i) ??
      block.match(/<a[^>]*href="([^"]+)"/i)?.[1];
    const inStock = !/out[\s-]?of[\s-]?stock|stokta yok|нет в наличии/i.test(block);
    const offer = buildParsedOffer(source, fetchedAt, {
      sourceItemId:
        getAttributeValue(attributes, /data-sku="([^"]+)"/i) ??
        getAttributeValue(attributes, /data-product-id="([^"]+)"/i) ??
        getAttributeValue(attributes, /data-id="([^"]+)"/i),
      title: title ? stripTags(title) : undefined,
      sourceUrl,
      price: priceText ? stripTags(priceText) : undefined,
      inStock,
    });

    if (offer) {
      offers.push(offer);
    }
  }

  return offers;
}

function parseDelimitedFeed(
  source: SourceRegistryEntry,
  feed: ManualFeedSnapshot,
  separator: "," | "\t",
  fetchedAt: number,
) {
  const lines = feed.payload
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0].split(separator).map((header) => header.trim());

  return lines.slice(1).flatMap((line) => {
    const cells = line.split(separator).map((cell) => cell.trim());
    const record = Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));

    const offer = buildParsedOffer(source, fetchedAt, {
      sourceItemId: record.sku || record.id,
      title: record.title || record.name || record.product,
      sourceUrl: record.url || record.link,
      price: record.price || record.amount,
      currency: record.currency,
      inStock: /true|yes|1|in/i.test(record.inStock ?? ""),
    });

    return offer ? [offer] : [];
  });
}

function parseJsonFeed(source: SourceRegistryEntry, feed: ManualFeedSnapshot, fetchedAt: number) {
  const parsed = JSON.parse(feed.payload) as
    | Array<Record<string, unknown>>
    | { items?: Array<Record<string, unknown>> };
  const items = Array.isArray(parsed) ? parsed : parsed.items ?? [];

  return items.flatMap((item) => {
    const offer = buildParsedOffer(source, fetchedAt, {
      sourceItemId: String(item.sku ?? item.id ?? item.itemId ?? ""),
      title: String(item.title ?? item.name ?? item.product ?? ""),
      sourceUrl: String(item.url ?? item.link ?? ""),
      price: typeof item.price === "number" ? item.price : String(item.price ?? item.amount ?? ""),
      currency: String(item.currency ?? ""),
      inStock: Boolean(item.inStock ?? item.available ?? true),
    });

    return offer ? [offer] : [];
  });
}

export function parseSourcePayload(
  source: SourceRegistryEntry,
  payload: string,
  fetchedAt: number,
) {
  if (source.parserType === "jsonApi") {
    return parseJsonFeed(
      source,
      {
        sourceSlug: source.slug,
        storeSlug: source.storeSlug,
        format: "json",
        payload,
        active: true,
      },
      fetchedAt,
    );
  }

  return parseHtmlCatalog(source, payload, fetchedAt);
}

export function parseManualFeed(
  source: SourceRegistryEntry,
  feed: ManualFeedSnapshot,
  fetchedAt: number,
) {
  if (feed.format === "json") {
    return parseJsonFeed(source, feed, fetchedAt);
  }

  return parseDelimitedFeed(source, feed, feed.format === "tsv" ? "\t" : ",", fetchedAt);
}
