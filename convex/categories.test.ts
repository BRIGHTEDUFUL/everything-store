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

async function linkProduct(t: App, slug: string, categoryId?: Id<"categories">) {
  await t.run(async (ctx) => {
    await ctx.db.insert("products", {
      slug,
      name: slug,
      category: "Tech",
      categoryId,
      price: 100,
      image: `${slug}.png`,
      blurb: "",
      stock: 4,
      active: true,
    });
  });
}

describe("categories", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("saves a category and exposes it through list, getBySlug and adminList with a product count", async () => {
    const id = await t.mutation(api.categories.save, {
      key: KEY,
      name: "Tech",
      slug: "tech",
      order: 1,
      active: true,
    });
    await linkProduct(t, "widget", id);

    const list = await t.query(api.categories.list, {});
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ _id: id, slug: "tech", productCount: 1 });

    expect(await t.query(api.categories.getBySlug, { slug: "tech" })).toMatchObject({
      _id: id,
      name: "Tech",
      productCount: 1,
    });
    expect(await t.query(api.categories.getBySlug, { slug: "missing" })).toBeNull();

    expect(await t.query(api.categories.adminList, { key: KEY })).toHaveLength(1);
  });

  it("hides inactive categories from the public list but keeps them for admins", async () => {
    await t.mutation(api.categories.save, {
      key: KEY,
      name: "Hidden",
      slug: "hidden",
      order: 2,
      active: false,
    });

    expect(await t.query(api.categories.list, {})).toHaveLength(0);
    const admin = await t.query(api.categories.adminList, { key: KEY });
    expect(admin).toHaveLength(1);
    expect(admin[0]).toMatchObject({ slug: "hidden", active: false });
  });

  it("rejects a duplicate slug on create but allows the same id to keep its slug on update", async () => {
    const first = await t.mutation(api.categories.save, {
      key: KEY,
      name: "Tech",
      slug: "tech",
      order: 1,
      active: true,
    });

    await expect(
      t.mutation(api.categories.save, {
        key: KEY,
        name: "Other Tech",
        slug: "tech",
        order: 2,
        active: true,
      }),
    ).rejects.toThrow(/already used/);

    await expect(
      t.mutation(api.categories.save, {
        key: KEY,
        id: first,
        name: "Tech Renamed",
        slug: "tech",
        order: 1,
        active: true,
      }),
    ).resolves.toBe(first);
    expect((await t.query(api.categories.getBySlug, { slug: "tech" }))?.name).toBe("Tech Renamed");
  });

  it("refuses to remove a category that still has subcategories", async () => {
    const parent = await t.mutation(api.categories.save, {
      key: KEY,
      name: "Parent",
      slug: "parent",
      order: 1,
      active: true,
    });
    await t.mutation(api.categories.save, {
      key: KEY,
      name: "Child",
      slug: "child",
      order: 2,
      active: true,
      parentId: parent,
    });

    await expect(t.mutation(api.categories.remove, { key: KEY, id: parent })).rejects.toThrow(
      /subcategories first/,
    );
    // The child can be removed first, then the parent.
    const child = await t.run((ctx) => ctx.db.query("categories").withIndex("by_slug", (q) => q.eq("slug", "child")).unique());
    if (child) await t.mutation(api.categories.remove, { key: KEY, id: child._id });
    await expect(t.mutation(api.categories.remove, { key: KEY, id: parent })).resolves.toBeNull();
  });

  it("removes a category and unlinks products that belonged to it", async () => {
    const id = await t.mutation(api.categories.save, {
      key: KEY,
      name: "Tech",
      slug: "tech",
      order: 1,
      active: true,
    });
    await linkProduct(t, "widget", id);

    expect(await t.mutation(api.categories.remove, { key: KEY, id })).toBeNull();
    expect(await t.query(api.categories.getBySlug, { slug: "tech" })).toBeNull();

    const product = await t.run((ctx) => ctx.db.query("products").withIndex("by_slug", (q) => q.eq("slug", "widget")).unique());
    expect(product?.categoryId).toBeUndefined();
    expect(product?.name).toBe("widget");
  });

  it("requires the owner key for admin queries and mutations", async () => {
    await expect(t.query(api.categories.adminList, { key: "wrong" })).rejects.toThrow(/Wrong owner key/);
    await expect(
      t.mutation(api.categories.save, {
        key: "wrong",
        name: "Tech",
        slug: "tech",
        order: 1,
        active: true,
      }),
    ).rejects.toThrow(/Wrong owner key/);
  });
});
