import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const variant = v.object({
  label: v.string(),
  sku: v.optional(v.string()),
  priceDelta: v.number(),
  stock: v.number(),
  reorderPoint: v.optional(v.number()),
  location: v.optional(v.string()),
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
    status: v.optional(
      v.union(v.literal("draft"), v.literal("published"), v.literal("archived"))
    ),
    metaTitle: v.optional(v.string()),
    metaDescription: v.optional(v.string()),
    location: v.optional(v.string()),
    reorderPoint: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_category", ["categoryId"])
    .index("by_sku", ["sku"])
    .index("by_status", ["status"]),
  movements: defineTable({
    productId: v.id("products"),
    name: v.string(),
    change: v.number(),
    after: v.number(),
    reason: v.string(),
    at: v.number(),
    variantLabel: v.optional(v.string()),
    supplierId: v.optional(v.id("suppliers")),
    purchaseOrderId: v.optional(v.id("purchaseOrders")),
  })
    .index("by_at", ["at"])
    .index("by_product", ["productId"])
   .index("by_product_at", ["productId", "at"]),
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
    tags: v.optional(v.array(v.string())),
    role: v.optional(
      v.union(v.literal("customer"), v.literal("staff"), v.literal("manager"), v.literal("admin"))
    ),
    status: v.optional(v.union(v.literal("active"), v.literal("suspended"))),
    ordersCount: v.number(),
    totalSpent: v.number(),
    passwordHash: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_role", ["role"]),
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
    promoCode: v.optional(v.string()),
    tax: v.optional(v.number()),
    total: v.number(),
    currency: v.string(),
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
    trackingNumber: v.optional(v.string()),
    carrier: v.optional(v.string()),
    shippingNote: v.optional(v.string()),
    returnReason: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_reference", ["reference"])
    .index("by_createdAt", ["createdAt"])
    .index("by_customer", ["customerId"])
    .index("by_paymentStatus", ["paymentStatus"])
    .index("by_fulfillmentStatus", ["fulfillmentStatus"]),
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
    whatsapp: v.optional(v.string()),
    bankDetails: v.optional(v.string()),
    codNote: v.optional(v.string()),
    logo: v.optional(v.string()),
    announcement: v.optional(v.string()),
    taxRate: v.optional(v.number()),
    maintenanceMode: v.optional(v.boolean()),
    alertEmail: v.optional(v.string()),
    instagram: v.optional(v.string()),
    tiktok: v.optional(v.string()),
    facebook: v.optional(v.string()),
    twitter: v.optional(v.string()),
    youtube: v.optional(v.string()),
    currency: v.optional(v.string()),
    currencySymbol: v.optional(v.string()),
    currencyDecimals: v.optional(v.number()),
    ownerKeyHash: v.optional(v.string()),
  }),
  suppliers: defineTable({
    name: v.string(),
    contactName: v.optional(v.string()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    address: v.optional(v.string()),
    notes: v.optional(v.string()),
    active: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_name", ["name"]),
  purchaseOrders: defineTable({
    reference: v.string(),
    supplierId: v.id("suppliers"),
    status: v.union(
      v.literal("draft"),
      v.literal("ordered"),
      v.literal("partially_received"),
      v.literal("received"),
      v.literal("cancelled")
    ),
    notes: v.optional(v.string()),
    subtotal: v.number(),
    expectedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
    receivedAt: v.optional(v.number()),
  })
    .index("by_reference", ["reference"])
    .index("by_supplier", ["supplierId"])
    .index("by_status", ["status"]),
  purchaseOrderItems: defineTable({
    poId: v.id("purchaseOrders"),
    productId: v.id("products"),
    name: v.string(),
    sku: v.optional(v.string()),
    variantLabel: v.optional(v.string()),
    qtyOrdered: v.number(),
    qtyReceived: v.number(),
    unitCost: v.number(),
  }).index("by_po", ["poId"]),
  orderNotes: defineTable({
    orderId: v.id("orders"),
    note: v.string(),
    createdAt: v.number(),
  }).index("by_order", ["orderId"]),
  adminAudit: defineTable({
    actor: v.string(),
    action: v.string(),
    targetType: v.optional(v.string()),
    targetId: v.optional(v.string()),
    summary: v.string(),
    detail: v.optional(v.string()),
    at: v.number(),
  }).index("by_at", ["at"]),
  reviews: defineTable({
    productSlug: v.string(),
    customerName: v.string(),
    customerEmail: v.string(),
    rating: v.number(), // 1-5
    body: v.optional(v.string()),
    approved: v.optional(v.boolean()), // undefined = pending, true = approved, false = rejected
    createdAt: v.number(),
  })
    .index("by_productSlug", ["productSlug"])
    .index("by_createdAt", ["createdAt"]),
  reservations: defineTable({
    sessionId: v.string(),
    productSlug: v.string(),
    variantLabel: v.optional(v.string()),
    qty: v.number(),
    expiresAt: v.number(),
  })
    .index("by_session", ["sessionId"])
    .index("by_productSlug", ["productSlug"])
    .index("by_expiresAt", ["expiresAt"]),
  customerSessions: defineTable({
    customerId: v.id("customers"),
    token: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_token", ["token"])
    .index("by_customer", ["customerId"]),
  promos: defineTable({
    code: v.string(),
    type: v.union(v.literal("percentage"), v.literal("fixed"), v.literal("free_shipping")),
    value: v.number(),
    minOrderAmount: v.optional(v.number()),
    maxDiscount: v.optional(v.number()),
    active: v.boolean(),
    usageLimit: v.optional(v.number()),
    usageCount: v.number(),
    expiresAt: v.optional(v.number()),
    description: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_code", ["code"]),
});
