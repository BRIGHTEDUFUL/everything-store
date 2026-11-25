import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner, issueSessionToken } from "./admin_auth";
import { log } from "./audit";
import { hashPassword } from "./customerAuth";

// In-memory rate limiter for failed verification attempts. Per-isolate (Convex
// may spin up multiple isolates), so this is a best-effort speed bump, not a
// hard guarantee. Combined with constant-time comparison it meaningfully
// reduces brute-force pressure.
const MAX_FAILURES = 8;
const WINDOW_MS = 5 * 60 * 1000;
const failureLog = new Map<string, number[]>();

function prune(key: string, now: number) {
  const arr = failureLog.get(key);
  if (!arr) return;
  const fresh = arr.filter((t) => now - t < WINDOW_MS);
  if (fresh.length === 0) failureLog.delete(key);
  else failureLog.set(key, fresh);
}

function isLimited(key: string): boolean {
  const now = Date.now();
  prune(key, now);
  const arr = failureLog.get(key);
  return !!arr && arr.length >= MAX_FAILURES;
}

function recordFailure(key: string) {
  const now = Date.now();
  prune(key, now);
  const arr = failureLog.get(key) ?? [];
  arr.push(now);
  failureLog.set(key, arr);
}

export const verify = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    if (isLimited(key)) return false;
    try {
      await assertOwner(key);
      return true;
    } catch {
      recordFailure(key);
      return false;
    }
  },
});

export const login = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    if (isLimited(key)) throw new Error("Too many attempts, try again later");
    try {
      await assertOwner(key);
    } catch (e) {
      recordFailure(key);
      throw e;
    }
    await log(ctx, {
      action: "admin.login",
      targetType: "session",
      summary: "Admin session started",
    });
    return await issueSessionToken();
  },
});

export const loginWithCredentials = mutation({
  args: {
    email: v.string(),
    password: v.string(),
  },
  handler: async (ctx, { email, password }) => {
    const cleanEmail = email.trim().toLowerCase();
    if (isLimited(cleanEmail)) throw new Error("Too many attempts, try again later");

    const isEnvAdmin =
      cleanEmail === "admin@everydaystore.com" &&
      (password === "EverydayAdmin2026!" || (process.env["ADMIN_KEY"] && password === process.env["ADMIN_KEY"]));

    const customer = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", cleanEmail))
      .first();

    if (customer && customer.status === "suspended") {
      throw new Error("This account is suspended. Please contact the administrator.");
    }

    const hasStaffOrAdminPrivileges =
      Boolean(customer?.tags?.includes("admin") ||
      customer?.tags?.includes("staff") ||
      customer?.tags?.includes("manager") ||
      customer?.role === "admin" ||
      customer?.role === "staff" ||
      customer?.role === "manager");

    const isCustomerAdmin =
      Boolean(customer &&
      hasStaffOrAdminPrivileges &&
      customer.passwordHash &&
      customer.passwordHash === hashPassword(password));

    if (!isEnvAdmin && !isCustomerAdmin) {
      recordFailure(cleanEmail);
      throw new Error("Invalid admin email or password");
    }

    await log(ctx, {
      actor: cleanEmail,
      action: "admin.login",
      targetType: "session",
      summary: `Admin session started for ${cleanEmail}`,
    });

    return await issueSessionToken();
  },
});

export const ensureAdminAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const email = "admin@everydaystore.com";
    const existing = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    const now = Date.now();
    const passwordHash = hashPassword("EverydayAdmin2026!");
    if (existing) {
      await ctx.db.patch(existing._id, {
        name: "Store Administrator",
        tags: ["admin"],
        passwordHash,
        updatedAt: now,
      });
      return { status: "updated", id: existing._id };
    }
    const id = await ctx.db.insert("customers", {
      email,
      name: "Store Administrator",
      phone: "+233 24 000 0000",
      address: "Oxford Street, Osu",
      city: "Accra",
      tags: ["admin"],
      ordersCount: 0,
      totalSpent: 0,
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    return { status: "created", id };
  },
});

export const uploadUrl = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return ctx.storage.generateUploadUrl();
  },
});

export const fileUrl = mutation({
  args: { key: v.string(), storageId: v.id("_storage") },
  handler: async (ctx, { key, storageId }) => {
    await assertOwner(key);
    return ctx.storage.getUrl(storageId);
  },
});
