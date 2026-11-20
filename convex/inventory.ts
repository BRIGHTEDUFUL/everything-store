import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";
import { log } from "./audit";

export const lowStock = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    const settings = await ctx.db.query("settings").first();
    const defaultThreshold = settings?.lowStockDefault ?? 5;
    const products = await ctx.db.query("products").collect();
    return products.filter(
      (p) => (p.stock ?? 0) <= (p.reorderPoint ?? p.lowStock ?? defaultThreshold),
    );
  },
});

export const valuation = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    const settings = await ctx.db.query("settings").first();
    const defaultThreshold = settings?.lowStockDefault ?? 5;
    const products = await ctx.db.query("products").collect();
    let totalValue = 0;
    let lowStockCount = 0;
    let lowStockValue = 0;
    for (const p of products) {
      const stock = p.stock ?? 0;
      const cost = p.cost ?? 0;
      const value = stock * cost;
      totalValue += value;
      const threshold = p.reorderPoint ?? p.lowStock ?? defaultThreshold;
      if (stock <= threshold) {
        lowStockCount += 1;
        lowStockValue += value;
      }
    }
    return { totalValue, productCount: products.length, lowStockCount, lowStockValue };
  },
});

export const stocktake = mutation({
  args: {
    key: v.string(),
    productId: v.id("products"),
    countedQty: v.number(),
    variantLabel: v.optional(v.string()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { key, productId, countedQty, variantLabel, note }) => {
    await assertOwner(key);
    const p = await ctx.db.get(productId);
    if (!p) throw new Error("Product not found");
    const now = Date.now();
    if (variantLabel && p.variants) {
      const variant = p.variants.find((v) => v.label === variantLabel);
      if (!variant) throw new Error("Variant not found");
      const delta = countedQty - variant.stock;
      const variants = p.variants.map((v) =>
        v.label === variantLabel ? { ...v, stock: countedQty } : v,
      );
      const after = Math.max(0, (p.stock ?? 0) + delta);
      await ctx.db.patch(productId, { stock: after, variants });
      await ctx.db.insert("movements", {
        productId,
        name: p.name,
        change: delta,
        after,
        reason: note ? `Stocktake: ${note}` : "Stocktake",
        at: now,
        ...(variantLabel ? { variantLabel } : {}),
      });
      await log(ctx, {
        action: "inventory.stocktake",
        targetType: "product",
        targetId: String(productId),
        summary: `Stocktake ${p.name}${variantLabel ? ` (${variantLabel})` : ""}: ${variant.stock} → ${countedQty}`,
      });
      return after;
    }
    const delta = countedQty - (p.stock ?? 0);
    await ctx.db.patch(productId, { stock: countedQty });
    await ctx.db.insert("movements", {
      productId,
      name: p.name,
      change: delta,
      after: countedQty,
      reason: note ? `Stocktake: ${note}` : "Stocktake",
      at: now,
    });
    await log(ctx, {
      action: "inventory.stocktake",
      targetType: "product",
      targetId: String(productId),
      summary: `Stocktake ${p.name}: ${p.stock ?? 0} → ${countedQty}`,
    });
    return countedQty;
  },
});

export const movementsPaged = query({
  args: {
    key: v.string(),
    productId: v.optional(v.id("products")),
    reason: v.optional(v.string()),
    before: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { key, productId, reason, before, limit }) => {
    await assertOwner(key);
    const lim = Math.min(limit ?? 50, 200);
    const needle = (reason ?? "").trim().toLowerCase();
    if (productId) {
      const rows = await ctx.db
        .query("movements")
        .withIndex("by_product_at", (q) => q.eq("productId", productId))
        .order("desc")
        .take(lim + 1);
      return rows
        .filter((r) => (before ? r.at < before : true))
        .filter((r) => !needle || r.reason.toLowerCase().includes(needle))
        .slice(0, lim);
    }
    const rows = await ctx.db
      .query("movements")
      .withIndex("by_at")
      .order("desc")
      .take((before ? lim + 50 : lim) + 1);
    return rows
      .filter((r) => (before ? r.at < before : true))
      .filter((r) => !needle || r.reason.toLowerCase().includes(needle))
      .slice(0, lim);
  },
});
