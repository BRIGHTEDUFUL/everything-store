// @vitest-environment node
import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const KEY = "test-admin-key";

function setup() {
  return convexTest(schema, modules);
}

type App = ReturnType<typeof setup>;
type Seeded = {
  tech: Id<"categories">;
  home: Id<"categories">;
  shoe: Id<"products">;
  old: Id<"products">;
  lamp: Id<"products">;
};

async function seed(t: App): Promise<Seeded> {
  return await t.run(async (ctx) => {
    const tech = await ctx.db.insert("categories", {
      name: "Tech",
      slug: "tech",
      order: 1,
      active: true,
    });
    const home = await ctx.db.insert("categories", {
      name: "Home",
      slug: "home",
      order: 2,
      active: true,
    });
    const shoe = await ctx.db.insert("products", {
      slug: "shoe",
      name: "Shoe",
      category: "Tech",
      categoryId: tech,
      price: 100,
      image: "shoe.png",
      images: ["shoe.png", "shoe-2.png"],
      blurb: "A shoe",
      stock: 10,
      active: true,
      featured: true,
      isNew: true,
      compareAtPrice: 150,
      tags: ["footwear", "sale"],
      variants: [
        { label: "S", sku: "SH-S", priceDelta: 0, stock: 4, attributes: { size: "S", colour: "red" } },
        { label: "M", sku: "SH-M", priceDelta: 20, stock: 6, attributes: { size: "M" } },
      ],
    });
    const old = await ctx.db.insert("products", {
      slug: "old",
      name: "Old Shoe",
      category: "Tech",
      categoryId: tech,
      price: 50,
      image: "old.png",
      blurb: "Discontinued",
      stock: 2,
      active: false,
    });
    const lamp = await ctx.db.insert("products", {
      slug: "lamp",
      name: "Lamp",
      category: "Home",
      categoryId: home,
      price: 80,
      image: "lamp.png",
      blurb: "A lamp",
      stock: 3,
      active: true,
    });
    return { tech, home, shoe, old, lamp };
  });
}

async function productById(t: App, id: Id<"products">) {
  return await t.run((ctx) => ctx.db.get(id));
}

describe("products.byCategory", () => {
  let t: App;
  let seedData: Seeded;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    seedData = await seed(t);
  });

  it("returns only active products in the category, including the new optional fields", async () => {
    const tech = await t.query(api.products.byCategory, { categoryId: seedData.tech });
    expect(tech).toHaveLength(1);
    expect(tech[0]).toMatchObject({
      slug: "shoe",
      categoryId: seedData.tech,
      price: 100,
      images: ["shoe.png", "shoe-2.png"],
      featured: true,
      isNew: true,
      compareAtPrice: 150,
      tags: ["footwear", "sale"],
    });
    expect(tech[0]?.variants).toHaveLength(2);
    expect(tech[0]?.variants?.[1]).toMatchObject({
      label: "M",
      sku: "SH-M",
      priceDelta: 20,
      stock: 6,
    });

    expect(await t.query(api.products.byCategory, { categoryId: seedData.home })).toHaveLength(1);
  });
});

