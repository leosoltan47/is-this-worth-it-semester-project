"use node";

import { internal, internalAction } from "./convexCompat";
import { v } from "convex/values";

import { demoProducts, processDemoReceipt } from "./demoData";
import type { ReceiptExtractionResult, ReceiptLineItem } from "./receipts";

type StructuredReceiptDraft = {
  storeName: string;
  purchasedAt: number;
  lineItems: ReceiptLineItem[];
  status: "success" | "needs_review" | "error";
};

const defaultStoreName = "Receipt upload";
const ocrPreviewLimit = 240;

export const processReceipt = internalAction({
  args: {
    fileId: v.string(),
    locale: v.string(),
  },
  handler: async (ctx, args): Promise<ReceiptExtractionResult> => {
    const session = await ctx.runQuery(internal.receipts.getSessionByFileId, {
      fileId: args.fileId,
    });

    if (!session) {
      throw new Error(`Receipt upload session not found for ${args.fileId}`);
    }

    if (!session.storageId) {
      throw new Error("Receipt image has not been uploaded yet.");
    }

    let sourceImageDeletedAt: number | undefined;

    try {
      await ctx.runMutation(internal.receipts.markProcessingSession, {
        fileId: args.fileId,
        locale: args.locale,
      });

      const uploadedFile = await ctx.storage.get(session.storageId);

      if (!uploadedFile) {
        throw new Error("Uploaded receipt image was not found in storage.");
      }

      const arrayBuffer = await uploadedFile.arrayBuffer();
      const imageBase64 = Buffer.from(arrayBuffer).toString("base64");
      const mimeType = session.mimeType ?? "image/jpeg";

      const redactedResult = await extractReceiptText({
        fileId: args.fileId,
        locale: args.locale,
        imageBase64,
        mimeType,
      });
      const draft = await structureReceipt({
        locale: args.locale,
        redactedText: redactedResult.text,
      });
      const extraction = {
        fileId: args.fileId,
        locale: args.locale,
        storeName: draft.storeName,
        purchasedAt: draft.purchasedAt,
        lineItems: draft.lineItems,
        status: draft.status,
        redactionsApplied: redactedResult.tags,
        ocrTextPreview: buildPreview(redactedResult.text),
      } satisfies ReceiptExtractionResult;

      await ctx.storage.delete(session.storageId);
      sourceImageDeletedAt = Date.now();

      await ctx.runMutation(internal.receipts.saveProcessedSession, {
        fileId: extraction.fileId,
        locale: extraction.locale,
        storeName: extraction.storeName,
        purchasedAt: extraction.purchasedAt,
        lineItems: extraction.lineItems,
        status: extraction.status,
        redactionsApplied: extraction.redactionsApplied,
        ocrTextRedacted: redactedResult.text,
        sourceImageDeletedAt,
      });

      return extraction;
    } catch (error) {
      try {
        await ctx.storage.delete(session.storageId);
        sourceImageDeletedAt = Date.now();
      } catch {
        sourceImageDeletedAt = undefined;
      }

      await ctx.runMutation(internal.receipts.saveFailedSession, {
        fileId: args.fileId,
        errorMessage: getErrorMessage(error),
        sourceImageDeletedAt,
      });

      throw error;
    }
  },
});

function getEnv(name: string) {
  return (
    globalThis as typeof globalThis & {
      process?: {
        env?: Record<string, string | undefined>;
      };
    }
  ).process?.env?.[name];
}

async function readErrorBodyPreview(response: Response) {
  try {
    const body = (await response.text()).trim();

    if (!body) {
      return "";
    }

    return ` Body: ${body.slice(0, 500)}`;
  } catch {
    return "";
  }
}

