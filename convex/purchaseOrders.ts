import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";
import { log } from "./audit";

const status = v.union(
  v.literal("draft"),
  v.literal("ordered"),
  v.literal("partially_received"),
  v.literal("received"),
  v.literal("cancelled"),
);

const lineItem = v.object({
  productId: v.id("products"),
  name: v.string(),
  sku: v.optional(v.string()),
  variantLabel: v.optional(v.string()),
  qtyOrdered: v.number(),
  qtyReceived: v.optional(v.number()),
  unitCost: v.number(),
});

export const adminList = query({
  args: { key: v.string() },
  handler: async (ctx, { key }) => {
    await assertOwner(key);
    const pos = await ctx.db.query("purchaseOrders").withIndex("by_status").collect();
    // return desc by createdAt
    return pos.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const save = mutation({
  args: {
    key: v.string(),
    id: v.optional(v.id("purchaseOrders")),
    supplierId: v.id("suppliers"),
    status,
    notes: v.optional(v.string()),
    expectedAt: v.optional(v.number()),
    items: v.array(lineItem),
  },
  handler: async (ctx, { key, id, supplierId, status: st, notes, expectedAt, items }) => {
    await assertOwner(key);
    const now = Date.now();
    const subtotal = items.reduce((sum, it) => sum + it.qtyOrdered * it.unitCost, 0);
    if (id) {
      const existing = await ctx.db.get(id);
      if (!existing) throw new Error("Purchase order not found");
      await ctx.db.patch(id, {
        supplierId,
        status: st,
        subtotal,
        updatedAt: now,
        ...(notes ? { notes } : {}),
        ...(expectedAt ? { expectedAt } : {}),
      });
      // replace line items
      const oldItems = await ctx.db
        .query("purchaseOrderItems")
        .withIndex("by_po", (q) => q.eq("poId", id))
        .collect();
      for (const oi of oldItems) await ctx.db.delete(oi._id);
      for (const it of items) {
        await ctx.db.insert("purchaseOrderItems", {
          poId: id,
          productId: it.productId,
          name: it.name,
          qtyOrdered: it.qtyOrdered,
          qtyReceived: it.qtyReceived ?? 0,
          unitCost: it.unitCost,
          ...(it.sku ? { sku: it.sku } : {}),
          ...(it.variantLabel ? { variantLabel: it.variantLabel } : {}),
        });
      }
      await log(ctx, {
        action: "po.save",
        targetType: "purchaseOrder",
        targetId: String(id),
        summary: `Updated PO ${existing.reference}`,
      });
      return id;
    }
    // generate reference
    const reference = `PO-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const newId = await ctx.db.insert("purchaseOrders", {
      reference,
      supplierId,
      status: st,
      subtotal,
      createdAt: now,
      updatedAt: now,
      ...(notes ? { notes } : {}),
      ...(expectedAt ? { expectedAt } : {}),
    });
    for (const it of items) {
      await ctx.db.insert("purchaseOrderItems", {
        poId: newId,
        productId: it.productId,
        name: it.name,
        qtyOrdered: it.qtyOrdered,
        qtyReceived: it.qtyReceived ?? 0,
        unitCost: it.unitCost,
        ...(it.sku ? { sku: it.sku } : {}),
        ...(it.variantLabel ? { variantLabel: it.variantLabel } : {}),
      });
    }
    await log(ctx, {
      action: "po.save",
      targetType: "purchaseOrder",
      targetId: String(newId),
      summary: `Created PO ${reference}`,
    });
    return newId;
  },
});

export const setStatus = mutation({
  args: { key: v.string(), id: v.id("purchaseOrders"), status },
  handler: async (ctx, { key, id, status: st }) => {
    await assertOwner(key);
    const po = await ctx.db.get(id);
    if (!po) throw new Error("Purchase order not found");
    const now = Date.now();
    const patch: { status: typeof st; updatedAt: number; receivedAt?: number } = { status: st, updatedAt: now };
    if (st === "received" && !po.receivedAt) patch.receivedAt = now;
    await ctx.db.patch(id, patch);
    await log(ctx, {
      action: "po.status",
      targetType: "purchaseOrder",
      targetId: String(id),
      summary: `PO ${po.reference} → ${st}`,
    });
  },
});

export const receive = mutation({
  args: {
    key: v.string(),
    id: v.id("purchaseOrders"),
    lines: v.array(v.object({ itemId: v.id("purchaseOrderItems"), qtyReceived: v.number() })),
  },
  handler: async (ctx, { key, id, lines }) => {
    await assertOwner(key);
    const po = await ctx.db.get(id);
    if (!po) throw new Error("Purchase order not found");
    const now = Date.now();
    for (const line of lines) {
      const item = await ctx.db.get(line.itemId);
      if (!item || item.poId !== id) throw new Error("Line item not found");
      const inc = Math.max(0, line.qtyReceived);
      const newReceived = item.qtyReceived + inc;
      await ctx.db.patch(item._id, { qtyReceived: newReceived });

      // update product stock + variant stock
      const product = await ctx.db.get(item.productId);
      if (product) {
        const after = (product.stock ?? 0) + inc;
        let variants = product.variants;
        if (item.variantLabel && variants) {
          variants = variants.map((vr) =>
            vr.label === item.variantLabel ? { ...vr, stock: vr.stock + inc } : vr,
          );
        }
        await ctx.db.patch(product._id, { stock: after, variants });
        await ctx.db.insert("movements", {
          productId: product._id,
          name: product.name,
          change: inc,
          after,
          reason: "Purchase order received",
          supplierId: po.supplierId,
          purchaseOrderId: id,
          at: now,
          ...(item.variantLabel ? { variantLabel: item.variantLabel } : {}),
        });
      }
    }
    // recompute status
    const items = await ctx.db
      .query("purchaseOrderItems")
      .withIndex("by_po", (q) => q.eq("poId", id))
      .collect();
    const fullyReceived = items.every((it) => it.qtyReceived >= it.qtyOrdered);
    const anyReceived = items.some((it) => it.qtyReceived > 0);
    const newStatus = fullyReceived ? "received" : anyReceived ? "partially_received" : po.status;
    const patch: {
      status: "draft" | "ordered" | "partially_received" | "received" | "cancelled";
      updatedAt: number;
      receivedAt?: number;
    } = { status: newStatus as "draft" | "ordered" | "partially_received" | "received" | "cancelled", updatedAt: now };
    if (fullyReceived && !po.receivedAt) patch.receivedAt = now;
    await ctx.db.patch(id, patch);
    await log(ctx, {
      action: "po.receive",
      targetType: "purchaseOrder",
      targetId: String(id),
      summary: `Received goods for PO ${po.reference}`,
    });
  },
});

export const itemsFor = query({
  args: { key: v.string(), poId: v.id("purchaseOrders") },
  handler: async (ctx, { key, poId }) => {
    await assertOwner(key);
    return await ctx.db
      .query("purchaseOrderItems")
      .withIndex("by_po", (q) => q.eq("poId", poId))
      .collect();
  },
});
