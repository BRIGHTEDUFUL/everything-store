import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

const variant = v.object({
  label: v.string(),
  sku: v.optional(v.string()),
  priceDelta: v.number(),
  stock: v.number(),
  attributes: v.optional(
    v.object({ size: v.optional(v.string()), colour: v.optional(v.string()) })
  ),
});

const fields = {
  slug: v.string(),
  name: v.string(),
  category: v.string(),
  categoryId: v.optional(v.id("categories")),
  price: v.number(),
  image: v.string(),
  images: v.optional(v.array(v.string())),
  blurb: v.string(),
  stock: v.number(),
  sku: v.optional(v.string()),
  cost: v.optional(v.number()),
  lowStock: v.optional(v.number()),
  active: v.boolean(),
  featured: v.optional(v.boolean()),
  isNew: v.optional(v.boolean()),
  compareAtPrice: v.optional(v.number()),
  tags: v.optional(v.array(v.string())),
  variants: v.optional(v.array(variant)),
};

function publicProduct(p: Record<string, unknown>) {
  return {
    slug: p.slug,
    name: p.name,
    category: p.category,
    categoryId: p.categoryId,
    price: p.price,
    image: p.image,
    images: p.images,
    blurb: p.blurb,
    stock: p.stock ?? 0,
    featured: p.featured,
    isNew: p.isNew,
    compareAtPrice: p.compareAtPrice,
    tags: p.tags,
    variants: p.variants,
  };
}

export const list = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("products").collect();
    return rows.filter((p) => p.active !== false).map(publicProduct);
  },
});

export const byCategory = query({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, { categoryId }) => {
    const rows = await ctx.db.query("products").withIndex("by_category", (q) => q.eq("categoryId", categoryId)).collect();
    return rows.filter((p) => p.active !== false).map(publicProduct);
  },
});

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    assertOwner(key);
    return await ctx.db.query("products").collect();
  },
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
  handler: async (ctx, { key, id }) => {
    assertOwner(key);
    await ctx.db.delete(id);
  },
});

export const bulk = mutation({
  args: {
    key: v.string(),
    ids: v.array(v.id("products")),
    action: v.union(v.literal("activate"), v.literal("deactivate"), v.literal("delete")),
  },
  returns: v.number(),
  handler: async (ctx, { key, ids, action }) => {
    assertOwner(key);
    for (const id of ids) {
      if (action === "delete") await ctx.db.delete(id);
      else await ctx.db.patch(id, { active: action === "activate" });
    }
    return ids.length;
  },
});

export const duplicate = mutation({
  args: { key: v.string(), id: v.id("products") },
  returns: v.id("products"),
  handler: async (ctx, { key, id }) => {
    assertOwner(key);
    const p = await ctx.db.get(id);
    if (!p) throw new Error("Product not found");
    const { _id, _creationTime, ...rest } = p;
    const slug = `${p.slug}-copy-${Date.now().toString(36).slice(-4)}`;
    return await ctx.db.insert("products", {
      ...rest,
      slug,
      name: `${p.name} (copy)`,
      active: false,
      stock: 0,
    });
  },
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
  handler: async (ctx, { key }) => {
    assertOwner(key);
    return await ctx.db.query("movements").withIndex("by_at").order("desc").take(200);
  },
});
