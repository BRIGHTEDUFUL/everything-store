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
  leads: defineTable({
    type: v.union(v.literal("newsletter"), v.literal("contact")),
    email: v.string(),
    name: v.optional(v.string()),
    message: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_createdAt", ["createdAt"]),
  orders: defineTable({
    reference: v.string(),
    items: v.array(
      v.object({
        slug: v.string(),
        name: v.string(),
        unitPrice: v.number(),
        qty: v.number(),
        image: v.string(),
      })
    ),
    subtotal: v.number(),
    shipping: v.number(),
    total: v.number(),
    currency: v.literal("GHS"),
    amountInSubunits: v.number(),
    paymentMethod: v.union(
      v.literal("paystack"),
      v.literal("mtn-momo"),
      v.literal("telecel-cash"),
      v.literal("airteltigo-money"),
      v.literal("cod"),
      v.literal("bank")
    ),
    paymentStatus: v.union(
      v.literal("pending"),
      v.literal("paid"),
      v.literal("failed")
    ),
    fulfillmentStatus: v.union(
      v.literal("processing"),
      v.literal("shipped"),
      v.literal("delivered"),
      v.literal("cancelled")
    ),
    customer: v.object({
      email: v.string(),
      name: v.string(),
      phone: v.string(),
      address: v.string(),
      city: v.string(),
      note: v.optional(v.string()),
    }),
    paidAt: v.optional(v.number()),
    restocked: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_reference", ["reference"])
    .index("by_createdAt", ["createdAt"]),
  settings: defineTable({
    storeName: v.string(),
    banner: v.string(),
    freeShipping: v.number(),
    shippingFee: v.optional(v.number()),
    lowStockDefault: v.number(),
    open: v.boolean(),
    momoMtn: v.optional(v.string()),
    momoTelecel: v.optional(v.string()),
    momoAirteltigo: v.optional(v.string()),
    bankDetails: v.optional(v.string()),
    codNote: v.optional(v.string()),
  }),
});
