import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

export const list = query({
  args: {},
  handler: async (ctx) => ctx.db.query("products").collect(),
});

export const add = mutation({
  args: { slug: v.string(), name: v.string(), category: v.string(), price: v.number(), image: v.string(), blurb: v.string() },
  handler: async (ctx, a) => ctx.db.insert("products", a),
});
