// @vitest-environment node
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it } from "vitest";

import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const customer = {
  email: "buyer@example.com",
  name: "Buyer",
  phone: "0244000000",
  address: "1 Market Street",
  city: "Accra",
};

function setup() {
  const t = convexTest(schema, modules);
  return t;
}

async function seed(t: ReturnType<typeof setup>) {
  await t.run(async (ctx) => {
    await ctx.db.insert("settings", {
      storeName: "Everything Store",
      banner: "Welcome",
      freeShipping: 500,
      shippingFee: 50,
      lowStockDefault: 5,
      open: true,
    });
    await ctx.db.insert("products", {
      slug: "widget",
      name: "Widget",
      category: "Tech",
      price: 100,
      image: "widget.png",
      blurb: "A widget",
      stock: 10,
      active: true,
    });
    await ctx.db.insert("products", {
      slug: "premium",
      name: "Premium Widget",
      category: "Tech",
      price: 250,
      image: "premium.png",
      blurb: "A premium widget",
      stock: 10,
      active: true,
    });
  });
}

async function orderFor(t: ReturnType<typeof setup>, reference: string) {
  return await t.run(async (ctx) =>
    await ctx.db
      .query("orders")
      .withIndex("by_reference", (q) => q.eq("reference", reference))
      .unique()
  );
}

async function stockFor(t: ReturnType<typeof setup>, slug: string) {
  return await t.run(async (ctx) =>
    (await ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", slug)).unique())?.stock
  );
}

describe("orders.create", () => {
  let t: ReturnType<typeof setup>;

  beforeEach(async () => {
    t = setup();
    await seed(t);
  });

  it("charges GH₵50 shipping when the subtotal is below the GH₵500 threshold", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });

    expect(result.subtotal).toBe(200);
    expect(result.shipping).toBe(50);
    expect(result.total).toBe(250);
    expect(result.amountInSubunits).toBe(25000);
  });

  it("gives free shipping at and above the GH₵500 threshold", async () => {
    const atThreshold = await t.mutation(api.orders.create, {
      items: [{ slug: "premium", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });
    expect(atThreshold.subtotal).toBe(500);
    expect(atThreshold.shipping).toBe(0);
    expect(atThreshold.total).toBe(500);

    const above = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 6 }],
      paymentMethod: "cod",
      customer,
    });
    expect(above.shipping).toBe(0);
    expect(above.total).toBe(600);
  });

  it("honours custom shipping settings", async () => {
    await t.run(async (ctx) => {
      const settings = await ctx.db.query("settings").first();
      if (settings) await ctx.db.patch(settings._id, { freeShipping: 1000, shippingFee: 75 });
    });

    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "bank",
      customer,
    });
    expect(result.shipping).toBe(75);
    expect(result.total).toBe(275);
    expect(result.amountInSubunits).toBe(27500);
  });

  it("snapshots the server-side price at order time", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });

    // Changing the catalogue price afterwards must not alter the placed order.
    await t.run(async (ctx) => {
      const product = await ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", "widget")).unique();
      if (product) await ctx.db.patch(product._id, { price: 999 });
    });

    const order = await orderFor(t, result.reference);
    expect(order?.items[0]?.unitPrice).toBe(100);
    expect(order?.subtotal).toBe(200);
    expect(order?.total).toBe(250);
  });

  it("decrements stock and records a stock movement", async () => {
    await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 3 }],
      paymentMethod: "cod",
      customer,
    });

    expect(await stockFor(t, "widget")).toBe(7);
    const movements = await t.run((ctx) => ctx.db.query("movements").collect());
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ change: -3, after: 7, reason: "Order placed" });
  });

  it("rejects an order that would oversell the product", async () => {
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "widget", qty: 11 }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Only 10 left/);
    expect(await stockFor(t, "widget")).toBe(10);
  });

  it("rejects invalid quantities, unavailable products and empty bags", async () => {
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "widget", qty: 0 }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Invalid quantity/);
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "widget", qty: -1 }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Invalid quantity/);
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "does-not-exist", qty: 1 }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Product unavailable/);
    await expect(
      t.mutation(api.orders.create, { items: [], paymentMethod: "cod", customer }),
    ).rejects.toThrow(/bag is empty/);
  });

  it("refuses to create orders while the shop is closed", async () => {
    await t.run(async (ctx) => {
      const settings = await ctx.db.query("settings").first();
      if (settings) await ctx.db.patch(settings._id, { open: false });
    });
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "widget", qty: 1 }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/shop is closed/);
  });

  it("stores a reference and can look the order up by it", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 1 }],
      paymentMethod: "mtn-momo",
      customer,
    });
    expect(result.reference).toMatch(/^EDY-/);
    const order = await t.query(api.orders.getByReference, { reference: result.reference });
    expect(order).toMatchObject({
      paymentMethod: "mtn-momo",
      paymentStatus: "pending",
      fulfillmentStatus: "processing",
      currency: "GHS",
      customer,
    });
    expect(await t.query(api.orders.getByReference, { reference: "missing" })).toBeNull();
  });
});

describe("orders.markPaid", () => {
  let t: ReturnType<typeof setup>;

  beforeEach(async () => {
    t = setup();
    await seed(t);
  });

  it("marks a pending order paid once and is idempotent thereafter", async () => {
    const created = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });

    expect(await t.mutation(internal.orders.markPaid, { reference: created.reference })).toBe(true);
    const paid = await orderFor(t, created.reference);
    expect(paid?.paymentStatus).toBe("paid");
    expect(paid?.paidAt).toBeTypeOf("number");

    expect(await t.mutation(internal.orders.markPaid, { reference: created.reference })).toBe(false);
    const again = await orderFor(t, created.reference);
    expect(again?.paymentStatus).toBe("paid");
    expect(again?.paidAt).toBe(paid?.paidAt);
  });

  it("accepts a matching amount and rejects a mismatched one", async () => {
    const created = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 1 }],
      paymentMethod: "bank",
      customer,
    });
    // 100 + 50 shipping = 150 GHS => 15000 pesewas.
    expect(await t.mutation(internal.orders.markPaid, { reference: created.reference, amount: 99999 })).toBe(false);
    expect((await orderFor(t, created.reference))?.paymentStatus).toBe("pending");

    expect(
      await t.mutation(internal.orders.markPaid, {
        reference: created.reference,
        amount: created.amountInSubunits,
      }),
    ).toBe(true);
    expect((await orderFor(t, created.reference))?.paymentStatus).toBe("paid");
  });

  it("returns false for an unknown reference", async () => {
    expect(await t.mutation(internal.orders.markPaid, { reference: "nope" })).toBe(false);
  });
});
