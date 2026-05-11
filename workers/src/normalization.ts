import {
  CatalogProductSnapshot,
  NormalizedOffer,
  NormalizedProductDescriptor,
  ParsedOffer,
} from "./types.js";

const transliterationMap: Record<string, string> = {
  ı: "i",
  İ: "i",
  ş: "s",
  Ş: "s",
  ğ: "g",
  Ğ: "g",
  ü: "u",
  Ü: "u",
  ö: "o",
  Ö: "o",
  ç: "c",
  Ç: "c",
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "e",
  ж: "zh",
  з: "z",
  и: "i",
  й: "i",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "h",
  ц: "c",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "y",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
};

const synonymMap = new Map<string, string>([
  ["alci", "plaster"],
  ["siva", "plaster"],
  ["sivasi", "plaster"],
  ["shtukaturka", "plaster"],
  ["gips", "plaster"],
  ["gipsum", "plaster"],
  ["seramik", "tile"],
  ["plitki", "tile"],
  ["tile", "tile"],
  ["yapistirici", "adhesive"],
  ["adhesive", "adhesive"],
  ["klei", "adhesive"],
  ["kraska", "paint"],
  ["boya", "paint"],
  ["paint", "paint"],
  ["silikonlu", "silicone"],
  ["silikonovaya", "silicone"],
  ["silicone", "silicone"],
  ["matkap", "drill"],
  ["drill", "drill"],
  ["uc", "bit"],
  ["bit", "bit"],
]);

const stopWords = new Set([
  "ve",
  "the",
  "for",
  "ile",
  "ya",
  "new",
  "market",
  "home",
  "stok",
  "stock",
  "in",
]);

function transliterate(text: string) {
  return [...text].map((char) => transliterationMap[char] ?? char).join("");
}

export function canonicalizeText(text: string) {
  return transliterate(text.toLowerCase())
    .replace(/[^a-z0-9.,/%+\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractUnitToken(text: string) {
  const match = canonicalizeText(text).match(
    /(\d+(?:[.,]\d+)?)\s*(kg|g|l|lt|ml|mm|cm|m2|m)/,
  );

  if (!match) {
    return undefined;
  }

  const value = match[1].replace(",", ".");
  const unit = match[2] === "lt" ? "l" : match[2];
  return `${value}${unit}`;
}

export function tokenizeProductText(text: string) {
  return canonicalizeText(text)
    .replace(/\d+(?:[.,]\d+)?\s*(kg|g|l|lt|ml|mm|cm|m2|m)\b/g, " ")
    .split(/\s+/)
    .map((token) => synonymMap.get(token) ?? token)
    .filter((token) => token.length > 1 && !stopWords.has(token))
    .filter((token, index, tokens) => tokens.indexOf(token) === index)
    .sort();
}

export function normalizeDescriptor(
  title: string,
  brand?: string,
  unitLabel?: string,
): NormalizedProductDescriptor {
  const normalizedTitle = canonicalizeText(title);
  const unitToken = extractUnitToken(`${title} ${unitLabel ?? ""}`);
  const tokens = tokenizeProductText(`${brand ?? ""} ${title} ${unitLabel ?? ""}`);
  const brandToken = brand ? tokenizeProductText(brand)[0] : undefined;

  if (unitToken && !tokens.includes(unitToken)) {
    tokens.push(unitToken);
  }

  if (brandToken && !tokens.includes(brandToken)) {
    tokens.push(brandToken);
  }

  tokens.sort();

  return {
    normalizedTitle,
    normalizedKey: tokens.join(" "),
    tokens,
    unitToken,
    brandToken,
  };
}

export function normalizeOffer(offer: ParsedOffer): NormalizedOffer {
  return {
    ...offer,
    ...normalizeDescriptor(offer.title),
  };
}

export function normalizeCatalogProduct(product: CatalogProductSnapshot) {
  const descriptor = normalizeDescriptor(product.name, product.brand, product.unitLabel);

  return {
    productSlug: product.slug,
    productName: product.name,
    tokens: product.normalizedTokens?.length ? product.normalizedTokens : descriptor.tokens,
    unitToken: descriptor.unitToken,
    brandToken: descriptor.brandToken,
  };
}
