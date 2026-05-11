import { mutation } from "./convexCompat";

import { runDemoCatalogSeed } from "./seedHelpers";

const pipelineProducts = [
  {
    slug: "prod-knauf-rotband-25kg",
    brand: "Knauf",
    name: "Knauf Rotband Plaster 25kg",
    names: {
      en: "Knauf Rotband Plaster 25kg",
      tr: "Knauf Rotband Alci Sivasi 25kg",
      ru: "Knauf Rotband shtukaturka 25kg",
    },
    category: "construction",
    unitLabel: "25kg",
    normalizedTokens: ["25kg", "knauf", "plaster", "rotband"],
  },
  {
    slug: "prod-weber-flex-25kg",
    brand: "Weber",
    name: "Weber Flex Tile Adhesive 25kg",
    names: {
      en: "Weber Flex Tile Adhesive 25kg",
      tr: "Weber Flex Seramik Yapistirici 25kg",
      ru: "Weber Flex klei dlya plitki 25kg",
    },
    category: "construction",
    unitLabel: "25kg",
    normalizedTokens: ["25kg", "adhesive", "tile", "weber", "flex"],
  },
  {
    slug: "prod-marshall-paint-20l",
    brand: "Marshall",
    name: "Marshall Silicone Paint 20L",
    names: {
      en: "Marshall Silicone Paint 20L",
      tr: "Marshall Silikonlu Boya 20L",
      ru: "Marshall silikonovaya kraska 20l",
    },
    category: "construction",
    unitLabel: "20l",
    normalizedTokens: ["20l", "marshall", "paint", "silicone"],
  },
];

const pipelineRegistry = [
  {
    store: {
      slug: "ileli",
      name: "Ileli Building Supply",
      region: "NCY",
      sourceUrl: "https://example.com/ileli",
      active: true,
    },
    source: {
      slug: "ileli-html",
      baseUrl: "https://example.com/ileli/catalog",
      parserType: "htmlCatalog" as const,
      robotsPolicy: "respect" as const,
      crawlWindow: "0 4 * * *",
      active: true,
      manualFallbackEnabled: false,
      notes: "Primary HTML crawler",
    },
  },
  {
    store: {
      slug: "yapi-depo",
      name: "Yapi Depo",
      region: "NCY",
      sourceUrl: "https://example.com/yapi-depo",
      active: true,
    },
    source: {
      slug: "yapi-depo-html",
      baseUrl: "https://example.com/yapi-depo/catalog",
      parserType: "htmlCatalog" as const,
      robotsPolicy: "respect" as const,
      crawlWindow: "0 5 * * *",
      active: true,
      manualFallbackEnabled: true,
      notes: "Falls back to a supplier spreadsheet",
    },
  },
  {
    store: {
      slug: "lemar-home",
      name: "Lemar Home",
      region: "NCY",
      sourceUrl: "https://example.com/lemar-home",
      active: true,
    },
    source: {
      slug: "lemar-manual",
      baseUrl: "https://example.com/lemar-home/manual",
      parserType: "manualFeed" as const,
      robotsPolicy: "manual-only" as const,
      crawlWindow: "0 6 * * *",
      active: true,
      manualFallbackEnabled: true,
      notes: "Blocked source, manual feed only",
    },
  },
];

const pipelineManualFeeds = [
  {
    sourceSlug: "yapi-depo-html",
    format: "json" as const,
    payload: JSON.stringify({
      items: [
        {
          sku: "yd-rotband",
          title: "Knauf Rotband Alci Sivasi 25kg",
          price: 199,
          currency: "TRY",
          url: "https://example.com/yapi-depo/rotband",
          inStock: true,
        },
        {
          sku: "yd-flex",
          title: "Weber Flex Seramik Yapistirici 25kg",
          price: 321,
          currency: "TRY",
          url: "https://example.com/yapi-depo/flex",
          inStock: true,
        },
      ],
    }),
  },
  {
    sourceSlug: "lemar-manual",
    format: "csv" as const,
    payload:
      "sku,title,price,currency,url,inStock\nlm-paint,Marshall Silicone Paint 20L,512,TRY,https://example.com/lemar-home/paint,true",
  },
];

type StoreSeed = {
  slug: string;
  name: string;
  region: string;
  sourceUrl?: string;
  active: boolean;
  lastCrawledAt?: number;
};

type SourceSeed = {
  slug: string;
  storeSlug: string;
  baseUrl: string;
  parserType: "htmlCatalog" | "jsonApi" | "manualFeed";
  robotsPolicy: "respect" | "manual-only";
  crawlWindow: string;
  active: boolean;
  manualFallbackEnabled: boolean;
  notes?: string;
};

