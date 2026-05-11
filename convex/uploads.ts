import { mutation } from "./convexCompat";
import { v } from "convex/values";

const RECEIPT_RETENTION_MS = 24 * 60 * 60 * 1000;

export const createReceiptUploadSession = mutation({
  args: {},
  handler: async (ctx) => {
    const uploadUrl = await ctx.storage.generateUploadUrl();
    const fileId = `receipt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const timestamp = Date.now();

    await ctx.db.insert("receiptSessions", {
      fileId,
      uploadUrl,
      status: "created",
      expiresAt: timestamp + RECEIPT_RETENTION_MS,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    return {
      fileId,
      uploadUrl,
    };
  },
});

export const registerReceiptUpload = mutation({
  args: {
    fileId: v.string(),
    storageId: v.id("_storage"),
    fileName: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    mimeType: v.optional(v.string()),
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
      storageId: args.storageId,
      originalFileName: args.fileName,
      fileSizeBytes: args.fileSize,
      mimeType: args.mimeType,
      status: "uploaded",
      updatedAt: Date.now(),
    });
  },
});
