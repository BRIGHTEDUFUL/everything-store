import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { assertOwner } from "./auth";
import { log } from "./audit";

const variant = v.object({
  label: v.string(),
  sku: v.optional(v.string()),
  priceDelta: v.number(),
  stock: v.number(),
  attributes: v.optional(
    v.object({ size: v.optional(v.string()), colour: v.optional(v.string()) }),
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
  const g = (k: string) => p[k];
  return {
    slug: g("slug") as string,
    name: g("name") as string,
    category: g("category") as string,
    categoryId: g("categoryId") as any,
    price: g("price") as number,
    image: g("image") as string,
    images: g("images") as any,
    blurb: g("blurb") as string,
    stock: (g("stock") as number | undefined) ?? 0,
    featured: g("featured") as any,
    isNew: g("isNew") as any,
    compareAtPrice: g("compareAtPrice") as any,
    tags: g("tags") as any,
    variants: g("variants") as any,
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
    const rows = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", categoryId))
      .collect();
    return rows.filter((p) => p.active !== false).map(publicProduct);
  },
});

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("products").collect();
  },
});

export const adminListPaged = query({
  args: {
    key: v.string(),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    category: v.optional(v.string()),
    status: v.optional(v.string()),
  },
  handler: async (ctx, { key, paginationOpts, search, category, status }) => {
    await assertOwner(key);
    const result = await ctx.db.query("products").order("desc").paginate(paginationOpts);
    const needle = (search ?? "").trim().toLowerCase();
    const filtered = result.page.filter((p) => {
      if (needle && !`${p.name} ${p.slug} ${p.sku ?? ""}`.toLowerCase().includes(needle)) return false;
      if (category && p.category !== category && String(p.categoryId ?? "") !== category) return false;
      if (status) {
        const s = p.status ?? (p.active === false ? "draft" : "published");
        if (s !== status) return false;
      }
      return true;
    });
    return { ...result, page: filtered };
  },
});

export const save = mutation({
  args: { key: v.string(), id: v.optional(v.id("products")), ...fields },
  handler: async (ctx, { key, id, ...p }) => {
    await assertOwner(key);
    const clash = await ctx.db
      .query("products")
      .withIndex("by_slug", (q) => q.eq("slug", p.slug))
      .first();
    if (clash && clash._id !== id) throw new Error("Another product already uses that web name");
    if (id) {
      const old = await ctx.db.get(id);
      if (!old) throw new Error("Product not found");
      await ctx.db.patch(id, p);
      const change = p.stock - (old.stock ?? 0);
      if (change)
        await ctx.db.insert("movements", {
          productId: id,
          name: p.name,
          change,
          after: p.stock,
          reason: "Edited",
          at: Date.now(),
        });
      await log(ctx, {
        action: "product.save",
        targetType: "product",
        targetId: String(id),
        summary: `Updated product ${p.name}`,
      });
      return id;
    }
    const newId = await ctx.db.insert("products", p);
    if (p.stock)
      await ctx.db.insert("movements", {
        productId: newId,
        name: p.name,
        change: p.stock,
        after: p.stock,
        reason: "New product",
        at: Date.now(),
      });
    await log(ctx, {
      action: "product.save",
      targetType: "product",
      targetId: String(newId),
      summary: `Created product ${p.name}`,
    });
    return newId;
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("products") },
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const p = await ctx.db.get(id);
    await ctx.db.delete(id);
    await log(ctx, {
      action: "product.remove",
      targetType: "product",
      targetId: String(id),
      summary: `Removed product ${p?.name ?? id}`,
    });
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
    await assertOwner(key);
    for (const id of ids) {
      if (action === "delete") await ctx.db.delete(id);
      else await ctx.db.patch(id, { active: action === "activate" });
    }
    await log(ctx, {
      action: "product.bulk",
      targetType: "product",
      summary: `Bulk ${action} on ${ids.length} products`,
    });
    return ids.length;
  },
});

