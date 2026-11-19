import { v } from "convex/values";
import { mutation, internalMutation, query } from "./_generated/server";
import { assertOwner } from "./auth";

const customer = v.object({
  _id: v.id("customers"),
  _creationTime: v.number(),
  email: v.string(),
  name: v.string(),
  phone: v.string(),
  address: v.string(),
  city: v.string(),
  note: v.optional(v.string()),
  ordersCount: v.number(),
  totalSpent: v.number(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

// Called when an order is placed — shoppers never need to register an account.
export const upsertFromOrder = internalMutation({
  args: {
    email: v.string(),
    name: v.string(),
    phone: v.string(),
    address: v.string(),
    city: v.string(),
    note: v.optional(v.string()),
    total: v.number(),
  },
  returns: v.id("customers"),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .unique();
    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name,
        phone: args.phone,
        address: args.address,
        city: args.city,
        note: args.note ?? existing.note,
        ordersCount: existing.ordersCount + 1,
        totalSpent: existing.totalSpent + args.total,
        updatedAt: now,
      });
      return existing._id;
    }
    return await ctx.db.insert("customers", {
      email: args.email,
      name: args.name,
      phone: args.phone,
      address: args.address,
      city: args.city,
      note: args.note,
      ordersCount: 1,
      totalSpent: args.total,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(customer),
  handler: async (ctx, { key }) => {
    assertOwner(key);
    return await ctx.db.query("customers").withIndex("by_email").order("asc").take(200);
  },
});

// Returns only non-sensitive delivery details, and only with a matching phone suffix.
export const lookup = query({
  args: { email: v.string(), phoneLast4: v.string() },
  returns: v.union(
    v.object({ name: v.string(), address: v.string(), city: v.string() }),
    v.null()
  ),
  handler: async (ctx, { email, phoneLast4 }) => {
    const c = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", email.trim().toLowerCase()))
      .unique();
    if (!c || !c.phone.endsWith(phoneLast4.trim())) return null;
    return { name: c.name, address: c.address, city: c.city };
  },
});

export const setNote = mutation({
  args: { key: v.string(), id: v.id("customers"), note: v.string() },
  returns: v.null(),
  handler: async (ctx, { key, id, note }) => {
    assertOwner(key);
    await ctx.db.patch(id, { note, updatedAt: Date.now() });
    return null;
  },
});