function buildNormalizedTokens(...values: Array<string | undefined>) {
  return Array.from(
    new Set(
      values.flatMap((value) =>
        (value ?? "")
          .toLowerCase()
          .split(/[^a-z0-9]+/g)
          .filter(Boolean),
      ),
    ),
  );
}

function buildDemoSourceSlug(storeSlug: string) {
  return `${storeSlug}-demo`;
}

async function upsertStore(ctx: any, store: StoreSeed) {
  const existingStore = await ctx.db
    .query("stores")
    .withIndex("by_slug", (q: any) => q.eq("slug", store.slug))
    .unique();
  const now = Date.now();
  const storePatch = {
    name: store.name,
    region: store.region,
    sourceUrl: store.sourceUrl,
    active: store.active,
    ...(store.lastCrawledAt !== undefined
      ? { lastCrawledAt: store.lastCrawledAt }
      : {}),
    updatedAt: now,
  };

  if (existingStore) {
    await ctx.db.patch(existingStore._id, storePatch);
    return {
      id: existingStore._id,
      inserted: false,
    };
  }

  const id = await ctx.db.insert("stores", {
    slug: store.slug,
    ...storePatch,
    createdAt: now,
  });

  return {
    id,
    inserted: true,
  };
}

async function upsertSource(
  ctx: any,
  args: {
    storeId: any;
    source: SourceSeed;
  },
) {
  const existingSource = await ctx.db
    .query("sources")
    .withIndex("by_slug", (q: any) => q.eq("slug", args.source.slug))
    .unique();
  const now = Date.now();
  const sourcePatch = {
    storeId: args.storeId,
    storeSlug: args.source.storeSlug,
    baseUrl: args.source.baseUrl,
    parserType: args.source.parserType,
    robotsPolicy: args.source.robotsPolicy,
    crawlWindow: args.source.crawlWindow,
    active: args.source.active,
    manualFallbackEnabled: args.source.manualFallbackEnabled,
    notes: args.source.notes,
    updatedAt: now,
  };

  if (existingSource) {
    await ctx.db.patch(existingSource._id, sourcePatch);
    return {
      id: existingSource._id,
      slug: existingSource.slug,
      inserted: false,
    };
  }

  const id = await ctx.db.insert("sources", {
    slug: args.source.slug,
    ...sourcePatch,
    createdAt: now,
  });

  return {
    id,
    slug: args.source.slug,
    inserted: true,
  };
}

export const seedPipelineFixtures = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    for (const product of pipelineProducts) {
      const existingProduct = await ctx.db
        .query("products")
        .withIndex("by_slug", (q: any) => q.eq("slug", product.slug))
        .unique();

      if (existingProduct) {
        await ctx.db.patch(existingProduct._id, {
          brand: product.brand,
          name: product.name,
          names: product.names,
          category: product.category,
          unitLabel: product.unitLabel,
          normalizedTokens: product.normalizedTokens,
          updatedAt: now,
        });
        continue;
      }

      await ctx.db.insert("products", {
        ...product,
        medianTRY: 0,
        bestTRY: 0,
        statsComputedAt: 0,
        createdAt: now,
        updatedAt: now,
      });
    }

    for (const entry of pipelineRegistry) {
      const { id: storeId } = await upsertStore(ctx, entry.store);
      await upsertSource(ctx, {
        storeId,
        source: {
          ...entry.source,
          storeSlug: entry.store.slug,
        },
      });
    }

    for (const feed of pipelineManualFeeds) {
      const source = await ctx.db
        .query("sources")
        .withIndex("by_slug", (q: any) => q.eq("slug", feed.sourceSlug))
        .unique();

      if (!source) {
        continue;
      }

      const existingFeed = await ctx.db
        .query("manualFeeds")
        .withIndex("by_sourceSlug", (q: any) => q.eq("sourceSlug", feed.sourceSlug))
        .unique();
      const checksum = `${feed.payload.length}:${now}`;

      if (existingFeed) {
        await ctx.db.patch(existingFeed._id, {
          format: feed.format,
          payload: feed.payload,
          checksum,
          active: true,
          updatedAt: now,
        });
        continue;
      }

      await ctx.db.insert("manualFeeds", {
        sourceId: source._id,
        sourceSlug: source.slug,
        storeId: source.storeId,
        storeSlug: source.storeSlug,
        format: feed.format,
        payload: feed.payload,
        checksum,
        active: true,
        updatedAt: now,
      });
    }

    return {
      products: pipelineProducts.length,
      sources: pipelineRegistry.length,
      manualFeeds: pipelineManualFeeds.length,
    };
  },
});

export const demoCatalog = mutation({
  args: {},
  handler: async (ctx) => runDemoCatalogSeed(ctx),
});
