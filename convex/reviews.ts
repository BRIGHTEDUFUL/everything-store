import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwner } from "./auth";

/** Public: list approved reviews for a product slug */
export const listForProduct = query({
  args: { productSlug: v.string() },
  handler: async (ctx, { productSlug }) => {
    const rows = await ctx.db
      .query("reviews")
      .withIndex("by_productSlug", (q) => q.eq("productSlug", productSlug))
      .order("desc")
      .collect();
    // Show approved ones, plus any that haven't been explicitly rejected (approved === undefined)
    return rows.filter((r) => r.approved !== false);
  },
});

/** Public: submit a review */
export const submit = mutation({
  args: {
    productSlug: v.string(),
    customerName: v.string(),
    customerEmail: v.string(),
    rating: v.number(),
    body: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (args.rating < 1 || args.rating > 5) throw new Error("Rating must be 1–5");
    if (!args.customerName.trim()) throw new Error("Name is required");
    if (!args.customerEmail.trim()) throw new Error("Email is required");
    const existing = await ctx.db
      .query("reviews")
      .withIndex("by_productSlug", (q) => q.eq("productSlug", args.productSlug))
      .filter((q) => q.eq(q.field("customerEmail"), args.customerEmail))
      .first();
    if (existing) throw new Error("You've already reviewed this product");
    await ctx.db.insert("reviews", {
      productSlug: args.productSlug,
      customerName: args.customerName,
      customerEmail: args.customerEmail,
      rating: args.rating,
      body: args.body,
      createdAt: Date.now(),
    });
    return null;
  },
});

/** Admin: list all reviews */
export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("reviews").withIndex("by_createdAt").order("desc").take(500);
  },
});

/** Admin: approve or reject a review */
export const moderate = mutation({
  args: { key: v.string(), reviewId: v.id("reviews"), approved: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { key, reviewId, approved }) => {
    await assertOwner(key);
    await ctx.db.patch(reviewId, { approved });
    return null;
  },
});

/** Admin: delete a review */
export const remove = mutation({
  args: { key: v.string(), reviewId: v.id("reviews") },
  returns: v.null(),
  handler: async (ctx, { key, reviewId }) => {
    await assertOwner(key);
    await ctx.db.delete(reviewId);
    return null;
  },
});
