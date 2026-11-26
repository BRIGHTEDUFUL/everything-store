import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query, internalMutation, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { assertOwner } from "./auth";
import { log } from "./audit";
import { BUILTIN_PROMOS } from "./promos";

const paymentMethod = v.union(
  v.literal("paystack"),
  v.literal("mtn-momo"),
  v.literal("telecel-cash"),
  v.literal("airteltigo-money"),
  v.literal("cod"),
  v.literal("bank"),
);
const paymentStatus = v.union(
  v.literal("pending"),
  v.literal("paid"),
  v.literal("failed"),
  v.literal("refunded"),
);
const fulfillmentStatus = v.union(
  v.literal("processing"),
  v.literal("shipped"),
  v.literal("delivered"),
  v.literal("cancelled"),
);
const customer = v.object({
  email: v.string(),
  name: v.string(),
  phone: v.string(),
  address: v.string(),
  city: v.string(),
  note: v.optional(v.string()),
});
const lineItem = v.object({
  slug: v.string(),
  name: v.string(),
  unitPrice: v.number(),
  qty: v.number(),
  image: v.string(),
  variantId: v.optional(v.string()),
  variantLabel: v.optional(v.string()),
});
const orderValidator = v.object({
  _id: v.id("orders"),
  _creationTime: v.number(),
  reference: v.string(),
  customerId: v.optional(v.id("customers")),
  items: v.array(lineItem),
  subtotal: v.number(),
  shipping: v.number(),
  discount: v.optional(v.number()),
  tax: v.optional(v.number()),
  total: v.number(),
  currency: v.string(),
  amountInSubunits: v.number(),
  paymentMethod,
  paymentStatus,
  fulfillmentStatus,
  customer,
  paidAt: v.optional(v.number()),
  restocked: v.optional(v.boolean()),
  trackingNumber: v.optional(v.string()),
  carrier: v.optional(v.string()),
  shippingNote: v.optional(v.string()),
  returnReason: v.optional(v.string()),
  createdAt: v.number(),
});

async function restock(ctx: MutationCtx, order: Doc<"orders">) {
  for (const line of order.items) {
    const p = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", line.slug))
      .unique();
    if (!p) continue;
    const after = (p.stock ?? 0) + line.qty;
    const variants =
      line.variantId && p.variants
        ? p.variants.map((v) =>
            v.label === line.variantId ? { ...v, stock: v.stock + line.qty } : v,
          )
        : p.variants;
    await ctx.db.patch(p._id, { stock: after, variants });
    await ctx.db.insert("movements", {
      productId: p._id,
      name: p.name,
      change: line.qty,
      after,
      reason: "Order cancelled / expired",
      at: Date.now(),
    });
  }
  await ctx.db.patch(order._id, { restocked: true });
}

