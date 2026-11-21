import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { products as starter } from "./products";
import { CONVEX_URL } from "./products-store";

export type Category = {
  _id: string;
  name: string;
  slug: string;
  description?: string | undefined;
  image?: string | undefined;
  icon?: string | undefined;
  order: number;
  active: boolean;
  parentId?: string | undefined;
  productCount: number;
  tone?: string | undefined;
};

const listRef = makeFunctionReference<"query", Record<string, never>, Category[]>("categories:list");

const tones = ["bg-tone-sage", "bg-tone-sand", "bg-tone-sky", "bg-tone-blush"];

export const categorySlugToProductKeywords: Record<string, string[]> = {
  yoga: ["yoga", "mat", "cork"],
  toys: ["toy", "stacker", "play", "rainbow"],
  camping: ["camping", "bottle", "trail", "outdoor"],
  cookware: ["cookware", "coffee", "pour", "cup", "kitchen"],
  skincare: ["skincare", "serum", "skin", "brightening"],
  shoes: ["shoes", "sneaker", "runner", "footwear"],
  bags: ["bag", "tote", "backpack"],
  lighting: ["lighting", "lamp", "light"],
  decor: ["decor", "vase", "terracotta", "clay"],
  accessories: ["accessories", "watch", "timepiece"],
  audio: ["audio", "headphones", "sound", "wireless"],
  pets: ["pet", "bed", "dog", "cat"],
  stationery: ["stationery", "notebook", "pen", "paper"],
  sports: ["sports", "racket", "tennis"],
  garden: ["garden", "plant", "monstera"],
  books: ["book", "library"],
  fragrance: ["fragrance", "oil", "scent", "amber"],
  gifts: ["gift", "edit", "box"],
  tech: ["tech", "headphones", "audio", "wireless", "gadget"],
  home: ["home", "vase", "decor", "clay"],
  fashion: ["fashion", "sneaker", "runner", "watch", "shoes", "accessories"],
  beauty: ["beauty", "serum", "skincare"],
  outdoor: ["outdoor", "bottle", "camping", "trail"],
  kitchen: ["kitchen", "coffee", "cookware", "pour"],
  kids: ["kids", "stacker", "toy"],
  wellness: ["wellness", "yoga", "mat"],
};

export function isProductInCategory(
  p: {
    name: string;
    category: string;
    categoryId?: string | undefined;
    blurb?: string | undefined;
    tags?: string[] | undefined;
  },
  catSlug: string,
  categoryObj?: Category | null,
  allCategories: Category[] = []
): boolean {
  if (catSlug === "All" || !catSlug) return true;
  const slug = catSlug.toLowerCase().trim();

  // 1. Direct category ID match
  if (categoryObj && p.categoryId && p.categoryId === categoryObj._id) return true;

  // 2. Direct slug or name match
  const pCatName = (p.category ?? "").toLowerCase().trim();
  const pCatSlug = pCatName.replace(/[^a-z0-9]+/g, "-");
  if (pCatName === slug || pCatSlug === slug) return true;

  // 3. Match against category object name / slug if available
  if (categoryObj) {
    const cName = categoryObj.name.toLowerCase().trim();
    const cSlug = categoryObj.slug.toLowerCase().trim();
    if (pCatName === cName || pCatSlug === cSlug) return true;
  }

  // 4. Keyword / tag matching
  const keywords = categorySlugToProductKeywords[slug] ?? [slug];
  const pText = `${p.name} ${p.category} ${p.blurb ?? ""} ${(p.tags ?? []).join(" ")}`.toLowerCase();
  if (keywords.some((kw) => pText.includes(kw))) return true;

  // 5. If category has subcategories, match any subcategory
  if (categoryObj) {
    const subs = allCategories.filter((s) => s.parentId === categoryObj._id);
    for (const sub of subs) {
      if (isProductInCategory(p, sub.slug, sub, allCategories)) return true;
    }
  }

  // 6. If this category has a parent, check if product belongs to parent and matches subcategory keywords
  if (categoryObj?.parentId) {
    const parent = allCategories.find((c) => c._id === categoryObj.parentId);
    if (parent) {
      const parentSlug = parent.slug.toLowerCase();
      if (pCatSlug === parentSlug || pCatName === parent.name.toLowerCase()) {
        const subKeywords = categorySlugToProductKeywords[slug] ?? [slug];
        if (subKeywords.some((kw) => pText.includes(kw))) return true;
      }
    }
  }

  return false;
}

const fallback: Category[] = Array.from(new Set(starter.map((p) => p.category))).map((name, i) => ({
  _id: `local-${name}`,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  order: i,
  active: true,
  productCount: starter.filter((p) => p.category === name).length,
  image: starter.find((p) => p.category === name)?.image,
  tone: tones[i % tones.length],
}));

const Ctx = createContext<Category[]>(fallback);
export function CategoriesProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>(fallback);
  useEffect(() => {
    new ConvexHttpClient(CONVEX_URL)
      .query(listRef, {})
      .then((rows) => {
        if (rows.length) {
          setCategories(
            rows.map((c, i) => ({
              ...c,
              image: c.image || starter.find((p) => p.category.toLowerCase() === c.name.toLowerCase())?.image,
              tone: tones[i % tones.length],
            }))
          );
        }
      })
      .catch((e) => console.warn("Convex categories unavailable, using local categories", e));
  }, []);
  return <Ctx.Provider value={categories}>{children}</Ctx.Provider>;
}
export const useCategories = () => useContext(Ctx);
