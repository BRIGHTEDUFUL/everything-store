import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Truck, Minus, Plus, Star } from "lucide-react";
import { Shell } from "@/components/Shell";
import { ProductCard } from "@/components/ProductCard";
import { products, money, variantPrice, variantStock } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { useCart } from "@/lib/cart";
import { ConvexHttpClient } from "convex/browser";
import { CONVEX_URL, listProductsRef, toProduct, useProducts } from "@/lib/products-store";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { api, m, q } from "@/lib/admin-api";
import { useCustomerAuth } from "@/lib/customer-auth";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ params }) => {
    const local = products.find((x) => x.id === params.id);
    if (local) return local;
    try {
      const rows = await new ConvexHttpClient(CONVEX_URL).query(listProductsRef, {});
      const i = rows.findIndex((r) => r.slug === params.id);
      const row = rows[i]; if (row) return toProduct(row, i);
    } catch { }
    throw notFound();
  },
  head: ({ loaderData }) => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: loaderData ? `${loaderData.name} — Akoma Market` : "Product — Akoma Market" },
      { name: "description", content: loaderData?.blurb ?? "Shop at Akoma Market — curated with heart." },
      { property: "og:title", content: loaderData?.name ?? "Akoma Market" },
      { property: "og:description", content: loaderData?.blurb ?? "Shop at Akoma Market — curated with heart." },
      ...(loaderData?.image
        ? [
          { property: "og:image", content: loaderData.image },
          { name: "twitter:image", content: loaderData.image },
        ]
        : []),
    ]
  }),
  component: ProductPage,
});

