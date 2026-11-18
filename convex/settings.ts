import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

export const get = query({ args: {}, handler: async (ctx) => ctx.db.query("settings").first() });

export const update = mutation({
  args: { key: v.string(), storeName: v.string(), banner: v.string(), freeShipping: v.number(), lowStockDefault: v.number(), open: v.boolean() },
  handler: async (ctx, { key, ...s }) => {
    assertOwner(key);
    const cur = await ctx.db.query("settings").first();
    if (cur) await ctx.db.patch(cur._id, s); else await ctx.db.insert("settings", s);
  },
});
