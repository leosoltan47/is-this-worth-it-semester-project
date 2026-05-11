import { v } from "convex/values";

import { mutation, query } from "./convexServer";
import { ManualFeedFormat, RobotsPolicy, SourceParserType } from "./schema";

export const list = query({
  args: {
    activeOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const stores = await ctx.db.query("stores").collect();
    const sources = await ctx.db.query("sources").collect();
    const manualFeeds = await ctx.db.query("manualFeeds").collect();

    return sources
      .filter((source) => (args.activeOnly ? source.active : true))
      .map((source) => {
        const store = stores.find((entry) => entry._id === source.storeId);
        const manualFeed = manualFeeds.find((entry) => entry.sourceId === source._id);

        return {
          slug: source.slug,
          baseUrl: source.baseUrl,
          parserType: source.parserType,
          robotsPolicy: source.robotsPolicy,
          crawlWindow: source.crawlWindow,
          active: source.active,
          manualFallbackEnabled: source.manualFallbackEnabled,
          notes: source.notes,
          store: store
            ? {
                slug: store.slug,
                name: store.name,
                region: store.region,
                sourceUrl: store.sourceUrl,
              }
            : null,
          manualFeed: manualFeed
            ? {
                format: manualFeed.format,
                endpoint: manualFeed.endpoint,
                active: manualFeed.active,
                updatedAt: manualFeed.updatedAt,
              }
            : null,
        };
      });
  },
});

export const upsertRegistryEntry = mutation({
  args: {
    store: v.object({
      slug: v.string(),
      name: v.string(),
      region: v.string(),
      sourceUrl: v.optional(v.string()),
      active: v.boolean(),
    }),
    source: v.object({
      slug: v.string(),
      baseUrl: v.string(),
      parserType: SourceParserType,
      robotsPolicy: RobotsPolicy,
      crawlWindow: v.string(),
      active: v.boolean(),
      manualFallbackEnabled: v.boolean(),
      notes: v.optional(v.string()),
    }),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existingStore = await ctx.db
      .query("stores")
      .withIndex("by_slug", (q) => q.eq("slug", args.store.slug))
      .unique();

    let storeId = existingStore?._id;

    if (existingStore) {
      await ctx.db.patch(existingStore._id, {
        name: args.store.name,
        region: args.store.region,
        sourceUrl: args.store.sourceUrl,
        active: args.store.active,
        updatedAt: now,
      });
    } else {
      storeId = await ctx.db.insert("stores", {
        slug: args.store.slug,
        name: args.store.name,
        region: args.store.region,
        sourceUrl: args.store.sourceUrl,
        active: args.store.active,
        createdAt: now,
        updatedAt: now,
      });
    }

    const existingSource = await ctx.db
      .query("sources")
      .withIndex("by_slug", (q) => q.eq("slug", args.source.slug))
      .unique();

    if (!storeId) {
      throw new Error(`Unable to resolve store for source ${args.source.slug}.`);
    }

    if (existingSource) {
      await ctx.db.patch(existingSource._id, {
        storeId,
        storeSlug: args.store.slug,
        baseUrl: args.source.baseUrl,
        parserType: args.source.parserType,
        robotsPolicy: args.source.robotsPolicy,
        crawlWindow: args.source.crawlWindow,
        active: args.source.active,
        manualFallbackEnabled: args.source.manualFallbackEnabled,
        notes: args.source.notes,
        updatedAt: now,
      });

      return {
        sourceId: existingSource._id,
        storeId,
        inserted: false,
      };
    }

    const sourceId = await ctx.db.insert("sources", {
      slug: args.source.slug,
      storeId,
      storeSlug: args.store.slug,
      baseUrl: args.source.baseUrl,
      parserType: args.source.parserType,
      robotsPolicy: args.source.robotsPolicy,
      crawlWindow: args.source.crawlWindow,
      active: args.source.active,
      manualFallbackEnabled: args.source.manualFallbackEnabled,
      notes: args.source.notes,
      createdAt: now,
      updatedAt: now,
    });

    return {
      sourceId,
      storeId,
      inserted: true,
    };
  },
});

export const upsertManualFeed = mutation({
  args: {
    sourceSlug: v.string(),
    format: ManualFeedFormat,
    payload: v.string(),
    active: v.boolean(),
    endpoint: v.optional(v.string()),
    checksum: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const source = await ctx.db
      .query("sources")
      .withIndex("by_slug", (q) => q.eq("slug", args.sourceSlug))
      .unique();

    if (!source) {
      throw new Error(`Unknown source ${args.sourceSlug}.`);
    }

    const now = Date.now();
    const checksum = args.checksum ?? `${args.format}:${args.payload.length}:${now}`;
    const existingFeed = await ctx.db
      .query("manualFeeds")
      .withIndex("by_sourceSlug", (q) => q.eq("sourceSlug", args.sourceSlug))
      .unique();

    if (existingFeed) {
      await ctx.db.patch(existingFeed._id, {
        format: args.format,
        payload: args.payload,
        endpoint: args.endpoint,
        checksum,
        active: args.active,
        updatedAt: now,
      });

      return {
        feedId: existingFeed._id,
        inserted: false,
      };
    }

    const feedId = await ctx.db.insert("manualFeeds", {
      sourceId: source._id,
      sourceSlug: source.slug,
      storeId: source.storeId,
      storeSlug: source.storeSlug,
      format: args.format,
      endpoint: args.endpoint,
      payload: args.payload,
      checksum,
      active: args.active,
      updatedAt: now,
    });

    return {
      feedId,
      inserted: true,
    };
  },
});
