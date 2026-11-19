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
