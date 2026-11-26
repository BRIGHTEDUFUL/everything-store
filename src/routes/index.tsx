import { createFileRoute, Link } from "@tanstack/react-router";

import { ArrowRight, Truck, RotateCcw, ShieldCheck } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { CategorySection } from "@/components/CategorySection";
import headphones from "@/assets/headphones.webp.asset.json";

import { useProducts } from "@/lib/products-store";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Akoma Market — Curated with heart" },
    { name: "description", content: "Tech, home, fashion, beauty, kitchen, kids and more — curated with heart and shipped free over GH₵500." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { property: "og:title", content: "Akoma Market — Curated with heart" },
    { property: "og:description", content: "Tech, home, fashion and beauty, curated with heart." },
    { property: "og:image", content: headphones.url },
    { name: "twitter:image", content: headphones.url },
  ] }),
  component: Index,
});

function Index() {
  useCurrency();
  const products = useProducts();
  const fresh = products.filter((p) => p.isNew).slice(0, 4);
  return (
    <Shell>
      <section className="mx-auto grid max-w-7xl gap-8 px-5 pt-8 pb-16 md:grid-cols-2 md:items-center md:gap-10 md:pt-20 md:pb-20">
        <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
          <p className="mb-4 sm:mb-6 inline-block rounded-full border border-border px-3.5 py-1 text-[11px] sm:text-xs tracking-widest uppercase">Akoma Market · 2026</p>
          <h1 className="font-display text-5xl leading-[0.95] sm:text-6xl md:text-8xl">Curated with<br /><em className="text-accent">heart</em>, everyday.</h1>
          <p className="mt-4 sm:mt-6 max-w-md text-base sm:text-lg text-muted-foreground">From the gadgets you carry to the pieces you live with — one place for everything worth owning.</p>
          <Link to="/shop" className="mt-6 sm:mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 sm:px-7 sm:py-4 text-sm sm:text-base text-primary-foreground transition hover:gap-4 active:scale-95">Shop the edit <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
          {products.slice(0, 4).map((p, i) => (
            <img key={p.id} src={p.image} alt={p.name} width={768} height={960} className={`aspect-[4/5] w-full rounded-2xl sm:rounded-3xl object-cover shadow-soft ${i % 2 ? "translate-y-4 sm:translate-y-10" : ""}`} />
          ))}
        </div>
      </section>

      <div className="overflow-hidden border-y border-border bg-secondary py-5">
        <div className="flex w-max animate-marquee gap-12 font-display text-3xl italic">
          {Array.from({ length: 2 }).flatMap((_, k) => ["Tech", "Home", "Fashion", "Beauty", "Outdoor", "Kitchen", "Kids", "Wellness"].map((w) => <span key={k + w}>{w} <span className="text-accent">✦</span></span>))}
        </div>
      </div>

      <CategorySection />

      <section id="shop" className="mx-auto max-w-7xl px-5 pt-16 sm:pt-24">
        <div className="mb-6 sm:mb-10 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl sm:text-5xl md:text-6xl">The edit</h2>
          <Link to="/shop" className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 sm:px-5 sm:py-2 text-xs sm:text-sm transition hover:border-primary active:scale-95">
            Browse all categories <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">{products.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>

      {fresh.length > 0 && (
        <section className="mx-auto mt-16 sm:mt-24 max-w-7xl px-5">
          <div className="mb-6 sm:mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-4xl sm:text-5xl">Just <em className="text-accent">landed.</em></h2>
            <Link to="/shop" className="text-xs sm:text-sm underline underline-offset-4 hover:text-accent">See the full shop →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">{fresh.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}

      <section id="story" className="mx-auto mt-24 max-w-7xl px-5">
        <div className="grid gap-6 rounded-[2.5rem] bg-accent p-10 text-accent-foreground md:grid-cols-3 md:p-16">
          {[[Truck, "Free shipping", `On every order over ${money(500)}.`], [RotateCcw, "Easy returns", "30 days, no questions asked."], [ShieldCheck, "Secure checkout", "Pay securely with Paystack or MoMo."]].map(([Icon, t, d]: any) => (
            <div key={t}><Icon className="mb-4 h-8 w-8" /><p className="font-display text-3xl">{t}</p><p className="mt-1">{d}</p></div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
