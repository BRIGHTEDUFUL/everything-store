import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { useProducts } from "@/lib/products-store";
import { useCategories, type Category } from "@/lib/categories-store";
import { isProductInCategory } from "@/lib/categories-store";
import { categoryPhoto } from "@/lib/category-images";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/category/$slug")({
  head: ({ params }) => ({
    meta: [
      { property: "og:title", content: `${params.slug.replace(/-/g, " ")} — Akoma Market` },
      { property: "og:description", content: `Shop ${params.slug.replace(/-/g, " ")} at Akoma Market — curated with heart.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
      { title: `${params.slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())} — Akoma Market` },
      { name: "description", content: `Shop ${params.slug.replace(/-/g, " ")} at Akoma Market — curated with heart.` },
    ],
  }),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const categories = useCategories();
  const products = useProducts();
  const [sort, setSort] = useState<"featured" | "low" | "high" | "name">("featured");
  
  const category = categories.find(
    (c) =>
      c.slug.toLowerCase() === slug.toLowerCase() ||
      c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug.toLowerCase() ||
      c._id === slug
  );

  const matchedCategory: Category = category ?? {
    _id: `dynamic-${slug}`,
    name: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    slug: slug.toLowerCase(),
    order: 99,
    active: true,
    productCount: 0,
    tone: "bg-tone-sand",
    description: `Thoughtfully chosen ${slug.replace(/-/g, " ")} for every part of life.`,
  };

  const image = matchedCategory ? categoryPhoto(matchedCategory) : undefined;

  const items = useMemo(() => {
    const out = products.filter((p) => isProductInCategory(p, slug, matchedCategory, categories));
    if (sort === "low") out.sort((a, b) => a.price - b.price);
    if (sort === "high") out.sort((a, b) => b.price - a.price);
    if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
    return out;
  }, [products, slug, matchedCategory, categories, sort]);

  const subcategories = categories.filter((c) => c.parentId === matchedCategory?._id);

  return (
    <Shell>
      <section className={`mx-auto max-w-7xl px-5 pt-12 pb-10 ${matchedCategory.tone ?? "bg-tone-sand"}`}>
        <nav className="mb-10 flex items-center gap-2 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-foreground">Home</Link><span>/</span>
          <Link to="/shop" className="hover:text-foreground">Shop</Link><span>/</span>
          <span className="text-foreground">{matchedCategory.name}</span>
        </nav>
        <div className="grid items-center gap-10 md:grid-cols-[1.3fr_1fr]">
          <div>
            <h1 className="font-display text-6xl leading-none md:text-8xl">{matchedCategory.name}</h1>
            <p className="mt-6 max-w-lg text-lg text-muted-foreground">{matchedCategory.description ?? `Thoughtfully chosen ${matchedCategory.name.toLowerCase()} for every part of life.`}</p>
            <p className="mt-4 text-sm text-muted-foreground">{items.length} {items.length === 1 ? "piece" : "pieces"}</p>
            <Link to="/shop" className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground hover:gap-4">Explore all <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {image && <img src={image} alt={matchedCategory.name} width={1254} height={1254} fetchPriority="high" className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-soft" />}
        </div>
      </section>

      {subcategories.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 pt-12">
          <h2 className="mb-6 font-display text-3xl">Explore within {matchedCategory.name}</h2>
          <div className="flex flex-wrap gap-3">{subcategories.map((c: Category) => <Link key={c._id} to="/category/$slug" params={{ slug: c.slug }} className="rounded-full border border-border px-5 py-2 text-sm hover:border-primary">{c.name}</Link>)}</div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="mb-8 flex items-center justify-between">
          <h2 className="font-display text-4xl">All {matchedCategory.name}</h2>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort" className="rounded-full border border-border bg-card px-4 py-2 text-sm outline-none">
            <option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option>
          </select>
        </div>
        {items.length ? <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div> : (
          <div className="py-16 text-center"><p className="text-muted-foreground">Nothing here yet — check back soon.</p><Link to="/shop" className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm text-primary-foreground">Shop everything</Link></div>
        )}
      </section>
    </Shell>
  );
}