function ProductPage() {
  useCurrency();
  const p = Route.useLoaderData();
  const { add } = useCart();
  const all = useProducts();
  const [qty, setQty] = useState(1);
  const [variant, setVariant] = useState<string | undefined>();
  const [imageIndex, setImageIndex] = useState(0);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    q(api.reviews.listForProduct, { productSlug: p.id })
      .then((rows: any) => setReviews(rows ?? []))
      .catch(() => { });
  }, [p.id]);

  const avgRating = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;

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
            <Link to="/shop" className="text-xs sm:text-sm tracking-widest text-muted-foreground uppercase">{p.category}</Link>
            <h1 className="mt-2 sm:mt-3 font-display text-4xl leading-tight sm:text-5xl md:text-7xl">{p.name}</h1>
            <div className="mt-3 flex items-center gap-3">
              {reviews.length > 0 ? (
                <a href="#reviews" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition hover:text-foreground">
                  <div className="flex gap-0.5 text-accent">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${star <= Math.round(avgRating) ? "fill-accent text-accent" : "text-muted-foreground/30"}`}
                      />
                    ))}
                  </div>
                  <span className="font-medium text-foreground">{avgRating}</span>
                  <span>({reviews.length} {reviews.length === 1 ? "review" : "reviews"})</span>
                </a>
              ) : (
                <a href="#reviews" className="text-xs text-muted-foreground hover:text-foreground">
                  ★ No reviews yet — be the first to review
                </a>
              )}
            </div>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-muted px-4 py-2 text-xs text-muted-foreground"><Truck className="h-4 w-4 text-accent" /> Free shipping over {money(500)} · 30-day returns</div>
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
                      className={`rounded-full border px-4 py-2 text-sm transition disabled:opacity-40 ${variant === v.label ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary"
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
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">Free shipping over {money(500)}, otherwise a flat {money(50)}. 30 days to return an item in its original condition.</AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </div>
        <h2 className="mt-16 sm:mt-24 mb-6 sm:mb-8 font-display text-3xl sm:text-4xl">You may also like</h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">{suggestions.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        <ReviewsSection productSlug={p.id} reviews={reviews} setReviews={setReviews} />

        {/* Sticky Mobile Add to Bag Bar */}
        <div
          className="fixed bottom-[calc(3.75rem+env(safe-area-inset-bottom))] inset-x-0 z-20 flex items-center justify-between gap-3 border-t border-border bg-background/95 px-4 py-2.5 backdrop-blur-lg md:hidden shadow-lg"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{p.name}</p>
            <p className="tabular font-display text-lg font-semibold text-foreground">{money(price * qty)}</p>
          </div>
          <button
            disabled={soldOut}
            onClick={() => add(p.id, qty, chosen)}
            className="rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-soft transition active:scale-95 hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
          >
            {soldOut ? "Sold out" : "Add to bag"}
          </button>
        </div>
      </div>
    </Shell>
  );
}

function ReviewsSection({
  productSlug,
  reviews,
  setReviews,
}: {
  productSlug: string;
  reviews: any[];
  setReviews: (r: any[]) => void;
}) {
  const { customer } = useCustomerAuth();
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    email: customer?.email ?? "",
    rating: 5,
    body: "",
  });
  const [hovered, setHovered] = useState(0);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (customer) {
      setForm((f) => ({
        ...f,
        name: f.name || customer.name,
        email: f.email || customer.email,
      }));
    }
  }, [customer]);

  useEffect(() => {
    q(api.reviews.listForProduct, { productSlug })
      .then((rows: any) => setReviews(rows ?? []))
      .catch(() => { });
  }, [productSlug]);

  const avg = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await m(api.reviews.submit, {
        productSlug,
        customerName: form.name.trim(),
        customerEmail: form.email.trim(),
        rating: form.rating,
        body: form.body.trim() || undefined,
      });
      setDone(true);
      const updated: any = await q(api.reviews.listForProduct, { productSlug });
      setReviews(updated ?? []);
    } catch (err) {
      setError((err as Error).message ?? "Could not submit review.");
    } finally {
      setBusy(false);
    }
  }

  const Stars = ({ value, interactive = false }: { value: number; interactive?: boolean }) => (
    <div className="flex gap-1" role={interactive ? "radiogroup" : undefined} aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type={interactive ? "button" : undefined}
          aria-label={interactive ? `${n} star${n > 1 ? "s" : ""}` : undefined}
          onClick={interactive ? () => setForm((f) => ({ ...f, rating: n })) : undefined}
          onMouseEnter={interactive ? () => setHovered(n) : undefined}
          onMouseLeave={interactive ? () => setHovered(0) : undefined}
          className={interactive ? "cursor-pointer p-0.5" : "cursor-default pointer-events-none"}
        >
          <Star
            className={`h-5 w-5 transition ${n <= (interactive ? hovered || value : value)
                ? "fill-accent text-accent"
                : "text-muted-foreground/30"
              }`}
          />
        </button>
      ))}
    </div>
  );

  const inputCls =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

  return (
    <section id="reviews" className="mt-24 border-t border-border pt-16">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-4xl md:text-5xl">Customer Reviews</h2>
          {reviews.length > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <Stars value={Math.round(avg)} />
              <span className="text-sm font-medium">
                {avg} out of 5 · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          {reviews.length === 0 ? (
            <div className="rounded-3xl bg-card p-8 text-center shadow-soft">
              <p className="text-muted-foreground">No reviews yet. Be the first to share your thoughts!</p>
            </div>
          ) : (
            reviews.map((r) => (
              <div key={r._id} className="rounded-3xl bg-card p-6 shadow-soft">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium">{r.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString("en-GH", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  <Stars value={r.rating} />
                </div>
                {r.body && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{r.body}</p>}
              </div>
            ))
          )}
        </div>

        <div className="h-fit rounded-3xl bg-card p-6 shadow-soft">
          {done ? (
            <div className="py-10 text-center">
              <p className="font-display text-3xl">
                Thank you! <em className="text-accent">✓</em>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Your review has been submitted.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <h3 className="font-display text-2xl">Leave a review</h3>
              <div>
                <p className="mb-2 text-sm font-medium">Rating</p>
                <Stars value={form.rating} interactive />
              </div>
              <label className="block text-sm">
                Your name
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className={inputCls}
                />
              </label>
              <label className="block text-sm">
                Your email (private)
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className={inputCls}
                />
              </label>
              <label className="block text-sm">
                Your review (optional)
                <textarea
                  rows={4}
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  className={inputCls}
                  placeholder="What did you think of the product?"
                />
              </label>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <button
                disabled={busy}
                className="w-full rounded-full bg-primary py-3 text-sm text-primary-foreground transition hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
              >
                {busy ? "Submitting…" : "Submit review"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
