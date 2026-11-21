import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference } from "convex/server";
import { products as starter, type Product } from "./products";
import { resolveProductImage } from "./category-images";

export const CONVEX_URL = import.meta.env['VITE_CONVEX_URL'] || "https://diligent-rat-701.convex.cloud";
export const listProductsRef = makeFunctionReference<"query", Record<string, never>, Remote[]>("products:list");
const tones = ["bg-tone-sage", "bg-tone-sand", "bg-tone-sky", "bg-tone-blush"];

export type Remote = {
  slug: string;
  name: string;
  category: string;
  categoryId?: string;
  price: number;
  image: string;
  images?: string[];
  blurb: string;
  stock?: number;
  featured?: boolean;
  isNew?: boolean;
  compareAtPrice?: number;
  tags?: string[];
  variants?: Product["variants"];
};
export function toProduct(r: Remote, i: number): Product {
  const resolvedImg = resolveProductImage({
    image: r.image,
    category: r.category,
    slug: r.slug,
  });
  return {
    id: r.slug,
    name: r.name,
    category: r.category,
    categoryId: r.categoryId,
    price: r.price,
    image: resolvedImg,
    images: r.images && r.images.length > 0 ? r.images : [resolvedImg],
    blurb: r.blurb,
    stock: r.stock,
    featured: r.featured,
    isNew: r.isNew,
    compareAtPrice: r.compareAtPrice,
    tags: r.tags,
    variants: r.variants,
    tone: tones[i % tones.length] ?? "bg-tone-sand",
  };
}
export function mergeProducts(base: Product[], extra: Product[]) {
  const map = new Map(base.map((p) => [p.id, p]));
  extra.forEach((p) => map.set(p.id, p));
  return [...map.values()];
}

const Ctx = createContext<Product[]>(starter);
export function ProductsProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Product[]>(starter);
  useEffect(() => {
    new ConvexHttpClient(CONVEX_URL).query(listProductsRef, {})
      .then((rows: Remote[]) => {
        const merged = mergeProducts(starter, rows.map(toProduct));
        // Keep the bundled asset for catalog items so the swap to Convex data never flashes a re-download.
        setList(merged.map((p) => {
          const base = starter.find((s) => s.id === p.id);
          const resolvedImg = resolveProductImage({
            image: base?.image ?? p.image,
            category: p.category,
            slug: p.id,
          });
          return {
            ...p,
            image: resolvedImg,
            tone: base?.tone ?? p.tone,
          };
        }));
      })
      .catch((e) => console.warn("Convex products unavailable, using starter catalog", e));
  }, []);
  return <Ctx.Provider value={list}>{children}</Ctx.Provider>;
}
export const useProducts = () => useContext(Ctx);
