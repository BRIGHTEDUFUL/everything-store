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
    const settings = await ctx.db.query("settings").first();
    const hasCustomOwnerKey = Boolean(settings?.ownerKeyHash);

    let ok = false;
    if (hasCustomOwnerKey) {
      const envKey = process.env["ADMIN_KEY"];
      ok =
        hashPassword(key) === settings!.ownerKeyHash ||
        Boolean(envKey && key === envKey);
      if (!ok) {
        recordFailure(key);
        throw new Error("Wrong owner key");
      }
    } else {
      try {
        await assertOwner(key);
        ok = true;
      } catch (e) {
        recordFailure(key);
        throw e;
      }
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

    // Only allow the default fallback password if the default admin account has no custom passwordHash yet
    const hasCustomPasswordOnDefault =
      cleanEmail === "admin@everydaystore.com" && Boolean(customer?.passwordHash);

    const isEnvAdmin =
      cleanEmail === "admin@everydaystore.com" &&
      ((!hasCustomPasswordOnDefault && password === "EverydayAdmin2026!") ||
        Boolean(process.env["ADMIN_KEY"] && password === process.env["ADMIN_KEY"]));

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

export const changePassword = mutation({
  args: {
    key: v.string(),
    currentEmail: v.optional(v.string()),
    newEmail: v.optional(v.string()),
    newPassword: v.string(),
  },
  handler: async (ctx, { key, currentEmail, newEmail, newPassword }) => {
    await assertOwner(key);
    if (newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters");
    }

    const lookupEmail = (currentEmail?.trim() || "admin@everydaystore.com").toLowerCase();
    const targetEmail = newEmail?.trim() ? newEmail.trim().toLowerCase() : lookupEmail;
    if (!targetEmail.includes("@")) {
      throw new Error("Please enter a valid email address");
    }

    const existing = await ctx.db
      .query("customers")
      .withIndex("by_email", (q) => q.eq("email", lookupEmail))
      .first();

    if (targetEmail !== lookupEmail) {
      const conflict = await ctx.db
        .query("customers")
        .withIndex("by_email", (q) => q.eq("email", targetEmail))
        .first();
      if (conflict) {
        throw new Error(`An account with email ${targetEmail} already exists`);
      }
    }

    const now = Date.now();
    const passwordHash = hashPassword(newPassword);

    if (existing) {
      const tags = Array.from(new Set([...(existing.tags ?? []), "admin"]));
      await ctx.db.patch(existing._id, {
        email: targetEmail,
        role: "admin",
        tags,
        passwordHash,
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("customers", {
        email: targetEmail,
        name: "Store Administrator",
        phone: "",
        address: "",
        city: "",
        role: "admin",
        status: "active",
        tags: ["admin"],
        ordersCount: 0,
        totalSpent: 0,
        passwordHash,
        createdAt: now,
        updatedAt: now,
      });
    }

    await log(ctx, {
      actor: targetEmail,
      action: "admin.password_change",
      targetType: "session",
      summary:
        targetEmail !== lookupEmail
          ? `Updated admin email to ${targetEmail} and changed password`
          : `Changed admin password for ${targetEmail}`,
    });

    return { email: targetEmail };
  },
});

export const changeOwnerKey = mutation({
  args: {
    key: v.string(),
    newOwnerKey: v.string(),
  },
  handler: async (ctx, { key, newOwnerKey }) => {
    await assertOwner(key);
    if (newOwnerKey.trim().length < 8) {
      throw new Error("Owner key must be at least 8 characters");
    }

    const ownerKeyHash = hashPassword(newOwnerKey.trim());
    const cur = await ctx.db.query("settings").first();
    if (cur) {
      await ctx.db.patch(cur._id, { ownerKeyHash });
    } else {
      await ctx.db.insert("settings", {
        storeName: "Akoma Market",
        banner: "Free shipping over GH₵500 · 30-day returns",
        freeShipping: 500,
        lowStockDefault: 5,
        open: true,
        ownerKeyHash,
      });
    }

    await log(ctx, {
      action: "admin.owner_key_change",
      targetType: "settings",
      summary: "Updated custom Owner Key",
    });

    return { updated: true };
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
