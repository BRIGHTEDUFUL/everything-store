import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";
import { log } from "./audit";

const fields = {
  name: v.string(),
  contactName: v.optional(v.string()),
  phone: v.optional(v.string()),
  email: v.optional(v.string()),
  address: v.optional(v.string()),
  notes: v.optional(v.string()),
  active: v.boolean(),
};

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    return await ctx.db.query("suppliers").withIndex("by_name").collect();
  },
});

export const save = mutation({
  args: { key: v.string(), id: v.optional(v.id("suppliers")), ...fields },
  handler: async (ctx, { key, id, ...s }) => {
    await assertOwner(key);
    const now = Date.now();
    if (id) {
      const existing = await ctx.db.get(id);
      if (!existing) throw new Error("Supplier not found");
      await ctx.db.patch(id, { ...s, updatedAt: now });
      await log(ctx, {
        action: "supplier.save",
        targetType: "supplier",
        targetId: String(id),
        summary: `Updated supplier ${s.name}`,
      });
      return id;
    }
    const newId = await ctx.db.insert("suppliers", { ...s, createdAt: now, updatedAt: now });
    await log(ctx, {
      action: "supplier.save",
      targetType: "supplier",
      targetId: String(newId),
      summary: `Created supplier ${s.name}`,
    });
    return newId;
  },
});

export const remove = mutation({
  args: { key: v.string(), id: v.id("suppliers") },
  handler: async (ctx, { key, id }) => {
    await assertOwner(key);
    const used = await ctx.db
      .query("purchaseOrders")
      .withIndex("by_supplier", (q) => q.eq("supplierId", id))
      .first();
    if (used) throw new Error("Supplier is referenced by purchase orders — deactivate instead");
    const s = await ctx.db.get(id);
    await ctx.db.delete(id);
    await log(ctx, {
      action: "supplier.remove",
      targetType: "supplier",
      targetId: String(id),
      summary: `Removed supplier ${s?.name ?? id}`,
    });
  },
});
