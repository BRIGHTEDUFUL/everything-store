import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Star } from "lucide-react";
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
  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-5 py-10">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to shop</Link>
        <div className="grid gap-12 md:grid-cols-2">
          <img src={p.image} alt={p.name} width={768} height={960} className="aspect-[4/5] w-full rounded-[2rem] object-cover" />
          <div className="md:pt-10">
            <p className="text-sm tracking-widest text-muted-foreground uppercase">{p.category}</p>
            <h1 className="mt-3 font-display text-5xl md:text-7xl">{p.name}</h1>
            <div className="mt-4 flex items-center gap-1 text-accent">{Array.from({ length: 5 }).map((_, i) => <Star key={i} className="h-4 w-4 fill-current" />)}<span className="ml-2 text-sm text-muted-foreground">4.9 · 128 reviews</span></div>
            <p className="mt-6 text-3xl">{money(p.price)}</p>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">{p.blurb}</p>
            <button disabled={p.stock === 0} onClick={() => add(p.id)} className="mt-10 disabled:opacity-40 w-full rounded-full bg-primary py-5 text-lg text-primary-foreground transition hover:bg-accent hover:text-accent-foreground md:w-auto md:px-16">{p.stock === 0 ? "Sold out" : "Add to bag"}</button>
          </div>
        </div>
        <h2 className="mt-24 mb-8 font-display text-4xl">You may also like</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{all.filter((x) => x.id !== p.id).map((x) => <ProductCard key={x.id} p={x} />)}</div>
      </div>
    </Shell>
  );
}
