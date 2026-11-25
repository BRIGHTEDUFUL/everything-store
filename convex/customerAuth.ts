import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const SESSION_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days

export function hashPassword(password: string): string {
  let hash = 0;
  const salted = `everyday-store-salt-2026::${password}`;
  for (let i = 0; i < salted.length; i++) {
    const char = salted.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return `h:${Math.abs(hash).toString(16)}:${salted.length}`;
}

function generateToken(): string {
  const arr = new Uint8Array(32);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const signup = mutation({
  args: {
    email: v.string(),
    name: v.string(),
    password: v.string(),
  },
  returns: v.string(),
  handler: async (ctx, { email, name, password }) => {
    if (password.length < 8) throw new Error("Password must be at least 8 characters");
    const cleanEmail = email.trim().toLowerCase();
    const existing = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail))
      .first();
    const passwordHash = hashPassword(password);
    const now = Date.now();
    let customerId;
    if (existing) {
      if (existing.passwordHash) {
        throw new Error("An account with that email already exists");
      }
      // Customer was created from an order, upgrade to account
      await ctx.db.patch(existing._id, {
        name: name.trim() || existing.name,
        passwordHash,
        updatedAt: now,
      });
      customerId = existing._id;
    } else {
      customerId = await ctx.db.insert("customers", {
        email: cleanEmail,
        name: name.trim(),
        phone: "",
        address: "",
        city: "",
        ordersCount: 0,
        totalSpent: 0,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }
    const token = generateToken();
    await ctx.db.insert("customerSessions", {
      customerId,
      token,
      expiresAt: now + SESSION_TTL,
      createdAt: now,
    });
    return token;
  },
});

export const login = mutation({
  args: { email: v.string(), password: v.string() },
  returns: v.string(),
  handler: async (ctx, { email, password }) => {
    const cleanEmail = email.trim().toLowerCase();
    const customer = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail))
      .first();
    if (!customer || !customer.passwordHash) throw new Error("Invalid email or password");
    if (customer.status === "suspended") throw new Error("Your account has been suspended. Please contact support.");
    const passwordHash = hashPassword(password);
    if (customer.passwordHash !== passwordHash) throw new Error("Invalid email or password");
    const token = generateToken();
    const now = Date.now();
    await ctx.db.insert("customerSessions", {
      customerId: customer._id,
      token,
      expiresAt: now + SESSION_TTL,
      createdAt: now,
    });
    return token;
  },
});

export const me = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (!token) return null;
    const session = await ctx.db
      .query("customerSessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!session || session.expiresAt < Date.now()) return null;
    const customer = await ctx.db.get(session.customerId);
    if (!customer || customer.status === "suspended") return null;
    return {
      _id: customer._id,
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      city: customer.city,
      tags: customer.tags ?? [],
      role: (customer.role ?? (customer.tags?.includes("admin") ? "admin" : customer.tags?.includes("staff") ? "staff" : "customer")) as "customer" | "staff" | "manager" | "admin",
      status: (customer.status ?? "active") as "active" | "suspended",
    };
  },
});

export const logout = mutation({
  args: { token: v.string() },
  returns: v.null(),
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("customerSessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (session) await ctx.db.delete(session._id);
    return null;
  },
});

export const myOrders = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const session = await ctx.db
      .query("customerSessions")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!session || session.expiresAt < Date.now()) return [];
    return await ctx.db
      .query("orders")
      .withIndex("by_customer", (q) => q.eq("customerId", session.customerId))
      .order("desc")
      .take(50);
  },
});