export const create = mutation({
  args: {
    items: v.array(
      v.object({ slug: v.string(), qty: v.number(), variantId: v.optional(v.string()) }),
    ),
    paymentMethod,
    customer,
    promoCode: v.optional(v.string()),
  },
  returns: v.object({
    reference: v.string(),
    subtotal: v.number(),
    discount: v.optional(v.number()),
    shipping: v.number(),
    total: v.number(),
    currency: v.string(),
    amountInSubunits: v.number(),
  }),
  handler: async (ctx, args) => {
    const settings = await ctx.db.query("settings").first();
    if (settings && !settings.open) throw new Error("The shop is closed right now");
    if (!args.items.length) throw new Error("Your bag is empty");

    let subtotal = 0;
    const items: Doc<"orders">["items"] = [];
    for (const line of args.items) {
      if (!Number.isInteger(line.qty) || line.qty <= 0) throw new Error("Invalid quantity");
      const p = await ctx.db
        .query("products")
        .withIndex("by_slug", (q) => q.eq("slug", line.slug))
        .unique();
      if (!p || p.active === false) throw new Error(`Product unavailable: ${line.slug}`);
      const variant = line.variantId
        ? p.variants?.find((v) => v.label === line.variantId)
        : undefined;
      if (line.variantId && !variant) throw new Error(`Option unavailable for ${p.name}`);
      const available = variant ? variant.stock : (p.stock ?? 0);
      if (available < line.qty) throw new Error(`Only ${available} left of ${p.name}`);
      const unitPrice = p.price + (variant?.priceDelta ?? 0);
      subtotal += unitPrice * line.qty;
      items.push({
        slug: p.slug,
        name: p.name,
        unitPrice,
        qty: line.qty,
        image: p.image,
        ...(line.variantId ? { variantId: line.variantId } : {}),
        ...(variant?.label ? { variantLabel: variant.label } : {}),
      });
    }

    let discountAmount = 0;
    let freeShippingPromo = false;
    let appliedCode: string | undefined = undefined;

    if (args.promoCode?.trim()) {
      const clean = args.promoCode.trim().toUpperCase();
      const dbPromo = await ctx.db
        .query("promos")
        .withIndex("by_code", (q) => q.eq("code", clean))
        .unique();

      const promo = dbPromo ?? BUILTIN_PROMOS.find((p) => p.code === clean);
      if (promo && promo.active) {
        const notExpired = !("expiresAt" in promo) || !promo.expiresAt || promo.expiresAt > Date.now();
        const underLimit = !("usageLimit" in promo) || !promo.usageLimit || (promo.usageCount ?? 0) < promo.usageLimit;
        const meetsMin = !promo.minOrderAmount || subtotal >= promo.minOrderAmount;

        if (notExpired && underLimit && meetsMin) {
          appliedCode = promo.code;
          if (promo.type === "percentage") {
            const raw = Math.round(subtotal * (promo.value / 100) * 100) / 100;
            discountAmount = ("maxDiscount" in promo && promo.maxDiscount) ? Math.min(raw, promo.maxDiscount) : raw;
          } else if (promo.type === "fixed") {
            discountAmount = Math.min(subtotal, promo.value);
          } else if (promo.type === "free_shipping") {
            freeShippingPromo = true;
          }

          if (dbPromo) {
            await ctx.db.patch(dbPromo._id, { usageCount: (dbPromo.usageCount ?? 0) + 1 });
          }
        }
      }
    }

    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const freeShipping = settings?.freeShipping ?? 500;
    const shippingFee = settings?.shippingFee ?? 50;
    const shipping = freeShippingPromo || discountedSubtotal >= freeShipping ? 0 : shippingFee;
    const tax = settings?.taxRate ? Math.round(discountedSubtotal * settings.taxRate * 100) / 100 : 0;
    const total = discountedSubtotal + shipping + tax;
    const currency = settings?.currency || "GHS";
    const decimals = settings?.currencyDecimals ?? 2;
    const amountInSubunits = Math.round(total * 10 ** decimals);
    const reference = `EDY-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const customerId = await ctx.runMutation(internal.customers.upsertFromOrder, {
      ...args.customer,
      total,
    });

    await ctx.db.insert("orders", {
      reference,
      customerId,
      items,
      subtotal,
      shipping,
      discount: discountAmount > 0 ? discountAmount : undefined,
      promoCode: appliedCode,
      tax,
      total,
      currency,
      amountInSubunits,
      paymentMethod: args.paymentMethod,
      paymentStatus: "pending",
      fulfillmentStatus: "processing",
      customer: args.customer,
      createdAt: Date.now(),
    });

    for (const line of items) {
      const p = await ctx.db
        .query("products")
        .withIndex("by_slug", (q) => q.eq("slug", line.slug))
        .unique();
      if (!p) continue;
      const after = Math.max(0, (p.stock ?? 0) - line.qty);
      const variants =
        line.variantId && p.variants
          ? p.variants.map((v) =>
              v.label === line.variantId ? { ...v, stock: Math.max(0, v.stock - line.qty) } : v,
            )
          : p.variants;
      await ctx.db.patch(p._id, { stock: after, variants });
      await ctx.db.insert("movements", {
        productId: p._id,
        name: p.name,
        change: -line.qty,
        after,
        reason: "Order placed",
        at: Date.now(),
      });
    }

    if (args.paymentMethod === "paystack") {
      await ctx.scheduler.runAfter(30 * 60 * 1000, internal.orders.expirePending, { reference });
    }

    return { reference, subtotal, discount: discountAmount > 0 ? discountAmount : undefined, shipping, total, currency, amountInSubunits };
  },
});

export const getByReference = query({
  args: { reference: v.string() },
  returns: v.union(orderValidator, v.null()),
  handler: async (ctx, { reference }) =>
    await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique(),
});

export const lookup = query({
  args: {
    reference: v.string(),
    email: v.optional(v.string()),
  },
  returns: v.union(orderValidator, v.null()),
  handler: async (ctx, { reference, email }) => {
    const cleanRef = reference.trim().toUpperCase();
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", cleanRef))
      .unique();
    if (!order) return null;
    if (email && email.trim()) {
      if (order.customer.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
        return null;
      }
    }
    return order;
  },
});

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(orderValidator),
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("orders").withIndex("by_createdAt").order("desc").take(200);
  },
});

export const adminListPaged = query({
  args: {
    key: v.string(),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    paymentStatus: v.optional(v.string()),
    fulfillmentStatus: v.optional(v.string()),
  },
  handler: async (ctx, { key, paginationOpts, search, paymentStatus, fulfillmentStatus }) => {
    await assertOwner(key);
    const result = await ctx.db
      .query("orders")
      .withIndex("by_createdAt")
      .order("desc")
      .paginate(paginationOpts);
    const needle = (search ?? "").trim().toLowerCase();
    const filtered = result.page.filter((o) => {
      if (
        needle &&
        !`${o.reference} ${o.customer.name} ${o.customer.email}`.toLowerCase().includes(needle)
      )
        return false;
      if (paymentStatus && o.paymentStatus !== paymentStatus) return false;
      if (fulfillmentStatus && o.fulfillmentStatus !== fulfillmentStatus) return false;
      return true;
    });
    return { ...result, page: filtered };
  },
});

export const settle = mutation({
  args: {
    key: v.string(),
    reference: v.string(),
    paymentStatus: v.optional(
      v.union(v.literal("paid"), v.literal("failed"), v.literal("refunded")),
    ),
    fulfillmentStatus: v.optional(fulfillmentStatus),
  },
  returns: v.null(),
  handler: async (ctx, { key, reference, paymentStatus: ps, fulfillmentStatus: fs }) => {
    await assertOwner(key);
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique();
    if (!order) throw new Error("Order not found");
    const patch: Partial<Doc<"orders">> = {};
    if (ps) {
      patch.paymentStatus = ps;
      if (ps === "paid") patch.paidAt = Date.now();
    }
    if (fs) patch.fulfillmentStatus = fs;
    await ctx.db.patch(order._id, patch);
    if (fs === "cancelled" && order.paymentStatus !== "paid" && !order.restocked) {
      await restock(ctx, order);
    }
    await log(ctx, {
      action: "order.settle",
      targetType: "order",
      targetId: order.reference,
      summary: `Settled ${order.reference}: payment=${ps ?? "-"}, fulfillment=${fs ?? "-"}`,
    });
    return null;
  },
});

export const markPaid = internalMutation({
  args: { reference: v.string(), amount: v.optional(v.number()) },
  returns: v.boolean(),
  handler: async (ctx, { reference, amount }) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique();
    if (!order || order.paymentStatus === "paid") return false;
    if (amount !== undefined && amount !== order.amountInSubunits) return false;
    await ctx.db.patch(order._id, {
      paymentStatus: "paid",
      paidAt: Date.now(),
      fulfillmentStatus: "processing",
    });
    return true;
  },
});

export const expirePending = internalMutation({
  args: { reference: v.string() },
  returns: v.null(),
  handler: async (ctx, { reference }) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique();
    if (!order || order.paymentStatus !== "pending" || order.restocked) return null;
    if (order.paymentMethod !== "paystack") return null;
    await restock(ctx, order);
    await ctx.db.patch(order._id, {
      paymentStatus: "failed",
      fulfillmentStatus: "cancelled",
    });
    return null;
  },
});

export const addNote = mutation({
  args: { key: v.string(), orderId: v.id("orders"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, { key, orderId, note }) => {
    await assertOwner(key);
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    await ctx.db.insert("orderNotes", { orderId, note, createdAt: Date.now() });
    await log(ctx, {
      action: "order.note",
      targetType: "order",
      targetId: order.reference,
      summary: "Added note to order",
    });
    return null;
  },
});

export const notesFor = query({
  args: { key: v.string(), orderId: v.id("orders") },
  handler: async (ctx, { key, orderId }) => {
    await assertOwner(key);
    return await ctx.db
      .query("orderNotes")
      .withIndex("by_order", (q) => q.eq("orderId", orderId))
      .collect();
  },
});

export const bulkSettle = mutation({
  args: {
    key: v.string(),
    references: v.array(v.string()),
    paymentStatus: v.optional(
      v.union(v.literal("paid"), v.literal("failed"), v.literal("refunded")),
    ),
    fulfillmentStatus: v.optional(
      v.union(
        v.literal("processing"),
        v.literal("shipped"),
        v.literal("delivered"),
        v.literal("cancelled"),
      ),
    ),
  },
  returns: v.number(),
  handler: async (ctx, { key, references, paymentStatus: ps, fulfillmentStatus: fs }) => {
    await assertOwner(key);
    let done = 0;
    for (const reference of references) {
      const order = await ctx.db
        .query("orders")
        .withIndex("by_reference", (q) => q.eq("reference", reference))
        .unique();
      if (!order) continue;
      const patch: Record<string, unknown> = {};
      if (ps) {
        patch["paymentStatus"] = ps;
        if (ps === "paid") patch["paidAt"] = Date.now();
      }
      if (fs) patch["fulfillmentStatus"] = fs;
      await ctx.db.patch(order._id, patch);
      if (fs === "cancelled" && order.paymentStatus !== "paid" && !order.restocked) {
        await restock(ctx, order);
      }
      done += 1;
    }
    await log(ctx, {
      action: "order.bulkSettle",
      targetType: "order",
      summary: `Bulk updated ${done} orders`,
    });
    return done;
  },
});

export const updateTracking = mutation({
  args: {
    key: v.string(),
    reference: v.string(),
    trackingNumber: v.optional(v.string()),
    carrier: v.optional(v.string()),
    shippingNote: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { key, reference, trackingNumber, carrier, shippingNote }) => {
    await assertOwner(key);
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique();
    if (!order) throw new Error("Order not found");
    await ctx.db.patch(order._id, {
      ...(trackingNumber !== undefined ? { trackingNumber } : {}),
      ...(carrier !== undefined ? { carrier } : {}),
      ...(shippingNote !== undefined ? { shippingNote } : {}),
    });
    await log(ctx, {
      action: "order.tracking",
      targetType: "order",
      targetId: reference,
      summary: "Updated tracking details",
    });
    return null;
  },
});

export const refund = mutation({
  args: {
    key: v.string(),
    reference: v.string(),
    reason: v.optional(v.string()),
    restock: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, { key, reference, reason, restock: doRestock }) => {
    await assertOwner(key);
    const order = await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique();
    if (!order) throw new Error("Order not found");
    const patch: Record<string, unknown> = {
      paymentStatus: "refunded",
      fulfillmentStatus: "cancelled",
    };
    if (reason) patch["returnReason"] = reason;
    await ctx.db.patch(order._id, patch);
    if (doRestock && !order.restocked) await restock(ctx, order);
    await log(ctx, {
      action: "order.refund",
      targetType: "order",
      targetId: reference,
      summary: `Refunded ${reference}${doRestock ? " (restocked)" : ""}`,
    });
    return null;
  },
});