describe("products.save", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    await seed(t);
  });

  it("persists variant and merchandising fields supplied through save", async () => {
    const id = await t.mutation(api.products.save, {
      key: KEY,
      name: "Variant Pack",
      slug: "variant-pack",
      category: "Tech",
      price: 200,
      image: "vp.png",
      blurb: "Packed with options",
      stock: 5,
      active: true,
      images: ["vp.png", "vp-2.png"],
      featured: true,
      isNew: true,
      compareAtPrice: 299,
      tags: ["new", "featured"],
      variants: [{ label: "Large", sku: "VP-L", priceDelta: 50, stock: 3, attributes: { size: "L", colour: "blue" } }],
    });

    const stored = await productById(t, id);
    expect(stored).toMatchObject({
      slug: "variant-pack",
      price: 200,
      featured: true,
      isNew: true,
      compareAtPrice: 299,
      tags: ["new", "featured"],
    });
    expect(stored?.variants?.[0]).toMatchObject({ label: "Large", priceDelta: 50, stock: 3 });

    const publicList = await t.query(api.products.list, {});
    const projected = publicList.find((p) => p.slug === "variant-pack");
    expect(projected).toMatchObject({ featured: true, isNew: true, compareAtPrice: 299 });
    expect(projected?.variants?.[0]?.label).toBe("Large");
  });

  it("rejects a duplicate slug and requires the owner key", async () => {
    await expect(
      t.mutation(api.products.save, {
        key: KEY,
        name: "Another Shoe",
        slug: "shoe",
        category: "Tech",
        price: 1,
        image: "x.png",
        blurb: "",
        stock: 1,
        active: true,
      }),
    ).rejects.toThrow(/web name/);
    await expect(
      t.mutation(api.products.save, {
        key: "wrong",
        name: "Nope",
        slug: "nope",
        category: "Tech",
        price: 1,
        image: "x.png",
        blurb: "",
        stock: 1,
        active: true,
      }),
    ).rejects.toThrow(/Wrong owner key/);
  });
});

describe("products.bulk", () => {
  let t: App;
  let seedData: Seeded;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    seedData = await seed(t);
  });

  it("activates and deactivates the selected products", async () => {
    expect(
      await t.mutation(api.products.bulk, { key: KEY, ids: [seedData.old, seedData.lamp], action: "activate" }),
    ).toBe(2);
    expect((await productById(t, seedData.old))?.active).toBe(true);
    expect((await productById(t, seedData.lamp))?.active).toBe(true);

    expect(
      await t.mutation(api.products.bulk, { key: KEY, ids: [seedData.shoe, seedData.old], action: "deactivate" }),
    ).toBe(2);
    expect((await productById(t, seedData.shoe))?.active).toBe(false);
    expect((await productById(t, seedData.old))?.active).toBe(false);
  });

  it("deletes the selected products", async () => {
    expect(await t.mutation(api.products.bulk, { key: KEY, ids: [seedData.lamp], action: "delete" })).toBe(1);
    expect(await productById(t, seedData.lamp)).toBeNull();
    expect(await productById(t, seedData.shoe)).not.toBeNull();
  });

  it("requires the owner key", async () => {
    await expect(
      t.mutation(api.products.bulk, { key: "wrong", ids: [seedData.shoe], action: "deactivate" }),
    ).rejects.toThrow(/Wrong owner key/);
  });
});

describe("products.duplicate", () => {
  let t: App;
  let seedData: Seeded;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
    seedData = await seed(t);
  });

  it("clones merchandising fields but makes an inactive, zero-stock copy", async () => {
    const copyId = await t.mutation(api.products.duplicate, { key: KEY, id: seedData.shoe });
    const original = await productById(t, seedData.shoe);
    const copy = await productById(t, copyId);

    expect(copyId).not.toBe(seedData.shoe);
    expect(copy).toMatchObject({
      name: "Shoe (copy)",
      active: false,
      stock: 0,
      price: 100,
      images: ["shoe.png", "shoe-2.png"],
      featured: true,
      tags: ["footwear", "sale"],
    });
    expect(copy?.slug).toMatch(/^shoe-copy-/);
    expect(copy?.variants).toHaveLength(2);
    // The source product is untouched.
    expect(original).toMatchObject({ name: "Shoe", active: true, stock: 10 });
  });

  it("fails for a missing product and requires the owner key", async () => {
    await t.run((ctx) => ctx.db.delete(seedData.lamp));
    await expect(t.mutation(api.products.duplicate, { key: KEY, id: seedData.lamp })).rejects.toThrow(
      /Product not found/,
    );
    await expect(t.mutation(api.products.duplicate, { key: "wrong", id: seedData.shoe })).rejects.toThrow(
      /Wrong owner key/,
    );
  });
});
