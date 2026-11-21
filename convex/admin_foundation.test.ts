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

describe("admin foundation", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("issues and accepts a session token", async () => {
    const token = await t.mutation(api.admin.login, { key: KEY });
    expect(typeof token).toBe("string");
    expect(await t.query(api.admin.verify, { key: token })).toBe(true);
    await expect(t.query(api.admin.verify, { key: "wrong" })).resolves.toBe(false);
  });

  it("authenticates via admin credentials and ensureAdminAccount", async () => {
    // 1. Direct env admin credentials
    const token1 = await t.mutation(api.admin.loginWithCredentials, {
      email: "admin@everydaystore.com",
      password: "EverydayAdmin2026!",
    });
    expect(typeof token1).toBe("string");
    expect(await t.query(api.admin.verify, { key: token1 })).toBe(true);

    // 2. Provision admin account in DB
    const res = await t.mutation(api.admin.ensureAdminAccount, {});
    expect(res.status).toBe("created");

    // 3. Customer login with created admin account
    const token2 = await t.mutation(api.admin.loginWithCredentials, {
      email: "admin@everydaystore.com",
      password: "EverydayAdmin2026!",
    });
    expect(typeof token2).toBe("string");
    expect(await t.query(api.admin.verify, { key: token2 })).toBe(true);

    // 4. Invalid credentials rejected
    await expect(
      t.mutation(api.admin.loginWithCredentials, {
        email: "admin@everydaystore.com",
        password: "wrong-password",
      })
    ).rejects.toThrow();
  });

  it("suppliers CRUD", async () => {
    const id = await t.mutation(api.suppliers.save, {
      key: KEY,
      name: "Acme",
      active: true,
    });
    expect(await t.query(api.suppliers.adminList, { key: KEY })).toHaveLength(1);
    await t.mutation(api.suppliers.save, { key: KEY, id, name: "Acme 2", active: true });
    const list = await t.query(api.suppliers.adminList, { key: KEY });
    expect(list[0].name).toBe("Acme 2");
    await t.mutation(api.suppliers.remove, { key: KEY, id });
    expect(await t.query(api.suppliers.adminList, { key: KEY })).toHaveLength(0);
  });

  it("records stock movements and computes valuation", async () => {
    const productId = await t.run(async (ctx) => {
      return await ctx.db.insert("products", {
        slug: "widget",
        name: "Widget",
        category: "Tech",
        price: 100,
        image: "w.png",
        blurb: "",
        stock: 10,
        cost: 40,
        active: true,
      });
    });
    await t.mutation(api.inventory.stocktake, {
      key: KEY,
      productId,
      countedQty: 7,
    });
    const val = await t.query(api.inventory.valuation, { key: KEY });
    expect(val.totalValue).toBe(7 * 40);
    const low = await t.query(api.inventory.lowStock, { key: KEY });
    expect(low).toHaveLength(0);
  });

  it("aggregates analytics from paid orders", async () => {
    const now = Date.now();
    await t.run(async (ctx) => {
      await ctx.db.insert("orders", {
        reference: "R1",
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
    expect(s.revenue).toBe(200);
    expect(s.orders).toBe(1);
    expect(s.units).toBe(2);
    expect(s.aov).toBe(200);
    const bs = await t.query(api.analytics.bestSellers, {
      key: KEY,
      from: now - 1000,
      to: now + 1000,
    });
    expect(bs[0]).toMatchObject({ slug: "w", units: 2 });
    const mix = await t.query(api.analytics.paymentMix, {
      key: KEY,
      from: now - 1000,
      to: now + 1000,
    });
    expect(mix[0]).toMatchObject({ method: "cod", orders: 1 });
  });

  it("requires the owner key", async () => {
    await expect(t.query(api.suppliers.adminList, { key: "wrong" })).rejects.toThrow(
      /Wrong owner key/,
    );
    await expect(t.query(api.analytics.summary, { key: "wrong", from: 0, to: 1 })).rejects.toThrow(
      /Wrong owner key/,
    );
    await expect(t.query(api.inventory.valuation, { key: "wrong" })).rejects.toThrow(
      /Wrong owner key/,
    );
  });
});
