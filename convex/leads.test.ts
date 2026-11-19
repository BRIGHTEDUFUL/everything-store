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

describe("leads", () => {
  let t: App;

  beforeEach(async () => {
    process.env.ADMIN_KEY = KEY;
    t = setup();
  });

  it("stores new leads as unread and lists them for admins", async () => {
    expect(await t.mutation(api.leads.subscribe, { email: "fan@example.com" })).toBeNull();
    expect(
      await t.mutation(api.leads.contact, {
        name: " Ada ",
        email: "ada@example.com",
        message: " Hello there ",
      }),
    ).toBeNull();

    const rows = await t.query(api.leads.adminList, { key: KEY });
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "newsletter", email: "fan@example.com", read: false }),
        expect.objectContaining({
          type: "contact",
          email: "ada@example.com",
          name: "Ada",
          message: "Hello there",
          read: false,
        }),
      ]),
    );
  });

  it("markRead updates a lead's read flag in both directions", async () => {
    await t.mutation(api.leads.subscribe, { email: "fan@example.com" });
    const lead = await t.run((ctx) => ctx.db.query("leads").first());
    if (!lead) throw new Error("seeded lead is missing");

    expect(await t.mutation(api.leads.markRead, { key: KEY, id: lead._id, read: true })).toBeNull();
    expect((await t.run((ctx) => ctx.db.get(lead._id)))?.read).toBe(true);

    expect(
      await t.mutation(api.leads.markRead, { key: KEY, id: lead._id as Id<"leads">, read: false }),
    ).toBeNull();
    expect((await t.run((ctx) => ctx.db.get(lead._id)))?.read).toBe(false);
  });

  it("requires the owner key for markRead and adminList", async () => {
    await t.mutation(api.leads.subscribe, { email: "fan@example.com" });
    const lead = await t.run((ctx) => ctx.db.query("leads").first());
    if (!lead) throw new Error("seeded lead is missing");

    await expect(t.query(api.leads.adminList, { key: "wrong" })).rejects.toThrow(/Wrong owner key/);
    await expect(
      t.mutation(api.leads.markRead, { key: "wrong", id: lead._id, read: true }),
    ).rejects.toThrow(/Wrong owner key/);
  });

  it("does not subscribe the same email twice", async () => {
    await t.mutation(api.leads.subscribe, { email: " Fan@Example.com " });
    await t.mutation(api.leads.subscribe, { email: "fan@example.com" });
    expect(await t.query(api.leads.adminList, { key: KEY })).toHaveLength(1);
  });
});
