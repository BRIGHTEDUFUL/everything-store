import { v } from "convex/values";
import { mutation, query, internalMutation, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc } from "./_generated/dataModel";
import { assertOwner } from "./auth";

const paymentMethod = v.union(
  v.literal("paystack"),
  v.literal("mtn-momo"),
  v.literal("telecel-cash"),
  v.literal("airteltigo-money"),
  v.literal("cod"),
  v.literal("bank")
);
const paymentStatus = v.union(v.literal("pending"), v.literal("paid"), v.literal("failed"));
const fulfillmentStatus = v.union(
  v.literal("processing"),
  v.literal("shipped"),
  v.literal("delivered"),
  v.literal("cancelled")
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
});
const orderValidator = v.object({
  _id: v.id("orders"),
  _creationTime: v.number(),
  reference: v.string(),
  items: v.array(lineItem),
  subtotal: v.number(),
  shipping: v.number(),
  total: v.number(),
  currency: v.literal("GHS"),
  amountInSubunits: v.number(),
  paymentMethod,
  paymentStatus,
  fulfillmentStatus,
  customer,
  paidAt: v.optional(v.number()),
  restocked: v.optional(v.boolean()),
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
    await ctx.db.patch(p._id, { stock: after });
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
    items: v.array(v.object({ slug: v.string(), qty: v.number() })),
    paymentMethod,
    customer,
  },
  returns: v.object({
    reference: v.string(),
    subtotal: v.number(),
    shipping: v.number(),
    total: v.number(),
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
      if ((p.stock ?? 0) < line.qty) throw new Error(`Only ${p.stock ?? 0} left of ${p.name}`);
      subtotal += p.price * line.qty;
      items.push({ slug: p.slug, name: p.name, unitPrice: p.price, qty: line.qty, image: p.image });
    }

    const freeShipping = settings?.freeShipping ?? 500;
    const shippingFee = settings?.shippingFee ?? 50;
    const shipping = subtotal >= freeShipping ? 0 : shippingFee;
    const total = subtotal + shipping;
    const amountInSubunits = Math.round(total * 100);
    const reference = `EDY-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    await ctx.db.insert("orders", {
      reference,
      items,
      subtotal,
      shipping,
      total,
      currency: "GHS",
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
      await ctx.db.patch(p._id, { stock: after });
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

    return { reference, subtotal, shipping, total, amountInSubunits };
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

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(orderValidator),
  handler: async (ctx, { key }) => {
    assertOwner(key);
    return await ctx.db.query("orders").withIndex("by_createdAt").order("desc").take(200);
  },
});

export const settle = mutation({
  args: {
    key: v.string(),
    reference: v.string(),
    paymentStatus: v.optional(v.union(v.literal("paid"), v.literal("failed"))),
    fulfillmentStatus: v.optional(fulfillmentStatus),
  },
  returns: v.null(),
  handler: async (ctx, { key, reference, paymentStatus: ps, fulfillmentStatus: fs }) => {
    assertOwner(key);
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
