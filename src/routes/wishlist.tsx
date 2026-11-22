import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { useProducts } from "@/lib/products-store";
import { useWishlist } from "@/lib/wishlist";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/wishlist")({
  head: () => ({ meta: [
    { title: "Your wishlist — Akoma Market" },
    { name: "description", content: "The things you've saved at Akoma Market, all in one place." },
    { property: "og:title", content: "Your wishlist — Akoma Market" },
    { property: "og:description", content: "Saved favourites at Akoma Market." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { property: "og:image", content: headphones.url },
    { name: "twitter:image", content: headphones.url },
  ] }),
  component: Wishlist,
});

function Wishlist() {
  const { ids } = useWishlist();
  const products = useProducts();
  const list = products.filter((p) => ids.includes(p.id));
  return (
    <Shell>
      <section className="mx-auto max-w-7xl px-5 pt-16">
        <h1 className="mb-10 font-display text-6xl">Saved <em className="text-accent">for later</em></h1>
        {list.length === 0 ? (
          <div className="py-16 text-center"><p className="text-muted-foreground">Tap the heart on anything you love and it'll wait here.</p><Link to="/" className="mt-6 inline-block rounded-full bg-primary px-7 py-3 text-primary-foreground">Start browsing</Link></div>
        ) : <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
      </section>
    </Shell>
  );
}
