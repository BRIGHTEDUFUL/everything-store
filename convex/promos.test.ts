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

describe("promos.validate", () => {
  let t: ReturnType<typeof setup>;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("rejects an invalid promo code", async () => {
    const res = await t.query(api.promos.validate, { code: "BOGUSCODE", subtotal: 200 });
    expect(res.valid).toBe(false);
  });

  it("validates percentage code WELCOME10 for orders meeting min subtotal", async () => {
    const res = await t.query(api.promos.validate, { code: "WELCOME10", subtotal: 200 });
    expect(res.valid).toBe(true);
    expect(res.discount).toBe(20);
    expect(res.freeShipping).toBe(false);
  });

  it("rejects WELCOME10 when subtotal does not meet minimum order requirement", async () => {
    const res = await t.query(api.promos.validate, { code: "WELCOME10", subtotal: 50 });
    expect(res.valid).toBe(false);
    expect(res.message).toContain("Minimum order");
  });

  it("validates fixed cedi discount SAVE50", async () => {
    const res = await t.query(api.promos.validate, { code: "save50", subtotal: 300 });
    expect(res.valid).toBe(true);
    expect(res.discount).toBe(50);
  });

  it("validates free shipping promo FREESHIP", async () => {
    const res = await t.query(api.promos.validate, { code: "FREESHIP", subtotal: 150 });
    expect(res.valid).toBe(true);
    expect(res.freeShipping).toBe(true);
    expect(res.discount).toBe(0);
  });

  it("allows admin to create a custom promo code in the database", async () => {
    const id = await t.mutation(api.promos.save, {
      key: KEY,
      code: "VIP50",
      type: "percentage",
      value: 50,
      minOrderAmount: 500,
      active: true,
      description: "VIP Half Off",
    });
    expect(id).toBeDefined();

    const check = await t.query(api.promos.validate, { code: "VIP50", subtotal: 600 });
    expect(check.valid).toBe(true);
    expect(check.discount).toBe(300);
  });
});
