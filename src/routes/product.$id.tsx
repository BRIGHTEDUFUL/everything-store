import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Truck, Minus, Plus } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { products, money } from "@/lib/products";
import { useCart } from "@/lib/cart";
import { ConvexHttpClient } from "convex/browser";
import { CONVEX_URL, listProductsRef, toProduct, useProducts } from "@/lib/products-store";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ params }) => {
    const local = products.find((x) => x.id === params.id);
    if (local) return local;
    try {
      const rows = await new ConvexHttpClient(CONVEX_URL).query(listProductsRef, {});
      const i = rows.findIndex((r) => r.slug === params.id);
      const row = rows[i]; if (row) return toProduct(row, i);
    } catch {}
    throw notFound();
  },
  head: ({ loaderData }) => ({ meta: [
    { title: loaderData ? `${loaderData.name} — Everyday` : "Product — Everyday" },
    { name: "description", content: loaderData?.blurb ?? "Shop at Everyday." },
    { property: "og:title", content: loaderData?.name ?? "Everyday" },
    { property: "og:description", content: loaderData?.blurb ?? "Shop at Everyday." },
  ] }),
  component: ProductPage,
});

function ProductPage() {
  const p = Route.useLoaderData();
  const { add } = useCart();
  const all = useProducts();
  const [qty, setQty] = useState(1);
  const max = p.stock ?? 99;
  const soldOut = p.stock === 0;
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-5 py-10">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to shop</Link>
        <div className="grid gap-12 md:grid-cols-2">
          <img src={p.image} alt={p.name} width={768} height={960} className="aspect-[4/5] w-full rounded-[2rem] object-cover" />
          <div className="md:pt-10">
            <p className="text-sm tracking-widest text-muted-foreground uppercase">{p.category}</p>
            <h1 className="mt-3 font-display text-5xl md:text-7xl">{p.name}</h1>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-xs text-muted-foreground"><Truck className="h-4 w-4 text-accent" /> Free shipping over GH₵500 · 30-day returns</div>
            <div className="mt-6 flex items-end gap-4">
              <p className="tabular text-3xl">{money(p.price)}</p>
              {p.stock !== undefined && p.stock > 0 && p.stock <= 5 && (
                <span className="mb-1 rounded-full bg-accent/15 px-3 py-1 text-xs text-accent">Only {p.stock} left</span>
              )}
            </div>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">{p.blurb}</p>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-4 rounded-full border border-border px-5 py-3">
                <button aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="text-muted-foreground transition hover:text-foreground"><Minus className="h-4 w-4" /></button>
                <span className="tabular w-6 text-center">{qty}</span>
                <button aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(max, q + 1))} className="text-muted-foreground transition hover:text-foreground"><Plus className="h-4 w-4" /></button>
              </div>
              <button disabled={soldOut} onClick={() => add(p.id, qty)} className="w-full rounded-full bg-primary px-10 py-4 text-base text-primary-foreground shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-foreground disabled:opacity-40 sm:w-auto">
                {soldOut ? "Sold out" : `Add to bag · ${money(p.price * qty)}`}
              </button>
            </div>
          </div>
        </div>
        <h2 className="mt-24 mb-8 font-display text-4xl">You may also like</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{all.filter((x) => x.id !== p.id).map((x) => <ProductCard key={x.id} p={x} />)}</div>
      </div>
    </Shell>
  );
}
