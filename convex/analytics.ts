import { query } from "./_generated/server";
import { v } from "convex/values";
import { assertOwner } from "./auth";

function inRange(o: { createdAt: number }, from: number, to: number) {
  return o.createdAt >= from && o.createdAt <= to;
}

export const summary = query({
  args: { key: v.string(), from: v.number(), to: v.number() },
  handler: async (ctx, { key, from, to }) => {
    await assertOwner(key);
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_createdAt", (q) => q.gte("createdAt", from).lte("createdAt", to))
      .collect();
    let revenue = 0;
    let units = 0;
    let refunds = 0;
    let refundsValue = 0;
    let count = 0;
    for (const o of orders) {
      if (o.paymentStatus === "paid") {
        count += 1;
        revenue += o.total;
        units += o.items.reduce((n, i) => n + i.qty, 0);
      }
      if (o.paymentStatus === "refunded") {
        refunds += 1;
        refundsValue += o.total;
      }
    }
    return {
      revenue: Math.round(revenue * 100) / 100,
      orders: count,
      units,
      aov: count ? Math.round((revenue / count) * 100) / 100 : 0,
      refunds,
      refundsValue: Math.round(refundsValue * 100) / 100,
    };
  },
});

export const byDay = query({
  args: { key: v.string(), from: v.number(), to: v.number() },
  handler: async (ctx, { key, from, to }) => {
    await assertOwner(key);
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_createdAt", (q) => q.gte("createdAt", from).lte("createdAt", to))
      .collect();
    const buckets = new Map<string, { label: string; revenue: number; orders: number }>();
    const cursor = new Date(from);
    cursor.setHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setHours(0, 0, 0, 0);
    for (const d = new Date(cursor); d <= end; d.setDate(d.getDate() + 1)) {
      const key = d.toDateString();
      buckets.set(key, {
        label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const o of orders) {
      if (o.paymentStatus !== "paid") continue;
      const k = new Date(o.createdAt).toDateString();
      const b = buckets.get(k);
      if (b) {
        b.revenue += o.total;
        b.orders += 1;
      }
    }
    return Array.from(buckets.values()).map((b) => ({
      label: b.label,
      revenue: Math.round(b.revenue * 100) / 100,
      orders: b.orders,
    }));
  },
});

export const bestSellers = query({
  args: { key: v.string(), from: v.number(), to: v.number(), limit: v.optional(v.number()) },
  handler: async (ctx, { key, from, to, limit }) => {
    await assertOwner(key);
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_createdAt", (q) => q.gte("createdAt", from).lte("createdAt", to))
      .collect();
    const map = new Map<string, { slug: string; name: string; units: number; revenue: number }>();
    for (const o of orders) {
      if (o.paymentStatus !== "paid") continue;
      for (const line of o.items) {
        const cur = map.get(line.slug) ?? {
          slug: line.slug,
          name: line.name,
          units: 0,
          revenue: 0,
        };
        cur.units += line.qty;
        cur.revenue += line.unitPrice * line.qty;
        map.set(line.slug, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.units - a.units)
      .slice(0, Math.min(limit ?? 10, 50));
  },
});

export const paymentMix = query({
  args: { key: v.string(), from: v.number(), to: v.number() },
  handler: async (ctx, { key, from, to }) => {
    await assertOwner(key);
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_createdAt", (q) => q.gte("createdAt", from).lte("createdAt", to))
      .collect();
    const map = new Map<string, { method: string; orders: number; revenue: number }>();
    for (const o of orders) {
      const cur = map.get(o.paymentMethod) ?? { method: o.paymentMethod, orders: 0, revenue: 0 };
      cur.orders += 1;
      if (o.paymentStatus === "paid") cur.revenue += o.total;
      map.set(o.paymentMethod, cur);
    }
    return Array.from(map.values()).map((r) => ({
      method: r.method,
      orders: r.orders,
      revenue: Math.round(r.revenue * 100) / 100,
    }));
  },
});
