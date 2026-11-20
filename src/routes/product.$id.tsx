import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Truck, Minus, Plus } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { products, money, variantPrice, variantStock } from "@/lib/products";
import { useCart } from "@/lib/cart";
import { ConvexHttpClient } from "convex/browser";
import { CONVEX_URL, listProductsRef, toProduct, useProducts } from "@/lib/products-store";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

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
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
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
  const [variant, setVariant] = useState<string | undefined>();
  const [imageIndex, setImageIndex] = useState(0);

  const chosen = p.variants?.find((v) => v.label === variant);
  const gallery = p.images?.length ? p.images : [p.image];
  const price = variantPrice(p, chosen);
  const max = variantStock(p, chosen);
  const soldOut = max <= 0;
  const related = all.filter((x) => x.id !== p.id && (x.category === p.category || x.categoryId === p.categoryId)).slice(0, 3);
  const suggestions = related.length ? related : all.filter((x) => x.id !== p.id).slice(0, 3);

  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-5 py-10">
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-foreground">Home</Link>
          <span>/</span>
          <Link to="/shop" className="hover:text-foreground">Shop</Link>
          <span>/</span>
          <span className="text-foreground">{p.name}</span>
        </nav>
        <div className="grid gap-12 md:grid-cols-2">
          <div>
            <img src={gallery[imageIndex] ?? p.image} alt={p.name} width={768} height={960} className="aspect-[4/5] w-full rounded-[2rem] object-cover shadow-soft" />
            {gallery.length > 1 && (
              <div className="mt-4 flex gap-3">
                {gallery.map((src, i) => (
                  <button key={src + i} onClick={() => setImageIndex(i)} aria-label={`View image ${i + 1}`} className={`h-20 w-16 overflow-hidden rounded-xl border-2 transition ${i === imageIndex ? "border-accent" : "border-transparent opacity-70 hover:opacity-100"}`}>
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:pt-6">
            <Link to="/shop" className="text-sm tracking-widest text-muted-foreground uppercase">{p.category}</Link>
            <h1 className="mt-3 font-display text-5xl leading-none md:text-7xl">{p.name}</h1>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-xs text-muted-foreground"><Truck className="h-4 w-4 text-accent" /> Free shipping over GH₵500 · 30-day returns</div>
            <div className="mt-6 flex items-end gap-4">
              <p className="tabular text-3xl">{money(price)}</p>
              {p.compareAtPrice && <span className="tabular mb-1 text-lg text-muted-foreground line-through">{money(p.compareAtPrice)}</span>}
              {max > 0 && max <= 5 && <span className="mb-1 rounded-full bg-accent/15 px-3 py-1 text-xs text-accent">Only {max} left</span>}
            </div>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">{p.blurb}</p>

            {p.variants && p.variants.length > 0 && (
              <div className="mt-8">
                <p className="mb-3 text-sm font-medium">Choose an option</p>
                <div className="flex flex-wrap gap-2">
                  {p.variants.map((v) => (
                    <button
                      key={v.label}
                      onClick={() => { setVariant(v.label); setQty(1); }}
                      disabled={v.stock <= 0}
                      aria-pressed={variant === v.label}
                      className={`rounded-full border px-4 py-2 text-sm transition disabled:opacity-40 ${
                        variant === v.label ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"
                      }`}
                    >
                      {v.label}
                      {v.priceDelta !== 0 && <span className="ml-1 opacity-60">{v.priceDelta > 0 ? `+${money(v.priceDelta)}` : `-${money(Math.abs(v.priceDelta))}`}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <div className="inline-flex items-center gap-4 rounded-full border border-border px-5 py-3">
                <button aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="text-muted-foreground transition hover:text-foreground"><Minus className="h-4 w-4" /></button>
                <span className="tabular w-6 text-center">{qty}</span>
                <button aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(max, q + 1))} className="text-muted-foreground transition hover:text-foreground"><Plus className="h-4 w-4" /></button>
              </div>
              <button disabled={soldOut} onClick={() => add(p.id, qty, chosen)} className="w-full rounded-full bg-primary px-10 py-4 text-base text-primary-foreground shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-foreground disabled:opacity-40 sm:w-auto">
                {soldOut ? "Sold out" : `Add to bag · ${money(price * qty)}`}
              </button>
            </div>

            <Accordion type="single" collapsible className="mt-12 max-w-lg">
              <AccordionItem value="details">
                <AccordionTrigger className="py-5 text-base">The details</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{p.blurb}{p.tags?.length ? ` · ${p.tags.join(", ")}` : ""}</AccordionContent>
              </AccordionItem>
              <AccordionItem value="shipping">
                <AccordionTrigger className="py-5 text-base">Shipping & returns</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">Free shipping over GH₵500, otherwise a flat GH₵50. 30 days to return an item in its original condition.</AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
        <h2 className="mt-24 mb-8 font-display text-4xl">You may also like</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{suggestions.map((x) => <ProductCard key={x.id} p={x} />)}</div>
      </div>
    </Shell>
  );
}
