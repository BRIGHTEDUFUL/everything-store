import { describe, expect, it } from "vitest";

import { categories, filterProducts, money, products, toSubunits, type Product, type Sort } from "@/lib/products";

function product(overrides: Partial<Product> & Pick<Product, "id" | "name">): Product {
  return {
    category: "Tech",
    price: 0,
    image: "",
    tone: "",
    blurb: "",
    ...overrides,
  };
}

const list: Product[] = [
  product({ id: "zeta", name: "Zeta Headphones", category: "Tech", price: 200, blurb: "40-hour battery" }),
  product({ id: "alpha", name: "Alpha Mug", category: "Home", price: 50, blurb: "Ceramic cup" }),
  product({ id: "mid", name: "Mid Vase", category: "Home", price: 120, blurb: "Hand thrown clay" }),
];

function ids(sort: Sort = "featured", q = "", cat = "All", source = list) {
  return filterProducts(source, q, cat, sort).map((p) => p.id);
}

describe("money()", () => {
  it("formats whole cedis with two decimals and a GH₵ prefix", () => {
    expect(money(2499)).toBe("GH₵2,499.00");
    expect(money(680)).toBe("GH₵680.00");
  });

  it("formats zero and fractional amounts", () => {
    expect(money(0)).toBe("GH₵0.00");
    expect(money(1234567.5)).toBe("GH₵1,234,567.50");
  });

  it("keeps the sign for negative amounts", () => {
    expect(money(-50)).toBe("GH₵-50.00");
  });

  it("formats with custom currency options", () => {
    expect(money(1250.5, { symbol: "$", decimals: 2, locale: "en-US" })).toBe("$1,250.50");
    expect(money(1250, { symbol: "CFA ", decimals: 0, locale: "fr-SN" })).toBe("CFA 1\u202f250");
  });
});

describe("toSubunits()", () => {
  it("converts cedis to pesewas", () => {
    expect(toSubunits(2499)).toBe(249900);
    expect(toSubunits(10.5)).toBe(1050);
    expect(toSubunits(0)).toBe(0);
  });

  it("rounds to the nearest whole pesewa", () => {
    expect(toSubunits(12.345)).toBe(1235);
    expect(toSubunits(0.29)).toBe(29);
  });
});

describe("filterProducts()", () => {
  it("returns every product for the All category", () => {
    expect(ids()).toEqual(["zeta", "alpha", "mid"]);
  });

  it("filters by exact category", () => {
    expect(ids("featured", "", "Home")).toEqual(["alpha", "mid"]);
    expect(ids("featured", "", "Tech")).toEqual(["zeta"]);
    expect(ids("featured", "", "Kids")).toEqual([]);
  });

  it("searches names case-insensitively", () => {
    expect(ids("featured", "HEADPHONES")).toEqual(["zeta"]);
    expect(ids("featured", " mug ")).toEqual(["alpha"]);
  });

  it("searches categories and blurbs", () => {
    expect(ids("featured", "tech")).toEqual(["zeta"]);
    expect(ids("featured", "battery")).toEqual(["zeta"]);
    expect(ids("featured", "clay")).toEqual(["mid"]);
  });

  it("returns nothing when no field matches", () => {
    expect(ids("featured", "no-such-product")).toEqual([]);
  });

  it("sorts by low price ascending", () => {
    expect(ids("low")).toEqual(["alpha", "mid", "zeta"]);
  });

  it("sorts by high price descending", () => {
    expect(ids("high")).toEqual(["zeta", "mid", "alpha"]);
  });

  it("sorts by name alphabetically", () => {
    expect(ids("name")).toEqual(["alpha", "mid", "zeta"]);
  });

  it("leaves the original order untouched for featured", () => {
    expect(ids("featured")).toEqual(["zeta", "alpha", "mid"]);
  });

  it("combines search, category and sort", () => {
    expect(ids("high", "clay", "Home")).toEqual(["mid"]);
  });

  it("does not mutate the input array", () => {
    const before = list.map((p) => p.id);
    filterProducts(list, "", "All", "high");
    expect(list.map((p) => p.id)).toEqual(before);
  });
});

describe("product catalog", () => {
  it("exposes All plus every distinct category", () => {
    expect(categories[0]).toBe("All");
    expect(categories).toHaveLength(new Set(products.map((p) => p.category)).size + 1);
    expect(categories).toEqual(expect.arrayContaining(["Tech", "Home", "Fashion"]));
  });
});
