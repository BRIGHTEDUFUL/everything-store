import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, Grid2X2, List, X, ChevronDown } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { useProducts } from "@/lib/products-store";
import { useCategories } from "@/lib/categories-store";
import { isProductInCategory } from "@/lib/categories-store";
import { money, type Product } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { useCart } from "@/lib/cart";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { property: "og:description", content: "Browse every category at Akoma Market — tech, home, fashion, beauty and more." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Shop everything — Akoma Market" },
      { name: "description", content: "Browse every category at Akoma Market — tech, home, fashion, beauty and more." },
      { property: "og:title", content: "Shop everything — Akoma Market" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
    ],
  }),
  component: Shop,
});

type Sort = "featured" | "newest" | "low" | "high" | "name";
const PAGE = 8;

function Shop() {
  const currency = useCurrency();
  const products = useProducts();
  const categories = useCategories();
  const [cat, setCat] = useState("All");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("featured");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [inStock, setInStock] = useState(false);
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [categoryMenu, setCategoryMenu] = useState(false);
  const [visible, setVisible] = useState(PAGE);

  useEffect(() => {
    const handleUrl = () => {
      const slug = new URLSearchParams(window.location.search).get("category");
      if (slug) {
        setCat(slug);
      } else {
        setCat("All");
      }
    };
    handleUrl();
    window.addEventListener("popstate", handleUrl);
    return () => window.removeEventListener("popstate", handleUrl);
  }, []);

  const handleSelectCategory = (newCat: string) => {
    setCat(newCat);
    setCategoryMenu(false);
    const url = new URL(window.location.href);
    if (newCat === "All") {
      url.searchParams.delete("category");
    } else {
      url.searchParams.set("category", newCat);
    }
    window.history.replaceState({}, "", url.toString());
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const currentCatObj = cat === "All" ? null : categories.find((c) => c.slug === cat || c._id === cat);
    const out = products.filter((p) => {
      const categoryMatch = isProductInCategory(p, cat, currentCatObj, categories);
      const searchMatch = !q || `${p.name} ${p.category} ${p.blurb} ${(p.tags ?? []).join(" ")}`.toLowerCase().includes(q);
      const stockMatch = !inStock || (p.stock ?? 99) > 0;
      const minMatch = min === "" || p.price >= Number(min);
      const maxMatch = max === "" || p.price <= Number(max);
      return categoryMatch && searchMatch && stockMatch && minMatch && maxMatch;
    });
    if (sort === "low") out.sort((a, b) => a.price - b.price);
    if (sort === "high") out.sort((a, b) => b.price - a.price);
    if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "newest") out.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
    if (sort === "featured") out.sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
    return out;
  }, [products, cat, categories, query, sort, inStock, min, max]);

  useEffect(() => setVisible(PAGE), [cat, query, sort, inStock, min, max]);

  const activeFilters = [
    cat !== "All" && { label: categories.find((c) => c.slug === cat)?.name ?? cat, clear: () => handleSelectCategory("All") },
    inStock && { label: "In stock", clear: () => setInStock(false) },
    min !== "" && { label: `From ${money(Number(min))}`, clear: () => setMin("") },
    max !== "" && { label: `Up to ${money(Number(max))}`, clear: () => setMax("") },
  ].filter(Boolean) as { label: string; clear: () => void }[];

  const input = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
  const topCats = categories.filter((c) => !c.parentId);
  const subCats = categories.filter((c) => c.parentId);
  const activeName = cat === "All" ? "All categories" : categories.find((c) => c.slug === cat)?.name ?? cat;

  return (
    <Shell>
      <section className="mx-auto max-w-7xl px-5 pt-12 pb-10">
        <nav className="mb-6 flex items-center gap-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-foreground">Home</Link><span>/</span><span className="text-foreground">Shop</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-6xl leading-none md:text-8xl">The <em className="text-accent">shop.</em></h1>
            <p className="mt-4 text-muted-foreground">{list.length} {list.length === 1 ? "piece" : "pieces"} to explore.</p>
          </div>
          <label className="flex w-full items-center gap-3 rounded-full border border-border bg-card px-5 py-3 sm:w-80 focus-within:border-primary">
            <Search className="h-4 w-4 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the shop" aria-label="Search the shop" className="flex-1 bg-transparent text-sm outline-none" />
          </label>
        </div>

        {/* Horizontal Category Pill Bar */}
        <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => handleSelectCategory("All")}
            className={`shrink-0 rounded-full px-5 py-2 text-sm font-medium transition ${
              cat === "All"
                ? "bg-primary text-primary-foreground shadow-soft"
                : "border border-border bg-card hover:border-primary text-muted-foreground hover:text-foreground"
            }`}
          >
            All Pieces
          </button>
          {topCats.map((c) => (
            <button
              key={c._id}
              onClick={() => handleSelectCategory(c.slug)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${
                cat === c.slug
                  ? "bg-primary text-primary-foreground shadow-soft"
                  : "border border-border bg-card hover:border-primary text-muted-foreground hover:text-foreground"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-y border-border py-5">
          <div className="relative">
            <button
              onClick={() => setCategoryMenu((v) => !v)}
              aria-expanded={categoryMenu}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2 text-sm transition hover:border-primary"
            >
              {activeName} <ChevronDown className={`h-4 w-4 transition ${categoryMenu ? "rotate-180" : ""}`} />
            </button>
            {categoryMenu && (
              <>
                <button aria-label="Close categories" onClick={() => setCategoryMenu(false)} className="fixed inset-0 z-10 cursor-default" />
                <div className="absolute left-0 top-full z-20 mt-2 max-h-[70vh] w-72 overflow-y-auto rounded-3xl border border-border bg-card p-3 shadow-soft">
                  <button onClick={() => handleSelectCategory("All")} className={`w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-muted ${cat === "All" ? "font-semibold text-accent" : ""}`}>All categories</button>
                  {topCats.map((c) => (
                    <div key={c._id} className="mt-1 border-t border-border pt-2">
                      <button onClick={() => handleSelectCategory(c.slug)} className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-muted ${cat === c.slug ? "font-semibold text-accent" : ""}`}>
                        <span>{c.name}</span><span className="text-xs text-muted-foreground">{c.productCount + subCats.filter((s) => s.parentId === c._id).reduce((n, s) => n + s.productCount, 0)}</span>
                      </button>
                      {subCats.filter((s) => s.parentId === c._id).length > 0 && (
                        <div className="flex flex-wrap gap-1 px-3 pb-2">
                          {subCats.filter((s) => s.parentId === c._id).map((s) => (
                            <button key={s._id} onClick={() => handleSelectCategory(s.slug)} className={`rounded-full px-2 py-1 text-xs hover:bg-muted ${cat === s.slug ? "bg-primary text-primary-foreground" : "bg-muted/60 text-muted-foreground"}`}>{s.name}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button onClick={() => setShowFilters((v) => !v)} className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:border-primary"><SlidersHorizontal className="h-4 w-4" /> Filters</button>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort products" className="rounded-full border border-border bg-card px-4 py-2 text-sm outline-none">
              <option value="featured">Featured</option><option value="newest">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option>
            </select>
            <button onClick={() => setView(view === "grid" ? "list" : "grid")} aria-label="Toggle view" className="grid h-9 w-9 place-items-center rounded-full border border-border hover:border-primary">{view === "grid" ? <List className="h-4 w-4" /> : <Grid2X2 className="h-4 w-4" />}</button>
          </div>
        </div>

        {showFilters && (
          <div className="mt-6 grid gap-4 rounded-3xl bg-card p-6 sm:grid-cols-3">
            <label className="text-sm">Minimum price ({currency.code})<input type="number" min="0" value={min} onChange={(e) => setMin(e.target.value)} placeholder="0" className={input} /></label>
            <label className="text-sm">Maximum price ({currency.code})<input type="number" min="0" value={max} onChange={(e) => setMax(e.target.value)} placeholder="Any" className={input} /></label>
            <label className="flex items-end gap-3 pb-2 text-sm"><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> In stock only</label>
          </div>
        )}

        {activeFilters.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {activeFilters.map((f) => (
              <button key={f.label} onClick={f.clear} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs hover:bg-secondary">{f.label}<X className="h-3 w-3" /></button>
            ))}
          </div>
        )}

        {list.length === 0 ? (
          <div className="py-24 text-center"><p className="font-display text-4xl">Nothing matches yet.</p><p className="mt-2 text-muted-foreground">Try a different word or clear your filters.</p><button onClick={() => { setQuery(""); handleSelectCategory("All"); setInStock(false); setMin(""); setMax(""); }} className="mt-6 rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground">Clear filters</button></div>
        ) : view === "grid" ? (
          <div className="mt-8 sm:mt-10 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">{list.slice(0, visible).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <div className="mt-10 space-y-4">{list.slice(0, visible).map((p) => <ListRow key={p.id} p={p} />)}</div>
        )}

        {visible < list.length && (
          <div className="mt-14 text-center"><button onClick={() => setVisible((v) => v + PAGE)} className="rounded-full border border-border px-8 py-3 text-sm hover:border-primary">Load more</button></div>
        )}
      </section>
    </Shell>
  );
}

function ListRow({ p }: { p: Product }) {
  const { add } = useCart();
  return (
    <div className="flex items-center gap-5 rounded-3xl bg-card p-4">
      <Link to="/product/$id" params={{ id: p.id }} className={`h-28 w-24 shrink-0 overflow-hidden rounded-2xl ${p.tone}`}><img src={p.image} alt={p.name} className="h-full w-full object-cover" /></Link>
      <div className="min-w-0 flex-1"><p className="font-medium">{p.name}</p><p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.blurb}</p><p className="mt-2 text-sm text-muted-foreground">{p.category}</p></div>
      <div className="text-right"><p className="tabular font-medium">{money(p.price)}</p><button onClick={() => add(p.id)} className="mt-3 rounded-full bg-primary px-5 py-2 text-xs text-primary-foreground hover:bg-accent hover:text-accent-foreground">Add to bag</button></div>
    </div>
  );
}
