import { query } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

/**
 * Best-effort audit log writer. Never throws — a logging failure must not
 * break the calling mutation.
 */
export async function log(
  ctx: unknown,
  args: {
    action: string;
    targetType?: string;
    targetId?: string;
    summary: string;
    detail?: string;
  },
) {
  try {
    const db = (ctx as { db: { insert: (table: string, value: unknown) => Promise<unknown> } }).db;
    await db.insert("adminAudit", {
      actor: "owner",
      action: args.action,
      targetType: args.targetType,
      targetId: args.targetId,
      summary: args.summary,
      detail: args.detail,
      at: Date.now(),
    });
  } catch {
    // intentionally swallowed
  }
}

export const adminList = query({
  args: { key: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, { key, limit }) => {
    await assertOwner(key);
    const n = Math.min(limit ?? 200, 500);
    return await ctx.db.query("adminAudit").withIndex("by_at").order("desc").take(n);
  },
});