async function extractReceiptText({
  fileId,
  locale,
  imageBase64,
  mimeType,
}: {
  fileId: string;
  locale: string;
  imageBase64: string;
  mimeType: string;
}) {
  const visionApiKey =
    getEnv("GOOGLE_CLOUD_VISION_API_KEY") ?? getEnv("GOOGLE_VISION_API_KEY");

  if (!visionApiKey) {
    const demoResult = processDemoReceipt({ fileId, locale });
    const demoText = demoResult.lineItems
      .map((item) => `${item.name} ${item.price.toFixed(2)} ${item.currency}`)
      .join("\n");

    return {
      text: redactSensitiveText(
        `DEMO RECEIPT\n${demoResult.storeName}\n${demoText}`,
      ).text,
      tags: ["demo_fallback"],
    };
  }

  const response = await fetch(
    `https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(visionApiKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        requests: [
          {
            image: {
              content: imageBase64,
            },
            features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
            imageContext: {
              languageHints: resolveLanguageHints(locale, mimeType),
            },
          },
        ],
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await readErrorBodyPreview(response);
    throw new Error(
      `Vision OCR request failed with status ${response.status}.${errorBody}`,
    );
  }

  const payload = (await response.json()) as {
    responses?: Array<{
      error?: { message?: string };
      fullTextAnnotation?: { text?: string };
      textAnnotations?: Array<{ description?: string }>;
    }>;
  };
  const result = payload.responses?.[0];

  if (result?.error?.message) {
    throw new Error(result.error.message);
  }

  const rawText =
    result?.fullTextAnnotation?.text ??
    result?.textAnnotations?.[0]?.description ??
    "";

  if (!rawText.trim()) {
    return {
      text: "",
      tags: [],
    };
  }

  return redactSensitiveText(rawText);
}

async function structureReceipt({
  locale,
  redactedText,
}: {
  locale: string;
  redactedText: string;
}): Promise<StructuredReceiptDraft> {
  if (!redactedText.trim()) {
    return {
      storeName: defaultStoreName,
      purchasedAt: Date.now(),
      lineItems: [],
      status: "error",
    };
  }

  const geminiApiKey = getEnv("GEMINI_API_KEY") ?? getEnv("GOOGLE_API_KEY");

  if (!geminiApiKey) {
    return heuristicReceiptStructuring(redactedText, "needs_review");
  }

  const model = getEnv("GEMINI_RECEIPT_MODEL") ?? "gemini-2.5-flash";
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": geminiApiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: [
                  "Extract this receipt into structured JSON.",
                  "The OCR text is already privacy-redacted. Do not restore redacted values.",
                  "Only include purchasable line items. Exclude totals, VAT, payment methods, change, cashier names, phone numbers, and card fragments.",
                  "Infer TRY when the receipt uses TL or ₺. Use USD only when it clearly refers to dollars.",
                  `Receipt locale: ${locale}`,
                  "OCR text:",
                  redactedText,
                ].join("\n\n"),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseJsonSchema: {
            type: "object",
            properties: {
              storeName: { type: "string" },
              purchasedAt: { type: "string" },
              lineItems: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    price: { type: "number" },
                    currency: { type: "string" },
                    quantity: { type: "number" },
                  },
                  required: ["name", "price", "currency"],
                },
              },
            },
            required: ["storeName", "lineItems"],
          },
        },
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await readErrorBodyPreview(response);
    throw new Error(
      `Gemini receipt structuring failed with status ${response.status}.${errorBody}`,
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  const jsonText = payload.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!jsonText) {
    return heuristicReceiptStructuring(redactedText, "needs_review");
  }

  try {
    const structured = JSON.parse(jsonText) as {
      storeName?: string;
      purchasedAt?: string;
      lineItems?: Array<{
        name?: string;
        price?: number;
        currency?: string;
        quantity?: number;
      }>;
    };
    const lineItems = normalizeLineItems(structured.lineItems ?? []);

    if (lineItems.length === 0) {
      return heuristicReceiptStructuring(redactedText, "needs_review");
    }

    return {
      storeName: structured.storeName?.trim() || inferStoreName(redactedText),
      purchasedAt: parseReceiptTimestamp(structured.purchasedAt, redactedText),
      lineItems,
      status: "success",
    };
  } catch {
    return heuristicReceiptStructuring(redactedText, "needs_review");
  }
}

function heuristicReceiptStructuring(
  redactedText: string,
  status: "success" | "needs_review" | "error",
): StructuredReceiptDraft {
  const lines = redactedText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const currency = inferCurrency(redactedText);
  const lineItems = lines
    .filter((line) => isLikelyLineItem(line))
    .map((line, index) => parseReceiptLine(line, index, currency))
    .filter((item): item is ReceiptLineItem => Boolean(item));

  return {
    storeName: inferStoreName(redactedText),
    purchasedAt: parseReceiptTimestamp(undefined, redactedText),
    lineItems,
    status: lineItems.length > 0 ? status : "error",
  };
}

function parseReceiptLine(
  line: string,
  index: number,
  fallbackCurrency: string,
): ReceiptLineItem | null {
  const match = line.match(
    /^(.*?)(?:\s+|\.{2,})([$₺]?\d[\d.,]*)(?:\s*(TRY|TL|₺|USD|\$))?$/i,
  );

  if (!match) {
    return null;
  }

  const [, rawName, rawPrice, rawCurrency] = match;
  const price = parseNumericValue(rawPrice);

  if (!Number.isFinite(price) || price <= 0) {
    return null;
  }

  const quantityMatch = rawName.match(/(?:^|\s)(\d+)\s*[xX](?:\s|$)/);
  const quantity = quantityMatch
    ? Number.parseInt(quantityMatch[1], 10)
    : undefined;
  const name = rawName
    .replace(/(?:^|\s)\d+\s*[xX](?:\s|$)/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!name || isSummaryLine(name)) {
    return null;
  }

  return {
    id: `line-${index + 1}`,
    name,
    price,
    currency: normalizeCurrency(rawCurrency ?? fallbackCurrency),
    quantity,
    matchedProductId: matchDemoProductId(name),
  };
}

function normalizeLineItems(
  lineItems: Array<{
    name?: string;
    price?: number;
    currency?: string;
    quantity?: number;
  }>,
): ReceiptLineItem[] {
  return lineItems
    .map((item, index) => {
      const name = item.name?.trim();
      const price = Number(item.price);

      if (
        !name ||
        !Number.isFinite(price) ||
        price <= 0 ||
        isSummaryLine(name)
      ) {
        return null;
      }

      const normalizedItem: ReceiptLineItem = {
        id: `line-${index + 1}`,
        name,
        price,
        currency: normalizeCurrency(item.currency),
      };

      if (
        typeof item.quantity === "number" &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
      ) {
        normalizedItem.quantity = item.quantity;
      }

      const matchedProductId = matchDemoProductId(name);

      if (matchedProductId) {
        normalizedItem.matchedProductId = matchedProductId;
      }

      return normalizedItem;
    })
    .filter((item): item is ReceiptLineItem => item !== null);
}

function resolveLanguageHints(locale: string, mimeType: string) {
  const baseHints =
    locale === "tr"
      ? ["tr", "en"]
      : locale === "ru"
        ? ["ru", "en"]
        : ["en", "tr", "ru"];

  return mimeType.includes("png") ? [...baseHints, "az"] : baseHints;
}

function inferStoreName(text: string) {
  const firstMeaningfulLine = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !/\d{2,}/.test(line));

  return firstMeaningfulLine ?? defaultStoreName;
}

function inferCurrency(text: string) {
  return /\bUSD\b|\$/i.test(text) ? "USD" : "TRY";
}

function normalizeCurrency(value: string | undefined) {
  return value && /\bUSD\b|\$/i.test(value) ? "USD" : "TRY";
}

function parseReceiptTimestamp(
  value: string | undefined,
  fallbackText: string,
) {
  if (value) {
    const parsed = Date.parse(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  const textMatch = fallbackText.match(
    /\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?\b/,
  );

  if (!textMatch) {
    return Date.now();
  }

  const [, day, month, year, hour = "12", minute = "00"] = textMatch;
  const normalizedYear = year.length === 2 ? `20${year}` : year;

  return Date.UTC(
    Number.parseInt(normalizedYear, 10),
    Number.parseInt(month, 10) - 1,
    Number.parseInt(day, 10),
    Number.parseInt(hour, 10),
    Number.parseInt(minute, 10),
  );
}

function redactSensitiveText(text: string) {
  const tags = new Set<string>();
  let redacted = text;

  const replacements: Array<{
    tag: string;
    replacement: string;
    matcher: RegExp;
    predicate?: (value: string) => boolean;
  }> = [
    {
      tag: "email",
      replacement: "[REDACTED_EMAIL]",
      matcher: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    },
    {
      tag: "card_fragment",
      replacement: "[REDACTED_CARD]",
      matcher: /\b(?:\*{4,}|x{4,}|X{4,})[-\s]*\d{4}\b/g,
    },
    {
      tag: "card_fragment",
      replacement: "[REDACTED_CARD]",
      matcher: /\b(?:\d[ -]*?){12,19}\b/g,
      predicate: (value) => value.replace(/\D/g, "").length >= 12,
    },
    {
      tag: "customer_id",
      replacement: "$1[REDACTED_ID]",
      matcher:
        /\b(customer|client|member|loyalty|account|acct|id\s*no|kimlik|musteri|müsteri|kart)\b\s*[:#-]?\s*[A-Z0-9-]{4,}/gi,
    },
    {
      tag: "phone",
      replacement: "[REDACTED_PHONE]",
      matcher: /\+?\d[\d\s().-]{7,}\d/g,
      predicate: (value) => {
        const digits = value.replace(/\D/g, "").length;
        return digits >= 8 && digits <= 15;
      },
    },
  ];

  for (const rule of replacements) {
    redacted = redacted.replace(
      rule.matcher,
      (value, group1: string | undefined) => {
        if (rule.predicate && !rule.predicate(value)) {
          return value;
        }

        tags.add(rule.tag);

        if (rule.replacement === "$1[REDACTED_ID]") {
          return `${group1 ?? ""} [REDACTED_ID]`.trim();
        }

        return rule.replacement;
      },
    );
  }

  return {
    text: redacted,
    tags: [...tags],
  };
}

function isLikelyLineItem(line: string) {
  return /\d/.test(line) && !isSummaryLine(line);
}

function isSummaryLine(line: string) {
  return /\b(total|subtotal|vat|kdv|tax|discount|change|cash|card|payment|balance|toplam)\b/i.test(
    line,
  );
}

function parseNumericValue(value: string) {
  const numeric = value.replace(/[^\d.,]/g, "");
  const lastComma = numeric.lastIndexOf(",");
  const lastDot = numeric.lastIndexOf(".");
  const normalized =
    lastComma > lastDot
      ? numeric.replace(/\./g, "").replace(",", ".")
      : numeric.replace(/,/g, "");

  return Number.parseFloat(normalized);
}

function matchDemoProductId(name: string) {
  const normalizedName = normalizeForMatch(name);
  const match = demoProducts.find((product) => {
    const haystack = normalizeForMatch(
      `${product.canonicalName} ${product.brand ?? ""} ${product.unitLabel ?? ""}`,
    );

    return (
      haystack.includes(normalizedName) || normalizedName.includes(haystack)
    );
  });

  return match?.id;
}

function normalizeForMatch(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildPreview(text: string | undefined) {
  if (!text) {
    return undefined;
  }

  const collapsed = text.replace(/\s+/g, " ").trim();

  return collapsed.length <= ocrPreviewLimit
    ? collapsed
    : `${collapsed.slice(0, ocrPreviewLimit).trimEnd()}…`;
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Unknown receipt processing error";
}
