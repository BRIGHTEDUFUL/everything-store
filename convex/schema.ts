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
  }).index("by_slug", ["slug"]),
});
