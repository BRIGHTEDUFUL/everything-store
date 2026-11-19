import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Truck, RotateCcw, ShieldCheck, Search } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { filterProducts, type Sort } from "@/lib/products";
import { useProducts } from "@/lib/products-store";
import { useCategories } from "@/lib/categories-store";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Everyday — Shop good things for every part of life" },
    { name: "description", content: "Tech, home, fashion, beauty, kitchen, kids and more — thoughtfully chosen and shipped free over GH₵500." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { property: "og:title", content: "Everyday — Shop good things" },
    { property: "og:description", content: "Tech, home, fashion and beauty, thoughtfully chosen." },
  ] }),
  component: Index,
});

function Index() {
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("featured");
  const products = useProducts();
  const shopCategories = useCategories();
  const categories = ["All", ...shopCategories.map((c) => c.name)];
  const list = filterProducts(products, q, cat, sort);
  const fresh = products.filter((p) => p.isNew).slice(0, 4);
  const featured = products.filter((p) => p.featured).slice(0, 4);
  return (
    <Shell>
      <section className="mx-auto grid max-w-7xl gap-10 px-5 pt-12 pb-20 md:grid-cols-2 md:items-center md:pt-20">
        <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
          <p className="mb-6 inline-block rounded-full border border-border px-4 py-1 text-xs tracking-widest uppercase">New season · 2026</p>
          <h1 className="font-display text-6xl leading-[0.95] md:text-8xl">Good things,<br /><em className="text-accent">every</em> day.</h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground">From the gadgets you carry to the pieces you live with — one place for everything worth owning.</p>
          <Link to="/shop" className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-4 text-primary-foreground transition hover:gap-4">Shop the edit <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {products.slice(0, 4).map((p, i) => (
            <img key={p.id} src={p.image} alt={p.name} width={768} height={960} className={`aspect-[4/5] w-full rounded-3xl object-cover shadow-soft ${i % 2 ? "translate-y-10" : ""}`} />
          ))}
        </div>
      </section>

      <div className="overflow-hidden border-y border-border bg-secondary py-5">
        <div className="flex w-max animate-marquee gap-12 font-display text-3xl italic">
          {Array.from({ length: 2 }).flatMap((_, k) => ["Tech", "Home", "Fashion", "Beauty", "Outdoor", "Kitchen", "Kids", "Wellness"].map((w) => <span key={k + w}>{w} <span className="text-accent">✦</span></span>))}
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-5 pt-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-5xl md:text-6xl">Find your <em className="text-accent">thing.</em></h2>
          <Link to="/shop" className="text-sm underline underline-offset-4 hover:text-accent">Browse everything →</Link>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {shopCategories.slice(0, 8).map((c) => (
            <Link key={c._id} to="/category/$slug" params={{ slug: c.slug }} className={`group relative aspect-square overflow-hidden rounded-3xl ${c.tone ?? "bg-tone-sand"} p-4 transition hover:shadow-soft`}>
              {c.image && <img src={c.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-110 group-hover:opacity-100" />}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground/60 to-transparent p-4 pt-10 text-sm font-medium text-background">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section id="shop" className="mx-auto max-w-7xl px-5 pt-24">
        <div id="categories" className="mb-10 flex flex-wrap items-end justify-between gap-6">
          <h2 className="font-display text-5xl md:text-6xl">The edit</h2>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`rounded-full border px-5 py-2 text-sm transition ${cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"}`}>{c}</button>
            ))}
          </div>
        </div>
        <div className="mb-10 flex flex-col gap-3 sm:flex-row">
          <label className="flex flex-1 items-center gap-3 rounded-full border border-border bg-card px-5 py-3 focus-within:border-primary"><Search className="h-4 w-4 text-muted-foreground" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search anything…" aria-label="Search products" className="flex-1 bg-transparent outline-none" /></label>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort" className="rounded-full border border-border bg-card px-5 py-3 outline-none">
            <option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option>
          </select>
        </div>
        {list.length === 0 && <p className="py-16 text-center text-muted-foreground">Nothing matches “{q}”. Try another word.</p>}
        <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>

      {(fresh.length > 0 || featured.length > 0) && (
        <section className="mx-auto mt-24 max-w-7xl px-5">
          {fresh.length > 0 && (
            <>
              <h2 className="mb-8 font-display text-5xl">Just <em className="text-accent">landed.</em></h2>
              <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{fresh.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            </>
          )}
          {featured.length > 0 && (
            <>
              <h2 className="mb-8 mt-20 font-display text-5xl">The <em className="text-accent">favourites.</em></h2>
              <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            </>
          )}
        </section>
      )}

      <section id="story" className="mx-auto mt-24 max-w-7xl px-5">
        <div className="grid gap-6 rounded-[2.5rem] bg-accent p-10 text-accent-foreground md:grid-cols-3 md:p-16">
          {[[Truck, "Free shipping", "On every order over GH₵500."], [RotateCcw, "Easy returns", "30 days, no questions asked."], [ShieldCheck, "Secure checkout", "Pay securely with Paystack or MoMo."]].map(([Icon, t, d]: any) => (
            <div key={t}><Icon className="mb-4 h-8 w-8" /><p className="font-display text-3xl">{t}</p><p className="mt-1">{d}</p></div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
