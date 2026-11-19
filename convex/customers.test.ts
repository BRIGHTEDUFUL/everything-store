// @vitest-environment node
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it } from "vitest";

import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const KEY = "test-admin-key";

function setup() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof setup>;

const base = {
  email: "buyer@example.com",
  name: "Buyer",
  phone: "0244000000",
  address: "1 Market Street",
  city: "Accra",
};

async function customerByEmail(t: App, email: string) {
  return await t.run((ctx) =>
    ctx.db.query("customers").withIndex("by_email", (q) => q.eq("email", email)).unique(),
  );
}

describe("customers.upsertFromOrder", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("creates a new customer on the first order", async () => {
    const id = await t.mutation(internal.customers.upsertFromOrder, { ...base, total: 250 });
    const stored = await t.run((ctx) => ctx.db.get(id));

    expect(stored).toMatchObject({
      ...base,
      ordersCount: 1,
      totalSpent: 250,
    });
    expect(stored?.createdAt).toBeTypeOf("number");
    expect(stored?.updatedAt).toBeTypeOf("number");
  });

  it("increments ordersCount and totalSpent on repeat orders and keeps an existing note", async () => {
    const first = await t.mutation(internal.customers.upsertFromOrder, { ...base, note: "VIP", total: 100 });
    await t.mutation(internal.customers.upsertFromOrder, {
      ...base,
      name: "Buyerupdated",
      total: 275,
    });

    const stored = await customerByEmail(t, base.email);
    expect(stored?._id).toBe(first);
    expect(stored).toMatchObject({
      name: "Buyerupdated",
      ordersCount: 2,
      totalSpent: 375,
      note: "VIP",
    });
  });
});

describe("customers.lookup", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    await t.mutation(internal.customers.upsertFromOrder, {
      ...base,
      name: "Ama Buyer",
      note: "call first",
      total: 320,
    });
  });

  it("returns only delivery details when the phone suffix matches", async () => {
    expect(await t.query(api.customers.lookup, { email: base.email, phoneLast4: "0000" })).toEqual({
      name: "Ama Buyer",
      address: base.address,
      city: base.city,
    });
  });

  it("trims the email and suffix, and returns null for a wrong suffix or unknown email", async () => {
    expect(
      await t.query(api.customers.lookup, { email: "  BUYER@example.com  ", phoneLast4: " 0000 " }),
    ).toEqual({ name: "Ama Buyer", address: base.address, city: base.city });

    expect(await t.query(api.customers.lookup, { email: base.email, phoneLast4: "9999" })).toBeNull();
    expect(await t.query(api.customers.lookup, { email: "nobody@example.com", phoneLast4: "0000" })).toBeNull();
  });
});

describe("customers admin operations", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    await t.mutation(internal.customers.upsertFromOrder, { ...base, total: 100 });
    await t.mutation(internal.customers.upsertFromOrder, {
      ...base,
      email: "zoe@example.com",
      name: "Zoe",
      total: 50,
    });
  });

  it("lists customers for admins and updates a note", async () => {
    const rows = await t.query(api.customers.adminList, { key: KEY });
    expect(rows).toHaveLength(2);
    expect(rows.map((c) => c.email)).toEqual(["buyer@example.com", "zoe@example.com"]);

    const buyer = rows.find((c) => c.email === base.email);
    if (!buyer) throw new Error("seeded customer is missing");
    const before = buyer.updatedAt;

    expect(await t.mutation(api.customers.setNote, { key: KEY, id: buyer._id as Id<"customers">, note: "Follow up" })).toBeNull();
    const updated = await t.run((ctx) => ctx.db.get(buyer._id));
    expect(updated?.note).toBe("Follow up");
    expect(updated?.updatedAt).toBeGreaterThanOrEqual(before);
  });

  it("rejects admin operations with the wrong key", async () => {
    await expect(t.query(api.customers.adminList, { key: "wrong" })).rejects.toThrow(/Wrong owner key/);
    const buyer = await customerByEmail(t, base.email);
    if (!buyer) throw new Error("seeded customer is missing");
    await expect(
      t.mutation(api.customers.setNote, { key: "wrong", id: buyer._id, note: "nope" }),
    ).rejects.toThrow(/Wrong owner key/);
  });
});