export const duplicate = mutation({
  args: { key: v.string(), id: v.id("products") },
  returns: v.id("products"),
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const p = await ctx.db.get(id);
    if (!p) throw new Error("Product not found");
    const { _id, _creationTime, ...rest } = p;
    const slug = `${p.slug}-copy-${Date.now().toString(36).slice(-4)}`;
    const newId = await ctx.db.insert("products", {
      ...rest,
      slug,
      name: `${p.name} (copy)`,
      active: false,
      stock: 0,
    });
    await log(ctx, {
      action: "product.duplicate",
      targetType: "product",
      targetId: String(newId),
      summary: `Duplicated product ${p.name}`,
    });
    return newId;
  },
});

export const adjust = mutation({
  args: { key: v.string(), id: v.id("products"), change: v.number(), reason: v.string() },
  handler: async (ctx, { key, id, change, reason }) => {
    await assertOwner(key);
    const p = await ctx.db.get(id);
    if (!p) throw new Error("Product not found");
    const after = Math.max(0, (p.stock ?? 0) + change);
    const delta = after - (p.stock ?? 0);
    await ctx.db.patch(id, { stock: after });
    await ctx.db.insert("movements", {
      productId: id,
      name: p.name,
      change: delta,
      after,
      reason,
      at: Date.now(),
    });
    await log(ctx, {
      action: "product.adjust",
      targetType: "product",
      targetId: String(id),
      summary: `Adjusted ${p.name} by ${delta} (${reason})`,
    });
    return after;
  },
});

export const movements = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("movements").withIndex("by_at").order("desc").take(200);
  },
});

export const exportCsv = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    const rows = await ctx.db.query("products").collect();
    const header = ["slug", "name", "category", "price", "stock", "sku", "cost", "active", "image", "blurb"].join(",");
    const lines = rows.map((p) =>
      [
        p.slug,
        p.name,
        p.category,
        p.price,
        p.stock ?? 0,
        p.sku ?? "",
        p.cost ?? "",
        p.active ?? true,
        p.image,
        (p.blurb ?? "").replace(/,/g, ";"),
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(",")
    );
    return [header, ...lines].join("\n");
  },
});

export const importRows = mutation({
  args: {
    key: v.string(),
    rows: v.array(
      v.object({
        slug: v.string(),
        name: v.string(),
        category: v.string(),
        price: v.number(),
        image: v.optional(v.string()),
        blurb: v.optional(v.string()),
        stock: v.optional(v.number()),
        sku: v.optional(v.string()),
        cost: v.optional(v.number()),
        active: v.optional(v.boolean()),
      })
    ),
  },
  handler: async (ctx, { key, rows }) => {
    await assertOwner(key);
    let created = 0;
    let updated = 0;
    for (const r of rows) {
      const existing = await ctx.db
        .query("products")
        .withIndex("by_slug", (q) => q.eq("slug", r.slug))
        .first();
      const data: Record<string, unknown> = {
        slug: r.slug,
        name: r.name,
        category: r.category,
        price: r.price,
        image: r.image ?? "",
        blurb: r.blurb ?? "",
        stock: r.stock ?? 0,
        active: r.active ?? true,
      };
      if (r["sku"]) data["sku"] = r["sku"] as string;
      if (r["cost"] !== undefined) data["cost"] = r["cost"] as number;
      if (existing) {
        await ctx.db.patch(existing._id, data as any);
        updated += 1;
      } else {
        await ctx.db.insert("products", data as any);
        created += 1;
      }
    }
    await log(ctx, {
      action: "product.import",
      targetType: "product",
      summary: `Imported ${rows.length} rows (${created} new, ${updated} updated)`,
    });
    return { created, updated };
  },
});

export const bulkPrice = mutation({
  args: {
    key: v.string(),
    ids: v.array(v.id("products")),
    mode: v.union(v.literal("percent"), v.literal("fixed")),
    value: v.number(),
  },
  returns: v.number(),
  handler: async (ctx, { key, ids, mode, value }) => {
    await assertOwner(key);
    for (const id of ids) {
      const p = await ctx.db.get(id);
      if (!p) continue;
      const newPrice = mode === "percent" ? Math.round(p.price * (1 + value / 100) * 100) / 100 : Math.round((p.price + value) * 100) / 100;
      if (newPrice <= 0) continue;
      await ctx.db.patch(id, { price: newPrice });
    }
    await log(ctx, { action: "product.bulkPrice", targetType: "product", summary: `Bulk price ${mode} ${value} on ${ids.length} products` });
    return ids.length;
  },
});
