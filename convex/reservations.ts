import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";
import { internal } from "./_generated/api";

const TTL_MS = 20 * 60 * 1000; // 20 minutes

/** Upsert a reservation — called when user adds to cart */
export const reserve = mutation({
  args: {
    sessionId: v.string(),
    productSlug: v.string(),
    variantLabel: v.optional(v.string()),
    qty: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { sessionId, productSlug, variantLabel, qty }) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("reservations")
      .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
      .filter((q) =>
        q.and(
          q.eq(q.field("productSlug"), productSlug),
          variantLabel
            ? q.eq(q.field("variantLabel"), variantLabel)
            : q.eq(q.field("variantLabel"), undefined),
        ),
      )
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, { qty, expiresAt: now + TTL_MS });
    } else {
      await ctx.db.insert("reservations", {
        sessionId,
        productSlug,
        variantLabel,
        qty,
        expiresAt: now + TTL_MS,
      });
    }

    await ctx.scheduler.runAfter(TTL_MS + 60_000, internal.reservations.expireSession, {
      sessionId,
      productSlug,
      variantLabel: variantLabel ?? null,
    });
    return null;
  },
});

/** Remove reservation for a session (call on checkout complete or cart clear) */
export const release = mutation({
  args: { sessionId: v.string() },
  returns: v.null(),
  handler: async (ctx, { sessionId }) => {
    const rows = await ctx.db
      .query("reservations")
      .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
      .collect();
    for (const r of rows) await ctx.db.delete(r._id);
    return null;
  },
});

/** How much of a product is currently reserved by OTHER sessions */
export const reservedQty = query({
  args: {
    productSlug: v.string(),
    variantLabel: v.optional(v.string()),
    excludeSession: v.optional(v.string()),
  },
  returns: v.number(),
  handler: async (ctx, { productSlug, variantLabel, excludeSession }) => {
    const now = Date.now();
    const rows = await ctx.db
      .query("reservations")
      .withIndex("by_productSlug", (q) => q.eq("productSlug", productSlug))
      .filter((q) => q.gt(q.field("expiresAt"), now))
      .collect();
    return rows
      .filter((r) => r.sessionId !== excludeSession)
      .filter((r) =>
        variantLabel ? r.variantLabel === variantLabel : !r.variantLabel,
      )
      .reduce((s, r) => s + r.qty, 0);
  },
});

/** Internal: clean up a specific reservation after TTL */
export const expireSession = internalMutation({
  args: {
    sessionId: v.string(),
    productSlug: v.string(),
    variantLabel: v.union(v.string(), v.null()),
  },
  returns: v.null(),
  handler: async (ctx, { sessionId, productSlug, variantLabel }) => {
    const now = Date.now();
    const rows = await ctx.db
      .query("reservations")
      .withIndex("by_session", (q) => q.eq("sessionId", sessionId))
      .filter((q) =>
        q.and(
          q.eq(q.field("productSlug"), productSlug),
          variantLabel !== null
            ? q.eq(q.field("variantLabel"), variantLabel)
            : q.eq(q.field("variantLabel"), undefined),
        ),
      )
      .collect();
    for (const r of rows) {
      if (r.expiresAt <= now) await ctx.db.delete(r._id);
    }
    return null;
  },
});
