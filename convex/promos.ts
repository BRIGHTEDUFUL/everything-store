import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwner } from "./auth";

export const BUILTIN_PROMOS = [
  {
    code: "WELCOME10",
    type: "percentage" as const,
    value: 10,
    minOrderAmount: 100,
    description: "10% off your entire order",
    active: true,
  },
  {
    code: "EVERYDAY20",
    type: "percentage" as const,
    value: 20,
    minOrderAmount: 300,
    description: "20% off orders over GH₵300",
    active: true,
  },
  {
    code: "SAVE50",
    type: "fixed" as const,
    value: 50,
    minOrderAmount: 250,
    description: "GH₵50 off orders over GH₵250",
    active: true,
  },
  {
    code: "FREESHIP",
    type: "free_shipping" as const,
    value: 0,
    minOrderAmount: 0,
    description: "Free delivery on any order",
    active: true,
  },
];

export const validate = query({
  args: {
    code: v.string(),
    subtotal: v.number(),
  },
  returns: v.object({
    valid: v.boolean(),
    code: v.string(),
    discount: v.number(),
    freeShipping: v.boolean(),
    description: v.optional(v.string()),
    type: v.optional(v.string()),
    value: v.optional(v.number()),
    message: v.optional(v.string()),
  }),
  handler: async (ctx, { code, subtotal }) => {
    const clean = (code ?? "").trim().toUpperCase();
    if (!clean) {
      return { valid: false, code: clean, discount: 0, freeShipping: false, message: "Please enter a promo code." };
    }

    const dbPromo = await ctx.db
      .query("promos")
      .withIndex("by_code", (q) => q.eq("code", clean))
      .unique();

    const promo = dbPromo ?? BUILTIN_PROMOS.find((p) => p.code === clean);

    if (!promo || !promo.active) {
      return { valid: false, code: clean, discount: 0, freeShipping: false, message: "Invalid or inactive promo code." };
    }

    if ("expiresAt" in promo && promo.expiresAt && promo.expiresAt < Date.now()) {
      return { valid: false, code: clean, discount: 0, freeShipping: false, message: "This promo code has expired." };
    }

    if ("usageLimit" in promo && promo.usageLimit && (promo.usageCount ?? 0) >= promo.usageLimit) {
      return { valid: false, code: clean, discount: 0, freeShipping: false, message: "This promo code has reached its usage limit." };
    }

    if (promo.minOrderAmount && subtotal < promo.minOrderAmount) {
      return {
        valid: false,
        code: clean,
        discount: 0,
        freeShipping: false,
        message: `Minimum order amount of GH₵${promo.minOrderAmount} required for ${promo.code}.`,
      };
    }

    let discount = 0;
    let freeShipping = false;

    if (promo.type === "percentage") {
      const raw = Math.round(subtotal * (promo.value / 100) * 100) / 100;
      discount = ("maxDiscount" in promo && promo.maxDiscount) ? Math.min(raw, promo.maxDiscount) : raw;
    } else if (promo.type === "fixed") {
      discount = Math.min(subtotal, promo.value);
    } else if (promo.type === "free_shipping") {
      freeShipping = true;
    }

    return {
      valid: true,
      code: promo.code,
      discount,
      freeShipping,
      description: promo.description,
      type: promo.type,
      value: promo.value,
      message: `${promo.code} applied!`,
    };
  },
});

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("promos").order("desc").collect();
  },
});

export const save = mutation({
  args: {
    key: v.string(),
    id: v.optional(v.id("promos")),
    code: v.string(),
    type: v.union(v.literal("percentage"), v.literal("fixed"), v.literal("free_shipping")),
    value: v.number(),
    minOrderAmount: v.optional(v.number()),
    maxDiscount: v.optional(v.number()),
    active: v.boolean(),
    usageLimit: v.optional(v.number()),
    expiresAt: v.optional(v.number()),
    description: v.optional(v.string()),
  },
  handler: async (ctx, { key, id, ...data }) => {
    await assertOwner(key);
    const code = data.code.trim().toUpperCase();
    if (!code) throw new Error("Promo code is required");

    if (id) {
      await ctx.db.patch(id, { ...data, code });
      return id;
    }

    const existing = await ctx.db.query("promos").withIndex("by_code", (q) => q.eq("code", code)).unique();
    if (existing) throw new Error("A promo with this code already exists");

    return await ctx.db.insert("promos", {
      ...data,
      code,
      usageCount: 0,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("promos") },
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    await ctx.db.delete(id);
    return true;
  },
});
