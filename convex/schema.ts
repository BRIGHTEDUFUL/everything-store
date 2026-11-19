import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const variant = v.object({
  label: v.string(),
  sku: v.optional(v.string()),
  priceDelta: v.number(),
  stock: v.number(),
  attributes: v.optional(
    v.object({
      size: v.optional(v.string()),
      colour: v.optional(v.string()),
    })
  ),
});

export default defineSchema({
  categories: defineTable({
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    image: v.optional(v.string()),
    icon: v.optional(v.string()),
    order: v.number(),
    active: v.boolean(),
    parentId: v.optional(v.id("categories")),
  })
    .index("by_slug", ["slug"])
    .index("by_order", ["order"]),
  products: defineTable({
    slug: v.string(),
    name: v.string(),
    category: v.string(),
    categoryId: v.optional(v.id("categories")),
    price: v.number(),
    image: v.string(),
    images: v.optional(v.array(v.string())),
    blurb: v.string(),
    stock: v.optional(v.number()),
    sku: v.optional(v.string()),
    cost: v.optional(v.number()),
    lowStock: v.optional(v.number()),
    active: v.optional(v.boolean()),
    featured: v.optional(v.boolean()),
    isNew: v.optional(v.boolean()),
    compareAtPrice: v.optional(v.number()),
    tags: v.optional(v.array(v.string())),
    variants: v.optional(v.array(variant)),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId"]),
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
    read: v.optional(v.boolean()),
    createdAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_createdAt", ["createdAt"]),
  customers: defineTable({
    email: v.string(),
    name: v.string(),
    phone: v.string(),
    address: v.string(),
    city: v.string(),
    note: v.optional(v.string()),
    ordersCount: v.number(),
    totalSpent: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_email", ["email"]),
  orders: defineTable({
    reference: v.string(),
    customerId: v.optional(v.id("customers")),
    items: v.array(
      v.object({
        slug: v.string(),
        name: v.string(),
        unitPrice: v.number(),
        qty: v.number(),
        image: v.string(),
        variantId: v.optional(v.string()),
        variantLabel: v.optional(v.string()),
      })
    ),
    subtotal: v.number(),
    shipping: v.number(),
    discount: v.optional(v.number()),
    tax: v.optional(v.number()),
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
      v.literal("failed"),
      v.literal("refunded")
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
    .index("by_createdAt", ["createdAt"])
    .index("by_customer", ["customerId"]),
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
    logo: v.optional(v.string()),
    announcement: v.optional(v.string()),
    taxRate: v.optional(v.number()),
    maintenanceMode: v.optional(v.boolean()),
  }),
});
