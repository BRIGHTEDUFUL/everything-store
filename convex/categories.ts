/* eslint-disable @typescript-eslint/no-explicit-any */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwner } from "./auth";
import { log } from "./audit";

const category = v.object({
  _id: v.id("categories"),
  _creationTime: v.number(),
  name: v.string(),
  slug: v.string(),
  description: v.optional(v.string()),
  image: v.optional(v.string()),
  icon: v.optional(v.string()),
  order: v.number(),
  active: v.boolean(),
  parentId: v.optional(v.id("categories")),
  productCount: v.number(),
});

async function withCounts(
  ctx: { db: any },
  rows: Array<{
    _id: any;
    _creationTime: number;
    name: string;
    slug: string;
    description?: string;
    image?: string;
    icon?: string;
    order: number;
    active: boolean;
    parentId?: any;
  }>,
) {
  return Promise.all(
    rows.map(async (c) => ({
      ...c,
      productCount: (
        await ctx.db
          .query("products")
          .withIndex("by_category", (q: any) => q.eq("categoryId", c._id))
          .collect()
      ).length,
    })),
  );
}

export const list = query({
  args: {},
  returns: v.array(category),
  handler: async (ctx) => {
    const rows = await ctx.db.query("categories").withIndex("by_order").collect();
    return await withCounts(
      ctx,
      rows.filter((r) => r.active),
    );
  },
});

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(category),
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    const rows = await ctx.db.query("categories").withIndex("by_order").collect();
    return await withCounts(ctx, rows);
  },
});

export const getBySlug = query({
  args: { slug: v.string() },
  returns: v.union(category, v.null()),
  handler: async (ctx, { slug }) => {
    const row = await ctx.db
      .query("categories")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();
    return row ? (await withCounts(ctx, [row]))[0] : null;
  },
});

export const save = mutation({
  args: {
    key: v.string(),
    id: v.optional(v.id("categories")),
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    image: v.optional(v.string()),
    icon: v.optional(v.string()),
    order: v.number(),
    active: v.boolean(),
    parentId: v.optional(v.id("categories")),
  },
  returns: v.id("categories"),
  handler: async (ctx, { key, id, ...fields }) => {
    await assertOwner(key);
    const clash = await ctx.db
      .query("categories")
      .withIndex("by_slug", (q) => q.eq("slug", fields.slug))
      .unique();
    if (clash && clash._id !== id) throw new Error("That web name is already used");
    if (id) {
      await ctx.db.patch(id, fields);
      await log(ctx, {
        action: "category.save",
        targetType: "category",
        targetId: String(id),
        summary: `Updated category ${fields.name}`,
      });
      return id;
    }
    const newId = await ctx.db.insert("categories", fields);
    await log(ctx, {
      action: "category.save",
      targetType: "category",
      targetId: String(newId),
      summary: `Created category ${fields.name}`,
    });
    return newId;
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("categories") },
  returns: v.null(),
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const children = await ctx.db.query("categories").collect();
    if (children.some((c) => c.parentId === id))
      throw new Error("Remove or move its subcategories first");
    const cat = await ctx.db.get(id);
    const products = await ctx.db
      .query("products")
      .withIndex("by_category", (q) => q.eq("categoryId", id))
      .collect();
    for (const p of products) await ctx.db.patch(p._id, { categoryId: undefined });
    await ctx.db.delete(id);
    await log(ctx, {
      action: "category.remove",
      targetType: "category",
      targetId: String(id),
      summary: `Removed category ${cat?.name ?? id}`,
    });
    return null;
  },
});
