import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBag, X, Minus, Plus, Heart, Search } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";
import type { ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { money } from "@/lib/products";
import { useEffect, useState } from "react";
import { api, m, q } from "@/lib/admin-api";
import { useCategories } from "@/lib/categories-store";
import { useProducts } from "@/lib/products-store";

export function Shell({ children }: { children: ReactNode }) {
  const { ids } = useWishlist();
  const navigate = useNavigate();
  const categories = useCategories();
  const products = useProducts();
  const [banner, setBanner] = useState("Free shipping over GH₵500 · 30-day returns");
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  useEffect(() => {
    q(api.settings.get, {})
      .then((r) => {
        if (r) setBanner(r.open ? r.announcement || r.banner : "The shop is closed right now");
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setMenuOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const { count, open, setOpen, lines, setQty, total } = useCart();
  const results = search.trim()
    ? products
        .filter((p) =>
          `${p.name} ${p.category} ${p.blurb}`.toLowerCase().includes(search.trim().toLowerCase()),
        )
        .slice(0, 6)
    : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-primary py-2 text-center text-xs tracking-widest text-primary-foreground uppercase">
        {banner}
      </div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <Link to="/" className="font-display text-3xl italic">
            Everyday<span className="text-accent">.</span>
          </Link>
          <nav className="hidden items-center gap-8 text-sm md:flex">
            <Link to="/shop" className="hover:text-accent">
              Shop
            </Link>
            <button
              onMouseEnter={() => setMenuOpen(true)}
              onMouseLeave={() => setMenuOpen(false)}
              onClick={() => setMenuOpen((v) => !v)}
              className="hover:text-accent"
            >
              Categories
            </button>
            <a href="/#story" className="hover:text-accent">
              Story
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="grid h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary"
            >
              <Search className="h-4 w-4" />
            </button>
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative grid h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary"
            >
              <Heart className="h-4 w-4" />
              {ids.length > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs text-accent-foreground">
                  {ids.length}
                </span>
              )}
            </Link>
            <button
              onClick={() => setOpen(true)}
              aria-label="Open bag"
              className="relative flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground transition hover:scale-105"
            >
              <ShoppingBag className="h-4 w-4" /> Bag
              {count > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs text-accent-foreground">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
        {menuOpen && (
          <div
            onMouseEnter={() => setMenuOpen(true)}
            onMouseLeave={() => setMenuOpen(false)}
            className="absolute inset-x-0 top-full hidden border-b border-border bg-card shadow-soft md:block"
          >
            <div className="mx-auto grid max-w-5xl grid-cols-3 gap-x-10 gap-y-6 px-5 py-8">
              {categories
                .filter((c) => !c.parentId)
                .slice(0, 9)
                .map((c) => {
                  const subs = categories.filter((s) => s.parentId === c._id);
                  return (
                    <div key={c._id}>
                      <Link
                        to="/category/$slug"
                        params={{ slug: c.slug }}
                        onClick={() => setMenuOpen(false)}
                        className="font-display text-xl hover:text-accent"
                      >
                        {c.name}
                      </Link>
                      {subs.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                          {subs.map((s) => (
                            <Link
                              key={s._id}
                              to="/category/$slug"
                              params={{ slug: s.slug }}
                              onClick={() => setMenuOpen(false)}
                              className="text-xs text-muted-foreground hover:text-accent"
                            >
                              {s.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              <div className="col-span-3 flex items-center justify-between border-t border-border pt-5">
                <span className="text-sm text-muted-foreground">
                  Can't find it? The whole shop is one click away.
                </span>
                <Link
                  to="/shop"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-full bg-primary px-5 py-2 text-sm text-primary-foreground"
                >
                  Shop everything
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main>{children}</main>

      <footer className="mt-24 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-4">
          <div>
            <p className="font-display text-5xl italic">
              Everyday<span className="text-accent">.</span>
            </p>
            <p className="mt-3 text-sm text-primary-foreground/90">
              Good things, for every part of life.
            </p>
          </div>
          <div className="text-sm text-primary-foreground/95 space-y-2">
            <Link to="/shop" className="block hover:text-accent">
              Shop all
            </Link>
            <Link to="/shipping" className="block hover:text-accent">
              Shipping & returns
            </Link>
            <Link to="/contact" className="block hover:text-accent">
              Contact
            </Link>
            <Link to="/faq" className="block hover:text-accent">
              FAQ
            </Link>
          </div>
          <div className="text-sm text-primary-foreground/95 space-y-2">
            {categories.slice(0, 5).map((c) => (
              <Link
                key={c._id}
                to="/category/$slug"
                params={{ slug: c.slug }}
                className="block hover:text-accent"
              >
                {c.name}
              </Link>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!email.trim()) return;
              try {
                await m(api.leads.subscribe, { email });
                setJoined(true);
              } catch {
                /* ignore */
              }
            }}
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email"
              aria-label="Your email"
              className="min-w-0 flex-1 rounded-full bg-primary-foreground/10 px-4 py-3 text-sm outline-none placeholder:text-primary-foreground/80"
            />
            <button className="rounded-full bg-accent px-5 text-sm text-accent-foreground">
              {joined ? "Joined ✓" : "Join"}
            </button>
          </form>
        </div>
      </footer>

      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-foreground/40 px-5 pt-24 backdrop-blur-sm"
          onClick={() => setSearchOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl overflow-hidden rounded-3xl bg-card shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-6 py-5">
              <Search className="h-5 w-5 text-muted-foreground" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search anything…"
                className="flex-1 bg-transparent text-lg outline-none"
              />
              <button onClick={() => setSearchOpen(false)} aria-label="Close search">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto p-3">
              {results.length ? (
                results.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSearchOpen(false);
                      navigate({ to: "/product/$id", params: { id: p.id } });
                    }}
                    className="flex w-full items-center gap-4 rounded-2xl p-3 text-left hover:bg-muted"
                  >
                    <img src={p.image} alt="" className="h-14 w-12 rounded-xl object-cover" />
                    <span className="flex-1">
                      <span className="block font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.category} · {money(p.price)}
                      </span>
                    </span>
                  </button>
                ))
              ) : (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Type to see matching pieces.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div
        className={`fixed inset-0 z-40 bg-foreground/40 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-card transition-all duration-500 ${open ? "translate-x-0 shadow-2xl" : "translate-x-full invisible"}`}
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <h2 className="font-display text-3xl">Your bag</h2>
          <button onClick={() => setOpen(false)} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {lines.length === 0 && <p className="text-muted-foreground">Your bag is empty.</p>}
          {lines.map((l) => (
            <div key={`${l.id}-${l.variantId ?? "default"}`} className="flex gap-4">
              <img
                src={l.product.image}
                alt={l.product.name}
                className="h-24 w-20 rounded-xl object-cover"
              />
              <div className="flex-1">
                <p className="font-medium">{l.product.name}</p>
                {l.variantLabel && (
                  <p className="text-xs text-muted-foreground">{l.variantLabel}</p>
                )}
                <p className="text-sm text-muted-foreground">{money(l.unitPrice)}</p>
                <div className="mt-2 inline-flex items-center gap-3 rounded-full border border-border px-3 py-1">
                  <button aria-label="Less" onClick={() => setQty(l.id, l.qty - 1, l.variantId)}>
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-sm">{l.qty}</span>
                  <button aria-label="More" onClick={() => setQty(l.id, l.qty + 1, l.variantId)}>
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-5">
          <div className="mb-4 flex justify-between text-lg">
            <span>Subtotal</span>
            <span className="tabular font-semibold">{money(total)}</span>
          </div>
          <button
            disabled={!lines.length}
            onClick={() => {
              setOpen(false);
              navigate({ to: "/checkout" });
            }}
            className="w-full rounded-full bg-accent py-4 font-medium text-accent-foreground disabled:opacity-40"
          >
            Checkout
          </button>
        </div>
      </aside>
    </div>
  );
}
