import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { assertOwner } from "./auth";
import { log } from "./audit";

const leadValidator = v.object({
  _id: v.id("leads"),
  _creationTime: v.number(),
  type: v.union(v.literal("newsletter"), v.literal("contact")),
  email: v.string(),
  name: v.optional(v.string()),
  message: v.optional(v.string()),
  read: v.optional(v.boolean()),
  createdAt: v.number(),
});

function cleanEmail(email: string) {
  const value = email.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(value)) throw new Error("Enter a valid email address");
  return value;
}

export const subscribe = mutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, { email }) => {
    const value = cleanEmail(email);
    const existing = await ctx.db
      .query("leads")
      .withIndex("by_email", (q) => q.eq("email", value))
      .first();
    if (!existing) {
      await ctx.db.insert("leads", { type: "newsletter", email: value, read: false, createdAt: Date.now() });
    }
    return null;
  },
});

export const contact = mutation({
  args: { name: v.string(), email: v.string(), message: v.string() },
  returns: v.null(),
  handler: async (ctx, { name, email, message }) => {
    const value = cleanEmail(email);
    if (!name.trim()) throw new Error("Please tell us your name");
    if (!message.trim()) throw new Error("Please write a message");
    await ctx.db.insert("leads", {
      type: "contact",
      email: value,
      name: name.trim(),
      message: message.trim(),
      read: false,
      createdAt: Date.now(),
    });
    return null;
  },
});

export const markRead = mutation({
  args: { key: v.string(), id: v.id("leads"), read: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { key, id, read }) => {
    await assertOwner(key);
    await ctx.db.patch(id, { read });
    return null;
  },
});

export const adminList = query({
  args: { key: v.string() },
  returns: v.array(leadValidator),
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("leads").withIndex("by_createdAt").order("desc").take(200);
  },
});

export const convertToCustomer = mutation({
  args: { key: v.string(), id: v.id("leads") },
  returns: v.id("customers"),
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const lead = await ctx.db.get(id);
    if (!lead) throw new Error("Lead not found");
    const existing = await ctx.db.query("customers").withIndex("by_email", (q) => q.eq("email", lead.email)).first();
    if (existing) {
      await ctx.db.patch(id, { read: true });
      return existing._id;
    }
    const now = Date.now();
    const newId = await ctx.db.insert("customers", {
      email: lead.email,
      name: lead.name ?? "",
      phone: "",
      address: "",
      city: "",
      ordersCount: 0,
      totalSpent: 0,
      createdAt: now,
      updatedAt: now,
      ...(lead.message ? { note: lead.message } : {}),
    });
    await ctx.db.patch(id, { read: true });
    await log(ctx, { action: "lead.convert", targetType: "lead", targetId: String(id), summary: `Converted lead ${lead.email} to customer` });
    return newId;
  },
});
