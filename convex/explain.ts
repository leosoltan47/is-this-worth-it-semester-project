import {
  action,
  internal,
  internalQuery,
} from "./convexCompat";
import { v } from "convex/values";

import { explainCatalogVerdict } from "./catalog";
import {
  SupportedLanguage,
  assertOptionalQuestion,
  assertSupportedLanguage,
  assertVerdictId,
} from "./publicValidation";

type ExplanationCitation = {
  storeName: string;
  priceTRY: number;
  fetchedAt: number;
  sourceUrl?: string;
};

type ExplanationResponse = {
  verdictId: string;
  answer: string;
  citations: ExplanationCitation[];
  dataSource?: string;
};

export const baselineVerdict = internalQuery({
  args: {
    verdictId: v.string(),
    question: v.optional(v.string()),
    language: SupportedLanguage,
  },
  handler: async (ctx, args) => {
    assertVerdictId(args.verdictId);
    assertSupportedLanguage(args.language);
    assertOptionalQuestion(args.question);

    return explainCatalogVerdict(ctx, {
      verdictId: args.verdictId,
      question: args.question,
      language: args.language,
    });
  },
});

export const verdict = action({
  args: {
    verdictId: v.string(),
    question: v.optional(v.string()),
    language: SupportedLanguage,
  },
  handler: async (ctx, args): Promise<ExplanationResponse> => {
    assertVerdictId(args.verdictId);
    assertSupportedLanguage(args.language);
    assertOptionalQuestion(args.question);

    const baseline = (await ctx.runQuery(internal.explain.baselineVerdict, {
      verdictId: args.verdictId,
      question: args.question,
      language: args.language,
    })) as ExplanationResponse;

    return explainWithGemini(args, baseline);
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

    return body ? ` Body: ${body.slice(0, 500)}` : "";
  } catch {
    return "";
  }
}

function buildGeminiPrompt(
  args: {
    question?: string;
    language: "en" | "tr" | "ru";
  },
  baseline: ExplanationResponse,
) {
  const citations = baseline.citations.map((citation, index) => ({
    id: index + 1,
    storeName: citation.storeName,
    priceTRY: citation.priceTRY,
    fetchedAt: new Date(citation.fetchedAt).toISOString(),
    sourceUrl: citation.sourceUrl ?? null,
  }));

  return [
    "You explain price verdicts for a North Cyprus receipt price-checking app.",
    "Use only the provided verdict summary and citations. Do not invent stores, prices, URLs, dates, discounts, or product facts.",
    "If the user's question asks for information not present in the citations, say the app does not have enough data for that detail.",
    "Keep the answer concise, practical, and in the requested language.",
    `Requested language: ${args.language}`,
    `User question: ${args.question?.trim() || "Explain this verdict."}`,
    "Baseline verdict summary:",
    baseline.answer,
    "Citations JSON:",
    JSON.stringify(citations),
  ].join("\n\n");
}

async function explainWithGemini(
  args: {
    question?: string;
    language: "en" | "tr" | "ru";
  },
  baseline: ExplanationResponse,
): Promise<ExplanationResponse> {
  const geminiApiKey = getEnv("GEMINI_API_KEY") ?? getEnv("GOOGLE_API_KEY");

  if (!geminiApiKey) {
    return baseline;
  }

  const model = getEnv("GEMINI_EXPLANATION_MODEL") ?? "gemini-2.5-flash";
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
                text: buildGeminiPrompt(args, baseline),
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 320,
        },
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await readErrorBodyPreview(response);
    throw new Error(
      `Gemini explanation failed with status ${response.status}.${errorBody}`,
    );
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };
  const answer = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text)
    .filter((text): text is string => Boolean(text?.trim()))
    .join("\n")
    .trim();

  if (!answer) {
    return baseline;
  }

  return {
    ...baseline,
    answer,
  };
}
