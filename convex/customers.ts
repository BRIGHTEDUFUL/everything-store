import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, internalMutation, query } from "./_generated/server";
import { assertOwner } from "./auth";
import { log } from "./audit";
import { hashPassword } from "./customerAuth";

const customer = v.object({
  _id: v.id("customers"),
  _creationTime: v.number(),
  email: v.string(),
  name: v.string(),
  phone: v.string(),
  address: v.string(),
  city: v.string(),
  note: v.optional(v.string()),
  tags: v.optional(v.array(v.string())),
  role: v.optional(
    v.union(v.literal("customer"), v.literal("staff"), v.literal("manager"), v.literal("admin"))
  ),
  status: v.optional(v.union(v.literal("active"), v.literal("suspended"))),
  hasPassword: v.optional(v.boolean()),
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
    const docs = await ctx.db.query("customers").withIndex("by_email").order("asc").take(200);
    return docs.map((c) => ({
      _id: c._id,
      _creationTime: c._creationTime,
      email: c.email,
      name: c.name,
      phone: c.phone,
      address: c.address,
      city: c.city,
      note: c.note,
      tags: c.tags,
      role: (c.role ?? (c.tags?.includes("admin") ? "admin" : c.tags?.includes("staff") ? "staff" : c.tags?.includes("manager") ? "manager" : "customer")) as "customer" | "staff" | "manager" | "admin",
      status: (c.status ?? "active") as "active" | "suspended",
      hasPassword: Boolean(c.passwordHash),
      ordersCount: c.ordersCount,
      totalSpent: c.totalSpent,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  },
});

export const adminListPaged = query({
  args: {
    key: v.string(),
    paginationOpts: paginationOptsValidator,
    search: v.optional(v.string()),
    tag: v.optional(v.string()),
    role: v.optional(v.string()),
  },
  handler: async (ctx, { key, paginationOpts, search, tag, role }) => {
    await assertOwner(key);
    const result = await ctx.db.query("customers").withIndex("by_email").order("asc").paginate(paginationOpts);
    const needle = (search ?? "").trim().toLowerCase();
    const mapped = result.page.map((c) => ({
      ...c,
      role: (c.role ?? (c.tags?.includes("admin") ? "admin" : c.tags?.includes("staff") ? "staff" : c.tags?.includes("manager") ? "manager" : "customer")) as "customer" | "staff" | "manager" | "admin",
      status: (c.status ?? "active") as "active" | "suspended",
      hasPassword: Boolean(c.passwordHash),
    }));
    const filtered = mapped.filter((c) => {
      if (needle && !`${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(needle)) return false;
      if (tag && !(c.tags ?? []).includes(tag)) return false;
      if (role && c.role !== role) return false;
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

export const update = mutation({
  args: {
    key: v.string(),
    id: v.id("customers"),
    name: v.string(),
    phone: v.string(),
    address: v.string(),
    city: v.string(),
    note: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
  },
  returns: v.null(),
  handler: async (ctx, { key, id, ...fields }) => {
    await assertOwner(key);
    await ctx.db.patch(id, { ...fields, updatedAt: Date.now() });
    await log(ctx, { action: "customer.update", targetType: "customer", targetId: String(id), summary: "Updated customer profile" });
    return null;
  },
});

export const merge = mutation({
  args: { key: v.string(), targetId: v.id("customers"), sourceId: v.id("customers") },
  returns: v.null(),
  handler: async (ctx, { key, targetId, sourceId }) => {
    await assertOwner(key);
    if (targetId === sourceId) throw new Error("Cannot merge a customer into itself");
    const target = await ctx.db.get(targetId);
    const source = await ctx.db.get(sourceId);
    if (!target || !source) throw new Error("Customer not found");
    await ctx.db.patch(targetId, {
      ordersCount: target.ordersCount + source.ordersCount,
      totalSpent: target.totalSpent + source.totalSpent,
      ...(target.note || source.note ? { note: target.note ?? source.note } : {}),
      tags: Array.from(new Set([...(target.tags ?? []), ...(source.tags ?? [])])),
      updatedAt: Date.now(),
    });
    const orders = await ctx.db.query("orders").withIndex("by_customer", (q) => q.eq("customerId", sourceId)).collect();
    for (const o of orders) await ctx.db.patch(o._id, { customerId: targetId });
    await ctx.db.delete(sourceId);
    await log(ctx, { action: "customer.merge", targetType: "customer", targetId: String(targetId), summary: `Merged ${source.email} into ${target.email}` });
    return null;
  },
});

export const setRole = mutation({
  args: {
    key: v.string(),
    id: v.id("customers"),
    role: v.union(v.literal("customer"), v.literal("staff"), v.literal("manager"), v.literal("admin")),
    initialPassword: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, { key, id, role, initialPassword }) => {
    await assertOwner(key);
    const target = await ctx.db.get(id);
    if (!target) throw new Error("Customer account not found");

    const currentTags = target.tags ?? [];
    const otherTags = currentTags.filter((t) => !["admin", "staff", "manager"].includes(t));
    const newTags = role === "customer" ? otherTags : Array.from(new Set([...otherTags, role]));

    const patch: Record<string, unknown> = {
      role,
      tags: newTags,
      updatedAt: Date.now(),
    };

    if (initialPassword && initialPassword.trim()) {
      if (initialPassword.length < 8) throw new Error("Password must be at least 8 characters");
      patch.passwordHash = hashPassword(initialPassword);
    }

    await ctx.db.patch(id, patch);
    await log(ctx, {
      action: "customer.role",
      targetType: "customer",
      targetId: String(id),
      summary: `Changed role of ${target.email} to ${role}`,
    });
    return null;
  },
});

export const resetPassword = mutation({
  args: {
    key: v.string(),
    id: v.id("customers"),
    newPassword: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { key, id, newPassword }) => {
    await assertOwner(key);
    if (newPassword.length < 8) throw new Error("Password must be at least 8 characters");
    const target = await ctx.db.get(id);
    if (!target) throw new Error("Customer account not found");

    await ctx.db.patch(id, {
      passwordHash: hashPassword(newPassword),
      updatedAt: Date.now(),
    });

    // Invalidate all active customer sessions for this account
    const sessions = await ctx.db
      .query("customerSessions")
      .withIndex("by_customer", (q) => q.eq("customerId", id))
      .collect();
    for (const s of sessions) {
      await ctx.db.delete(s._id);
    }

    await log(ctx, {
      action: "customer.reset_password",
      targetType: "customer",
      targetId: String(id),
      summary: `Reset password for ${target.email}`,
    });
    return null;
  },
});

export const setStatus = mutation({
  args: {
    key: v.string(),
    id: v.id("customers"),
    status: v.union(v.literal("active"), v.literal("suspended")),
  },
  returns: v.null(),
  handler: async (ctx, { key, id, status }) => {
    await assertOwner(key);
    const target = await ctx.db.get(id);
    if (!target) throw new Error("Customer account not found");

    await ctx.db.patch(id, {
      status,
      updatedAt: Date.now(),
    });

    if (status === "suspended") {
      const sessions = await ctx.db
        .query("customerSessions")
        .withIndex("by_customer", (q) => q.eq("customerId", id))
        .collect();
      for (const s of sessions) {
        await ctx.db.delete(s._id);
      }
    }

    await log(ctx, {
      action: status === "suspended" ? "customer.suspend" : "customer.activate",
      targetType: "customer",
      targetId: String(id),
      summary: `${status === "suspended" ? "Suspended" : "Activated"} account ${target.email}`,
    });
    return null;
  },
});

export const createAccount = mutation({
  args: {
    key: v.string(),
    email: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.optional(v.string()),
    role: v.union(v.literal("customer"), v.literal("staff"), v.literal("manager"), v.literal("admin")),
    password: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    note: v.optional(v.string()),
  },
  returns: v.id("customers"),
  handler: async (ctx, { key, email, name, phone, address, city, role, password, tags, note }) => {
    await assertOwner(key);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) throw new Error("A valid email address is required");

    const existing = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail))
      .first();
    if (existing) throw new Error(`An account with email ${cleanEmail} already exists`);

    let passwordHash: string | undefined = undefined;
    if (password && password.trim()) {
      if (password.length < 8) throw new Error("Password must be at least 8 characters");
      passwordHash = hashPassword(password);
    }

    const roleTags = role === "customer" ? [] : [role];
    const combinedTags = Array.from(new Set([...(tags ?? []), ...roleTags]));
    const now = Date.now();

    const id = await ctx.db.insert("customers", {
      email: cleanEmail,
      name: name.trim() || cleanEmail.split("@")[0],
      phone: phone?.trim() ?? "",
      address: address?.trim() ?? "",
      city: city?.trim() ?? "",
      note,
      tags: combinedTags,
      role,
      status: "active",
      ordersCount: 0,
      totalSpent: 0,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });

    await log(ctx, {
      action: "customer.create",
      targetType: "customer",
      targetId: String(id),
      summary: `Created new ${role} account for ${cleanEmail}`,
    });

    return id;
  },
});

export const deleteAccount = mutation({
  args: {
    key: v.string(),
    id: v.id("customers"),
  },
  returns: v.null(),
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const target = await ctx.db.get(id);
    if (!target) throw new Error("Customer account not found");

    // Unlink orders so financial statistics remain intact
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_customer", (q) => q.eq("customerId", id))
      .collect();
    for (const o of orders) {
      await ctx.db.patch(o._id, { customerId: undefined });
    }

    // Delete sessions
    const sessions = await ctx.db
      .query("customerSessions")
      .withIndex("by_customer", (q) => q.eq("customerId", id))
      .collect();
    for (const s of sessions) {
      await ctx.db.delete(s._id);
    }

    // Delete customer
    await ctx.db.delete(id);

    await log(ctx, {
      action: "customer.delete",
      targetType: "customer",
      targetId: String(id),
      summary: `Deleted account ${target.email}`,
    });

    return null;
  },
});
