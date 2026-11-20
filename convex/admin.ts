import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner, issueSessionToken } from "./admin_auth";
import { log } from "./audit";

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
