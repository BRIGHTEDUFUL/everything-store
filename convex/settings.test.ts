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

describe("settings.update", () => {
  let t: ReturnType<typeof setup>;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("persists the new logo, announcement, taxRate and maintenanceMode fields", async () => {
    await t.mutation(api.settings.update, {
      key: KEY,
      storeName: "Everything Store",
      banner: "Welcome",
      freeShipping: 500,
      shippingFee: 50,
      lowStockDefault: 5,
      open: true,
      logo: "/logo.png",
      announcement: "Free shipping this week",
      taxRate: 0.075,
      maintenanceMode: true,
    });

    expect(await t.query(api.settings.get, {})).toMatchObject({
      storeName: "Everything Store",
      logo: "/logo.png",
      announcement: "Free shipping this week",
      taxRate: 0.075,
      maintenanceMode: true,
    });
  });

  it("persists and clears social media links", async () => {
    await t.mutation(api.settings.update, {
      key: KEY,
      storeName: "Everything Store",
      banner: "Welcome",
      freeShipping: 500,
      lowStockDefault: 5,
      open: true,
      instagram: "https://instagram.com/akomamarket",
      tiktok: "https://tiktok.com/@akomamarket",
      facebook: "",
    });

    expect(await t.query(api.settings.get, {})).toMatchObject({
      instagram: "https://instagram.com/akomamarket",
      tiktok: "https://tiktok.com/@akomamarket",
      facebook: "",
    });
  });

  it("requires the owner key", async () => {
    await expect(
      t.mutation(api.settings.update, {
        key: "wrong",
        storeName: "Store",
        banner: "",
        freeShipping: 500,
        lowStockDefault: 5,
        open: true,
      }),
    ).rejects.toThrow(/Wrong owner key/);
  });
});
