import { query } from "./convexCompat";
import { v } from "convex/values";

import { searchCatalogProducts } from "./catalog";
import {
  SupportedLanguage,
  assertOptionalCategory,
  assertSearchText,
  assertSupportedLanguage,
} from "./publicValidation";

export const search = query({
  args: {
    text: v.string(),
    language: SupportedLanguage,
    category: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    assertSearchText(args.text);
    assertSupportedLanguage(args.language);
    assertOptionalCategory(args.category);

    return searchCatalogProducts(ctx, {
      text: args.text,
      language: args.language,
      category: args.category,
    });
  },
});
