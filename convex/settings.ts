import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";
import { log } from "./audit";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const s = await ctx.db.query("settings").first();
    if (!s) return null;
    const { ownerKeyHash, ...rest } = s;
    return { ...rest, hasCustomOwnerKey: Boolean(ownerKeyHash) };
  },
});

export const update = mutation({
  args: {
    key: v.string(),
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
  },
  handler: async (ctx, { key, ...s }) => {
    await assertOwner(key);
    const cur = await ctx.db.query("settings").first();
    if (cur) await ctx.db.patch(cur._id, s);
    else await ctx.db.insert("settings", s);
    await log(ctx, {
      action: "settings.update",
      targetType: "settings",
      summary: "Updated store settings",
    });
  },
});
