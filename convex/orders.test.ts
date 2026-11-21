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

describe("orders.create with variants and tax", () => {
  let t: ReturnType<typeof setup>;

  beforeEach(async () => {
    t = setup();
    await seed(t);
    await t.run(async (ctx) => {
      await ctx.db.insert("products", {
        slug: "shirt",
        name: "Shirt",
        category: "Apparel",
        price: 100,
        image: "shirt.png",
        blurb: "A shirt",
        stock: 10,
        active: true,
        variants: [
          { label: "Small", sku: "SH-S", priceDelta: 0, stock: 2 },
          { label: "Large", sku: "SH-L", priceDelta: 40, stock: 5, attributes: { size: "L" } },
        ],
      });
      const settings = await ctx.db.query("settings").first();
      if (settings) await ctx.db.patch(settings._id, { taxRate: 0.1 });
    });
  });

  async function productFor(slug: string) {
    return await t.run((ctx) =>
      ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", slug)).unique(),
    );
  }

  it("uses base price + priceDelta and snapshots the chosen variant", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "shirt", qty: 1, variantId: "Large" }],
      paymentMethod: "cod",
      customer,
    });

    // 140 subtotal + 50 shipping + 10% tax on the subtotal (14) = 204.
    expect(result.subtotal).toBe(140);
    expect(result.shipping).toBe(50);
    expect(result.total).toBe(204);
    expect(result.amountInSubunits).toBe(20400);

    const order = await orderFor(t, result.reference);
    expect(order?.items[0]).toMatchObject({
      slug: "shirt",
      name: "Shirt",
      unitPrice: 140,
      qty: 1,
      variantId: "Large",
      variantLabel: "Large",
    });
    expect(order?.tax).toBe(14);
  });

  it("decrements only the selected variant's stock and records a movement", async () => {
    await t.mutation(api.orders.create, {
      items: [{ slug: "shirt", qty: 2, variantId: "Large" }],
      paymentMethod: "cod",
      customer,
    });

    const shirt = await productFor("shirt");
    expect(shirt?.stock).toBe(8);
    expect(shirt?.variants?.find((v) => v.label === "Large")?.stock).toBe(3);
    expect(shirt?.variants?.find((v) => v.label === "Small")?.stock).toBe(2);

    const movements = await t.run((ctx) => ctx.db.query("movements").collect());
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({ change: -2, after: 8, reason: "Order placed" });
  });

  it("rejects overselling a variant without changing any stock", async () => {
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "shirt", qty: 3, variantId: "Small" }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Only 2 left/);

    const shirt = await productFor("shirt");
    expect(shirt?.stock).toBe(10);
    expect(shirt?.variants?.find((v) => v.label === "Small")?.stock).toBe(2);
    expect(await t.run((ctx) => ctx.db.query("movements").collect())).toHaveLength(0);
  });

  it("rejects an unknown variant option", async () => {
    await expect(
      t.mutation(api.orders.create, {
        items: [{ slug: "shirt", qty: 1, variantId: "Medium" }],
        paymentMethod: "cod",
        customer,
      }),
    ).rejects.toThrow(/Option unavailable/);
  });

  it("includes tax from settings in the total and the subunit amount", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });

    expect(result.subtotal).toBe(200);
    expect(result.shipping).toBe(50);
    expect(result.total).toBe(270);
    expect(result.amountInSubunits).toBe(27000);
    expect((await orderFor(t, result.reference))?.tax).toBe(20);
  });

  it("rounds a fractional tax rate to the nearest pesewa", async () => {
    await t.run(async (ctx) => {
      const settings = await ctx.db.query("settings").first();
      if (settings) await ctx.db.patch(settings._id, { taxRate: 0.075 });
    });

    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 1 }],
      paymentMethod: "cod",
      customer,
    });

    expect((await orderFor(t, result.reference))?.tax).toBe(7.5);
    expect(result.total).toBe(157.5);
    expect(result.amountInSubunits).toBe(15750);
  });

  it("upserts a customer record and links it to the order", async () => {
    const result = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 2 }],
      paymentMethod: "cod",
      customer,
    });

    const order = await orderFor(t, result.reference);
    expect(order?.customerId).toBeDefined();

    const linked = order ? await t.run((ctx) => ctx.db.get(order.customerId!)) : null;
    expect(linked).toMatchObject({
      email: customer.email,
      name: customer.name,
      phone: customer.phone,
      ordersCount: 1,
      totalSpent: result.total,
    });
  });

  it("looks up an order by reference and optional email", async () => {
    const created = await t.mutation(api.orders.create, {
      items: [{ slug: "widget", qty: 1 }],
      paymentMethod: "cod",
      customer,
    });

    const foundByRef = await t.query(api.orders.lookup, { reference: created.reference });
    expect(foundByRef?.reference).toBe(created.reference);

    const foundWithEmail = await t.query(api.orders.lookup, {
      reference: created.reference.toLowerCase(),
      email: customer.email,
    });
    expect(foundWithEmail?.reference).toBe(created.reference);

    const wrongEmail = await t.query(api.orders.lookup, {
      reference: created.reference,
      email: "other@example.com",
    });
    expect(wrongEmail).toBeNull();
  });
});
