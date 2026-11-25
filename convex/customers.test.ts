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

  it("creates accounts, promotes/demotes roles, resets passwords, suspends, and deletes", async () => {
    // 1. Create a new staff account directly
    const staffId = await t.mutation(api.customers.createAccount, {
      key: KEY,
      email: "staff@akomamarket.com",
      name: "Ama Staff",
      role: "staff",
      password: "Password123!",
    });
    const staff = await t.run((ctx) => ctx.db.get(staffId));
    expect(staff?.role).toBe("staff");
    expect(staff?.tags).toContain("staff");
    expect(staff?.status).toBe("active");
    expect(staff?.passwordHash).toBeTruthy();

    // Staff can log into admin console
    const adminSession = await t.mutation(api.admin.loginWithCredentials, {
      email: "staff@akomamarket.com",
      password: "Password123!",
    });
    expect(adminSession).toContain(".");

    // 2. Promote buyer to admin with an initial password
    const buyer = await customerByEmail(t, base.email);
    if (!buyer) throw new Error("buyer missing");
    await t.mutation(api.customers.setRole, {
      key: KEY,
      id: buyer._id,
      role: "admin",
      initialPassword: "NewAdminPass99!",
    });
    const promoted = await t.run((ctx) => ctx.db.get(buyer._id));
    expect(promoted?.role).toBe("admin");
    expect(promoted?.tags).toContain("admin");

    // Promoted buyer can log into admin console
    const promotedToken = await t.mutation(api.admin.loginWithCredentials, {
      email: base.email,
      password: "NewAdminPass99!",
    });
    expect(promotedToken).toContain(".");

    // 3. Reset password invalidates customer sessions
    const custToken = await t.mutation(api.customerAuth.login, {
      email: base.email,
      password: "NewAdminPass99!",
    });
    expect(await t.query(api.customerAuth.me, { token: custToken })).not.toBeNull();

    await t.mutation(api.customers.resetPassword, {
      key: KEY,
      id: buyer._id,
      newPassword: "ResetPassword1!",
    });
    expect(await t.query(api.customerAuth.me, { token: custToken })).toBeNull();

    // 4. Suspend blocks both storefront login and admin login
    await t.mutation(api.customers.setStatus, {
      key: KEY,
      id: buyer._id,
      status: "suspended",
    });
    await expect(
      t.mutation(api.customerAuth.login, { email: base.email, password: "ResetPassword1!" }),
    ).rejects.toThrow(/suspended/);
    await expect(
      t.mutation(api.admin.loginWithCredentials, { email: base.email, password: "ResetPassword1!" }),
    ).rejects.toThrow(/suspended/);

    // Reactivate restores access and demote removes admin tag
    await t.mutation(api.customers.setStatus, { key: KEY, id: buyer._id, status: "active" });
    await t.mutation(api.customers.setRole, { key: KEY, id: buyer._id, role: "customer" });
    const demoted = await t.run((ctx) => ctx.db.get(buyer._id));
    expect(demoted?.role).toBe("customer");
    expect(demoted?.tags).not.toContain("admin");
    await expect(
      t.mutation(api.admin.loginWithCredentials, { email: base.email, password: "ResetPassword1!" }),
    ).rejects.toThrow(/Invalid admin/);

    // 5. Delete account removes customer
    await t.mutation(api.customers.deleteAccount, { key: KEY, id: staffId });
    expect(await t.run((ctx) => ctx.db.get(staffId))).toBeNull();
  });
});
