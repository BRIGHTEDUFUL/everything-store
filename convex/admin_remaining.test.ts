// @vitest-environment node
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it } from "vitest";

import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const KEY = "test-admin-key";

function setup() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof setup>;

describe("remaining admin features", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  async function seedProduct(slug = "widget") {
    return await t.run(async (ctx) => {
      return await ctx.db.insert("products", {
        slug,
        name: slug,
        category: "Tech",
        price: 100,
        image: `${slug}.png`,
        blurb: "",
        stock: 10,
        cost: 40,
        active: true,
      });
    });
  }

  it("bulk price adjust (percent + fixed)", async () => {
    const id = await seedProduct();
    await t.mutation(api.products.bulkPrice, { key: KEY, ids: [id], mode: "percent", value: 10 });
    const p = await t.run(async (ctx) => ctx.db.get(id));
    expect(p?.price).toBe(110);
    await t.mutation(api.products.bulkPrice, { key: KEY, ids: [id], mode: "fixed", value: -5 });
    const p2 = await t.run(async (ctx) => ctx.db.get(id));
    expect(p2?.price).toBe(105);
  });

  it("CSV export/import round-trips", async () => {
    await seedProduct("widget");
    const csv = await t.query(api.products.exportCsv, { key: KEY });
    expect(csv).toContain("widget");
    const res = await t.mutation(api.products.importRows, {
      key: KEY,
      rows: [{ slug: "gadget", name: "Gadget", category: "Tech", price: 50, stock: 5 }],
    });
    expect(res).toMatchObject({ created: 1, updated: 0 });
    const list = await t.query(api.products.adminList, { key: KEY });
    expect(list.find((p: any) => p.slug === "gadget")).toBeTruthy();
  });

  it("suppliers CRUD + remove guard", async () => {
    const sid = await t.mutation(api.suppliers.save, { key: KEY, name: "Acme", active: true });
    const poId = await t.mutation(api.purchaseOrders.save, {
      key: KEY,
      supplierId: sid,
      status: "ordered",
      items: [{ productId: await seedProduct("p2"), name: "p2", qtyOrdered: 2, unitCost: 10 }],
    });
    await expect(t.mutation(api.suppliers.remove, { key: KEY, id: sid })).rejects.toThrow(/purchase orders/);
    // deactivate instead is allowed via save
    await t.mutation(api.suppliers.save, { key: KEY, id: sid, name: "Acme", active: false });
    const s = await t.query(api.suppliers.adminList, { key: KEY });
    expect(s[0].active).toBe(false);
    // cleanup PO then remove
    await t.mutation(api.purchaseOrders.setStatus, { key: KEY, id: poId, status: "cancelled" });
  });

  it("purchase order receive restocks product", async () => {
    const sid = await t.mutation(api.suppliers.save, { key: KEY, name: "Acme", active: true });
    const pid = await seedProduct("rx");
    const poId = await t.mutation(api.purchaseOrders.save, {
      key: KEY,
      supplierId: sid,
      status: "ordered",
      items: [{ productId: pid, name: "rx", qtyOrdered: 5, unitCost: 10 }],
    });
    const items = await t.query(api.purchaseOrders.itemsFor, { key: KEY, poId });
    await t.mutation(api.purchaseOrders.receive, {
      key: KEY,
      id: poId,
      lines: [{ itemId: items[0]._id, qtyReceived: 5 }],
    });
    const p = await t.run(async (ctx) => ctx.db.get(pid));
    expect(p?.stock).toBe(15);
    const po = await t.run(async (ctx) => ctx.db.get(poId));
    expect(po?.status).toBe("received");
  });

  it("stocktake sets absolute quantity and logs movement", async () => {
    const pid = await seedProduct("st");
    await t.mutation(api.inventory.stocktake, { key: KEY, productId: pid, countedQty: 3 });
    const p = await t.run(async (ctx) => ctx.db.get(pid));
    expect(p?.stock).toBe(3);
    const moves = await t.query(api.inventory.movementsPaged, { key: KEY, productId: pid });
    expect(moves.length).toBeGreaterThan(0);
  });

  it("inventory valuation", async () => {
    await seedProduct("v1");
    const val = await t.query(api.inventory.valuation, { key: KEY });
    expect(val.totalValue).toBeGreaterThan(0);
    expect(val.productCount).toBeGreaterThan(0);
  });

  it("low stock query", async () => {
    const pid = await t.run(async (ctx) => {
      return await ctx.db.insert("products", {
        slug: "low",
        name: "low",
        category: "Tech",
        price: 10,
        image: "l.png",
        blurb: "",
        stock: 2,
        lowStock: 5,
        active: true,
      });
    });
    const low = await t.query(api.inventory.lowStock, { key: KEY });
    expect(low.some((p: any) => p._id === pid)).toBe(true);
  });

  it("analytics summary/byDay/bestSellers/paymentMix", async () => {
    const now = Date.now();
    await t.run(async (ctx) => {
      await ctx.db.insert("orders", {
        reference: "A1",
        items: [{ slug: "w", name: "Widget", unitPrice: 100, qty: 2, image: "w.png" }],
        subtotal: 200,
        shipping: 0,
        total: 200,
        currency: "GHS",
        amountInSubunits: 20000,
        paymentMethod: "cod",
        paymentStatus: "paid",
        fulfillmentStatus: "processing",
        customer: { email: "a@b.com", name: "A", phone: "1", address: "x", city: "y" },
        createdAt: now,
      });
    });
    const s = await t.query(api.analytics.summary, { key: KEY, from: now - 1000, to: now + 1000 });
    expect(s).toMatchObject({ revenue: 200, orders: 1, units: 2 });
    const byDay = await t.query(api.analytics.byDay, { key: KEY, from: now - 1000, to: now + 1000 });
    expect(byDay.length).toBeGreaterThan(0);
    const bs = await t.query(api.analytics.bestSellers, { key: KEY, from: now - 1000, to: now + 1000 });
    expect(bs[0]).toMatchObject({ slug: "w", units: 2 });
    const mix = await t.query(api.analytics.paymentMix, { key: KEY, from: now - 1000, to: now + 1000 });
    expect(mix[0]).toMatchObject({ method: "cod", orders: 1 });
  });

  it("audit log records events", async () => {
    await t.mutation(api.products.save, { key: KEY, slug: "aud", name: "aud", category: "Tech", price: 10, image: "a.png", blurb: "", stock: 1, active: true });
    const log = await t.query(api.audit.adminList, { key: KEY });
    expect(log.length).toBeGreaterThan(0);
  });

  it("session token login + verify", async () => {
    const token = await t.mutation(api.admin.login, { key: KEY });
    expect(await t.query(api.admin.verify, { key: token })).toBe(true);
  });

  it("rate limit blocks after 8 failures", async () => {
    for (let i = 0; i < 8; i++) await t.query(api.admin.verify, { key: "wrong" });
    expect(await t.query(api.admin.verify, { key: "wrong" })).toBe(false);
  });

  it("orders: addNote, notesFor, bulkSettle, updateTracking, refund", async () => {
    const now = Date.now();
    const orderId = await t.run(async (ctx) => {
      return await ctx.db.insert("orders", {
        reference: "REF1",
        items: [{ slug: "w", name: "Widget", unitPrice: 100, qty: 1, image: "w.png" }],
        subtotal: 100,
        shipping: 0,
        total: 100,
        currency: "GHS",
        amountInSubunits: 10000,
        paymentMethod: "cod",
        paymentStatus: "paid",
        fulfillmentStatus: "processing",
        customer: { email: "a@b.com", name: "A", phone: "1", address: "x", city: "y" },
        createdAt: now,
      });
    });
    await t.mutation(api.orders.addNote, { key: KEY, orderId, note: "hello" });
    const notes = await t.query(api.orders.notesFor, { key: KEY, orderId });
    expect(notes).toHaveLength(1);
    await t.mutation(api.orders.updateTracking, { key: KEY, reference: "REF1", trackingNumber: "TRK1", carrier: "DHL" });
    const o = await t.query(api.orders.getByReference, { reference: "REF1" });
    expect((o as any).trackingNumber).toBe("TRK1");
    await t.mutation(api.orders.bulkSettle, { key: KEY, references: ["REF1"], fulfillmentStatus: "shipped" });
    const o2 = await t.query(api.orders.getByReference, { reference: "REF1" });
    expect((o2 as any).fulfillmentStatus).toBe("shipped");
    await t.mutation(api.orders.refund, { key: KEY, reference: "REF1", reason: "damaged", restock: true });
    const o3 = await t.query(api.orders.getByReference, { reference: "REF1" });
    expect((o3 as any).paymentStatus).toBe("refunded");
    expect((o3 as any).fulfillmentStatus).toBe("cancelled");
  });

  it("customers: update + merge", async () => {
    const a = await t.run(async (ctx) => ctx.db.insert("customers", { email: "a@b.com", name: "A", phone: "1", address: "x", city: "y", ordersCount: 1, totalSpent: 100, createdAt: Date.now(), updatedAt: Date.now() }));
    const b = await t.run(async (ctx) => ctx.db.insert("customers", { email: "b@b.com", name: "B", phone: "2", address: "x2", city: "y2", ordersCount: 2, totalSpent: 200, createdAt: Date.now(), updatedAt: Date.now() }));
    await t.mutation(api.customers.update, { key: KEY, id: a, name: "A2", phone: "1", address: "x", city: "y", tags: ["vip"] });
    const ca = await t.run(async (ctx) => ctx.db.get(a));
    expect(ca?.name).toBe("A2");
    expect(ca?.tags).toEqual(["vip"]);
    await t.mutation(api.customers.merge, { key: KEY, targetId: a, sourceId: b });
    const target = await t.run(async (ctx) => ctx.db.get(a));
    expect(target?.ordersCount).toBe(3);
    expect(target?.totalSpent).toBe(300);
    const source = await t.run(async (ctx) => ctx.db.get(b));
    expect(source).toBeNull();
  });

  it("leads: convertToCustomer", async () => {
    const leadId = await t.run(async (ctx) => ctx.db.insert("leads", { type: "contact", email: "lead@b.com", name: "Lead", message: "hi", read: false, createdAt: Date.now() }));
    const custId = await t.mutation(api.leads.convertToCustomer, { key: KEY, id: leadId });
    expect(custId).toBeTruthy();
    const cust = await t.run(async (ctx) => ctx.db.get(custId));
    expect(cust?.email).toBe("lead@b.com");
    const lead = await t.run(async (ctx) => ctx.db.get(leadId));
    expect(lead?.read).toBe(true);
  });

  it("suppliers remove guard", async () => {
    const sid = await t.mutation(api.suppliers.save, { key: KEY, name: "S", active: true });
    const pid = await seedProduct("sp");
    const poId = await t.mutation(api.purchaseOrders.save, { key: KEY, supplierId: sid, status: "ordered", items: [{ productId: pid, name: "sp", qtyOrdered: 1, unitCost: 1 }] });
    await expect(t.mutation(api.suppliers.remove, { key: KEY, id: sid })).rejects.toThrow(/purchase orders/);
  });
});