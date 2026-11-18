import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  products: defineTable({
    slug: v.string(),
    name: v.string(),
    category: v.string(),
    price: v.number(),
    image: v.string(),
    blurb: v.string(),
    stock: v.optional(v.number()),
    sku: v.optional(v.string()),
    cost: v.optional(v.number()),
    lowStock: v.optional(v.number()),
    active: v.optional(v.boolean()),
  }).index("by_slug", ["slug"]),
  movements: defineTable({
    productId: v.id("products"),
    name: v.string(),
    change: v.number(),
    after: v.number(),
    reason: v.string(),
    at: v.number(),
  }).index("by_at", ["at"]),
  settings: defineTable({
    storeName: v.string(),
    banner: v.string(),
    freeShipping: v.number(),
    lowStockDefault: v.number(),
    open: v.boolean(),
  }),
});
