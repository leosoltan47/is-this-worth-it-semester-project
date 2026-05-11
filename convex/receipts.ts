import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  internal,
} from "./convexCompat";
import { v } from "convex/values";

export type ReceiptLineItem = {
  id: string;
  name: string;
  price: number;
  currency: string;
  quantity?: number;
  matchedProductId?: string;
};

export type ReceiptExtractionResult = {
  fileId: string;
  locale: string;
  storeName: string;
  purchasedAt: number;
  lineItems: ReceiptLineItem[];
  status: "success" | "needs_review" | "error";
  redactionsApplied: string[];
  ocrTextPreview?: string;
};

const defaultStoreName = "Receipt upload";
const ocrPreviewLimit = 240;

export const getSessionByFileId = internalQuery({
  args: {
    fileId: v.string(),
  },
  handler: async (ctx, args) => {
    return ctx.db
      .query("receiptSessions")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .unique();
  },
});

export const saveProcessedSession = internalMutation({
  args: {
    fileId: v.string(),
    locale: v.string(),
    storeName: v.string(),
    purchasedAt: v.number(),
    lineItems: v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        price: v.number(),
        currency: v.string(),
        quantity: v.optional(v.number()),
        matchedProductId: v.optional(v.string()),
      }),
    ),
    status: v.union(
      v.literal("success"),
      v.literal("needs_review"),
      v.literal("error"),
    ),
    redactionsApplied: v.array(v.string()),
    ocrTextRedacted: v.optional(v.string()),
    sourceImageDeletedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("receiptSessions")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .unique();

    if (!session) {
      throw new Error(`Receipt upload session not found for ${args.fileId}`);
    }

    await ctx.db.patch(session._id, {
      status: "processed",
      locale: args.locale,
      storeName: args.storeName,
      purchasedAt: args.purchasedAt,
      lineItems: args.lineItems,
      redactionsApplied: args.redactionsApplied,
      ...(args.ocrTextRedacted
        ? { ocrTextRedacted: args.ocrTextRedacted }
        : {}),
      ...(args.sourceImageDeletedAt
        ? { sourceImageDeletedAt: args.sourceImageDeletedAt }
        : {}),
      updatedAt: Date.now(),
    });
  },
});

export const markProcessingSession = internalMutation({
  args: {
    fileId: v.string(),
    locale: v.string(),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("receiptSessions")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .unique();

    if (!session) {
      throw new Error(`Receipt upload session not found for ${args.fileId}`);
    }

    await ctx.db.patch(session._id, {
      status: "processing",
      locale: args.locale,
      updatedAt: Date.now(),
    });
  },
});

export const saveFailedSession = internalMutation({
  args: {
    fileId: v.string(),
    errorMessage: v.string(),
    sourceImageDeletedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("receiptSessions")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .unique();

    if (!session) {
      throw new Error(`Receipt upload session not found for ${args.fileId}`);
    }

    await ctx.db.patch(session._id, {
      status: "failed",
      processingError: args.errorMessage,
      ...(args.sourceImageDeletedAt
        ? { sourceImageDeletedAt: args.sourceImageDeletedAt }
        : {}),
      updatedAt: Date.now(),
    });
  },
});

export const confirmReview = mutation({
  args: {
    fileId: v.string(),
    storeName: v.string(),
    lineItems: v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        price: v.number(),
        currency: v.string(),
        quantity: v.optional(v.number()),
        matchedProductId: v.optional(v.string()),
      }),
    ),
  },
  handler: async (ctx, args): Promise<ReceiptExtractionResult> => {
    const session = await ctx.db
      .query("receiptSessions")
      .withIndex("by_fileId", (q) => q.eq("fileId", args.fileId))
      .unique();

    if (!session) {
      throw new Error(`Receipt upload session not found for ${args.fileId}`);
    }

    const storeName =
      args.storeName.trim() || session.storeName || defaultStoreName;

    await ctx.db.patch(session._id, {
      status: "confirmed",
      storeName,
      lineItems: args.lineItems,
      updatedAt: Date.now(),
    });

    return {
      fileId: args.fileId,
      locale: session.locale ?? "en",
      storeName,
      purchasedAt: session.purchasedAt ?? Date.now(),
      lineItems: args.lineItems,
      status: "success",
      redactionsApplied: session.redactionsApplied ?? [],
      ocrTextPreview: buildPreview(session.ocrTextRedacted),
    };
  },
});

export const process = action({
  args: {
    fileId: v.string(),
    locale: v.string(),
  },
  handler: async (ctx, args): Promise<ReceiptExtractionResult> => {
    return ctx.runAction(internal.receiptsNode.processReceipt, args);
  },
});

function buildPreview(text: string | undefined) {
  if (!text) {
    return undefined;
  }

  const collapsed = text.replace(/\s+/g, " ").trim();

  return collapsed.length <= ocrPreviewLimit
    ? collapsed
    : `${collapsed.slice(0, ocrPreviewLimit).trimEnd()}…`;
}
