import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

export const verify = query({
  args: { key: v.string() },
  handler: async (_ctx, { key }) => { try { assertOwner(key); return true; } catch { return false; } },
});

export const uploadUrl = mutation({
  args: { key: v.string() },
  handler: async (ctx, { key }) => { assertOwner(key); return ctx.storage.generateUploadUrl(); },
});

export const fileUrl = mutation({
  args: { key: v.string(), storageId: v.id("_storage") },
  handler: async (ctx, { key, storageId }) => { assertOwner(key); return ctx.storage.getUrl(storageId); },
});
