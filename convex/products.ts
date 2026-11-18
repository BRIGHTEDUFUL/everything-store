import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

const fields = {
  slug: v.string(), name: v.string(), category: v.string(), price: v.number(), image: v.string(), blurb: v.string(),
  stock: v.number(), sku: v.optional(v.string()), cost: v.optional(v.number()), lowStock: v.optional(v.number()), active: v.boolean(),
};

// Public storefront list: active products only, never cost price.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("products").collect();
    return rows.filter((p) => p.active !== false).map((p) => ({
      slug: p.slug, name: p.name, category: p.category, price: p.price, image: p.image, blurb: p.blurb, stock: p.stock ?? 0,
    }));
  },
});

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => { assertOwner(key); return ctx.db.query("products").collect(); },
});

export const save = mutation({
  args: { key: v.string(), id: v.optional(v.id("products")), ...fields },
  handler: async (ctx, { key, id, ...p }) => {
    assertOwner(key);
    const clash = await ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", p.slug)).first();
    if (clash && clash._id !== id) throw new Error("Another product already uses that web name");
    if (id) {
      const old = await ctx.db.get(id);
      if (!old) throw new Error("Product not found");
      await ctx.db.patch(id, p);
      const change = p.stock - (old.stock ?? 0);
      if (change) await ctx.db.insert("movements", { productId: id, name: p.name, change, after: p.stock, reason: "Edited", at: Date.now() });
      return id;
    }
    const newId = await ctx.db.insert("products", p);
    if (p.stock) await ctx.db.insert("movements", { productId: newId, name: p.name, change: p.stock, after: p.stock, reason: "New product", at: Date.now() });
    return newId;
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("products") },
  handler: async (ctx, { key, id }) => { assertOwner(key); await ctx.db.delete(id); },
});

export const adjust = mutation({
  args: { key: v.string(), id: v.id("products"), change: v.number(), reason: v.string() },
  handler: async (ctx, { key, id, change, reason }) => {
    assertOwner(key);
    const p = await ctx.db.get(id);
    if (!p) throw new Error("Product not found");
    const after = Math.max(0, (p.stock ?? 0) + change);
    await ctx.db.patch(id, { stock: after });
    await ctx.db.insert("movements", { productId: id, name: p.name, change: after - (p.stock ?? 0), after, reason, at: Date.now() });
    return after;
  },
});

export const movements = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => { assertOwner(key); return ctx.db.query("movements").withIndex("by_at").order("desc").take(200); },
});
