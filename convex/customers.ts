import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, internalMutation, query } from "./_generated/server";
import { assertOwner } from "./auth";
import { log } from "./audit";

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
      ordersCount: 1,
      totalSpent: args.total,
      createdAt: now,
      updatedAt: now,
      ...(args.note ? { note: args.note } : {}),
    });
  },
});

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(customer),
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("customers").withIndex("by_email").order("asc").take(200);
  },
});

export const adminListPaged = query({
  args: {
    key: v.string(),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    tag: v.optional(v.string()),
  },
  handler: async (ctx, { key, paginationOpts, search, tag }) => {
    await assertOwner(key);
    const result = await ctx.db.query("customers").withIndex("by_email").order("asc").paginate(paginationOpts);
    const needle = (search ?? "").trim().toLowerCase();
    const filtered = result.page.filter((c) => {
      if (needle && !`${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(needle)) return false;
      if (tag && !(c.tags ?? []).includes(tag)) return false;
      return true;
    });
    return { ...result, page: filtered };
  },
});

// Returns only non-sensitive delivery details, and only with a matching phone suffix.
export const lookup = query({
  args: { email: v.string(), phoneLast4: v.string() },
  returns: v.union(v.object({ name: v.string(), address: v.string(), city: v.string() }), v.null()),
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
    await assertOwner(key);
    await ctx.db.patch(id, { note, updatedAt: Date.now() });
    await log(ctx, {
      action: "customer.note",
      targetType: "customer",
      targetId: String(id),
      summary: "Updated customer note",
    });
    return null;
  },
});
