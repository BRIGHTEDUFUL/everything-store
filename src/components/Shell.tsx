import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBag, X, Minus, Plus, Heart, Search, UserCircle, Menu, ChevronDown, Home, Compass } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";
import type { ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { money } from "@/lib/products";
import { useEffect, useRef, useState } from "react";
import { api, m, q } from "@/lib/admin-api";
import { useCategories } from "@/lib/categories-store";
import { useCurrency } from "@/lib/currency-context";
import { useProducts } from "@/lib/products-store";
import { useCustomerAuth } from "@/lib/customer-auth";
import { BrandLogo } from "@/components/BrandLogo";

function cleanWhatsAppUrl(raw: string) {
  const digits = raw.replace(/[^0-9]/g, "");
  const normalized = digits.startsWith("0") ? `233${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized || "233553439161"}`;
}

function normalizeSocialUrl(raw?: string): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export function Shell({ children }: { children: ReactNode }) {
  useCurrency();
  const { ids } = useWishlist();
  const { customer } = useCustomerAuth();
  const navigate = useNavigate();
  const categories = useCategories();
  const products = useProducts();
  const [banner, setBanner] = useState("Free shipping over GH₵500 · 30-day returns");
  const [whatsapp, setWhatsapp] = useState(import.meta.env['VITE_WHATSAPP_NUMBER'] || "+233553439161");
  const [socials, setSocials] = useState<{
    instagram?: string;
    tiktok?: string;
    facebook?: string;
    twitter?: string;
    youtube?: string;
  }>({});
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const menuTimerRef = useRef<NodeJS.Timeout | null>(null);

  const openCategoriesMenu = () => {
    if (menuTimerRef.current) clearTimeout(menuTimerRef.current);
    setMenuOpen(true);
  };

  const closeCategoriesMenu = (delay = 200) => {
    if (menuTimerRef.current) clearTimeout(menuTimerRef.current);
    menuTimerRef.current = setTimeout(() => {
      setMenuOpen(false);
    }, delay);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("#categories-dropdown-menu") && !target.closest("#categories-nav-trigger")) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);
  useEffect(() => {
    q(api.settings.get, {})
      .then((r) => {
        if (r) {
          setBanner(r.open ? r.announcement || r.banner : "The shop is closed right now");
          if (r.whatsapp !== undefined) setWhatsapp(r.whatsapp);
          setSocials({
            instagram: r.instagram,
            tiktok: r.tiktok,
            facebook: r.facebook,
            twitter: r.twitter,
            youtube: r.youtube,
          });
        }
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
          <BrandLogo size="sm" to="/" />
          <nav className="hidden items-center gap-8 text-sm md:flex">
            <Link to="/shop" className="hover:text-accent">
              Shop
            </Link>
            <div
              id="categories-nav-trigger"
              className="relative py-2"
              onMouseEnter={openCategoriesMenu}
              onMouseLeave={() => closeCategoriesMenu(200)}
            >
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-1 hover:text-accent"
                aria-expanded={menuOpen}
              >
                Categories
                <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${menuOpen ? "rotate-180" : ""}`} />
              </button>
            </div>
            <a href="/#story" className="hover:text-accent">
              Story
            </a>
          </nav>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="grid h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary"
            >
              <Search className="h-4 w-4" />
            </button>
            <Link
              to={customer ? "/account" : "/login"}
              aria-label={customer ? "My account" : "Sign in"}
              className="hidden h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary sm:grid"
            >
              <UserCircle className="h-4 w-4" />
            </Link>
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative hidden h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary sm:grid"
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
              className="relative flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-sm text-primary-foreground transition hover:scale-105 sm:px-4"
            >
              <ShoppingBag className="h-4 w-4" /> <span className="hidden xs:inline">Bag</span>
              {count > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs text-accent-foreground font-semibold">
                  {count}
                </span>
              )}
            </button>
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="grid h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
        {menuOpen && (
          <div
            id="categories-dropdown-menu"
            onMouseEnter={openCategoriesMenu}
            onMouseLeave={() => closeCategoriesMenu(200)}
            className="absolute inset-x-0 top-full hidden border-b border-border bg-card shadow-2xl md:block"
          >
            <div className="mx-auto max-w-6xl px-6 py-8">
              <div className="mb-5 flex items-center justify-between border-b border-border pb-3">
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Explore by Category
                </span>
                <Link
                  to="/shop"
                  onClick={() => setMenuOpen(false)}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  View All Products →
                </Link>
              </div>
              <div className="grid max-h-[70vh] grid-cols-4 gap-x-8 gap-y-6 overflow-y-auto pr-2">
                {categories
                  .filter((c) => !c.parentId)
                  .map((c) => {
                    const subs = categories.filter((s) => s.parentId === c._id);
                    return (
                      <div key={c._id} className="space-y-1.5">
                        <Link
                          to="/category/$slug"
                          params={{ slug: c.slug }}
                          onClick={() => setMenuOpen(false)}
                          className="font-display text-lg font-medium text-foreground transition-colors hover:text-accent"
                        >
                          {c.name}
                        </Link>
                        {subs.length > 0 && (
                          <div className="flex flex-wrap gap-x-2 gap-y-1">
                            {subs.map((s) => (
                              <Link
                                key={s._id}
                                to="/category/$slug"
                                params={{ slug: s.slug }}
                                onClick={() => setMenuOpen(false)}
                                className="text-xs text-muted-foreground transition-colors hover:text-accent"
                              >
                                {s.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="pb-16 md:pb-0">{children}</main>

      <footer className="mt-24 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-4">
          <div>
            <BrandLogo size="lg" light to="/" />
            <p className="mt-4 text-sm text-primary-foreground/90">
              Curated with heart · Good things for every part of life.
            </p>
          </div>
          <div className="text-sm text-primary-foreground/95 space-y-2">
            <Link to="/shop" className="block hover:text-accent">
              Shop all
            </Link>
            <Link to="/track" className="block hover:text-accent">
              Track order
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
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wider uppercase opacity-80">Newsletter</p>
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
            {(whatsapp.trim() ||
              normalizeSocialUrl(socials.instagram) ||
              normalizeSocialUrl(socials.tiktok) ||
              normalizeSocialUrl(socials.facebook) ||
              normalizeSocialUrl(socials.twitter) ||
              normalizeSocialUrl(socials.youtube)) && (
              <div className="pt-2">
                <p className="text-xs font-semibold tracking-wider uppercase opacity-80 mb-2">Connect with us</p>
                <div className="flex flex-wrap items-center gap-3">
                  {whatsapp.trim() && (
                    <a
                      href={cleanWhatsAppUrl(whatsapp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-[#25D366] hover:text-white"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                    </a>
                  )}
                  {normalizeSocialUrl(socials.instagram) && (
                    <a
                      href={normalizeSocialUrl(socials.instagram)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                      </svg>
                    </a>
                  )}
                  {normalizeSocialUrl(socials.tiktok) && (
                    <a
                      href={normalizeSocialUrl(socials.tiktok)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="TikTok"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.29 0 .58.04.86.11V9.32a6.34 6.34 0 0 0-.86-.06 6.34 6.34 0 1 0 6.34 6.34V8.71a8.22 8.22 0 0 0 4.81 1.54V6.78a4.84 4.84 0 0 1-1.04-.09z"/>
                      </svg>
                    </a>
                  )}
                  {normalizeSocialUrl(socials.facebook) && (
                    <a
                      href={normalizeSocialUrl(socials.facebook)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </a>
                  )}
                  {normalizeSocialUrl(socials.twitter) && (
                    <a
                      href={normalizeSocialUrl(socials.twitter)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="X (Twitter)"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                    </a>
                  )}
                  {normalizeSocialUrl(socials.youtube) && (
                    <a
                      href={normalizeSocialUrl(socials.youtube)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="YouTube"
                      className="grid h-9 w-9 place-items-center rounded-full bg-primary-foreground/15 text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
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
        className={`fixed right-0 top-0 z-50 flex h-[100dvh] w-full max-w-md flex-col bg-card transition-all duration-500 ${open ? "translate-x-0 shadow-2xl" : "translate-x-full invisible"}`}
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <h2 className="font-display text-3xl">Your bag</h2>
          <button onClick={() => setOpen(false)} aria-label="Close">
            <X />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {lines.length > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-accent/15 px-3 py-2 text-xs text-accent">
              <span>⚡</span>
              <span>Stock is reserved for 15 minutes while in your bag.</span>
            </div>
          )}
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
        <div
          className="border-t border-border p-5"
          style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
        >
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

      {/* Mobile navigation drawer */}
      <div
        className={`fixed inset-0 z-40 bg-foreground/40 transition-opacity md:hidden ${
          mobileMenuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setMobileMenuOpen(false)}
      />
      <aside
        className={`fixed left-0 top-0 z-50 flex h-[100dvh] w-4/5 max-w-sm flex-col bg-card transition-all duration-300 md:hidden ${
          mobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full invisible"
        }`}
        style={{
          paddingTop: "max(0rem, env(safe-area-inset-top))",
          paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
        }}
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <div onClick={() => setMobileMenuOpen(false)}>
            <BrandLogo size="sm" to="/" />
          </div>
          <button onClick={() => setMobileMenuOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          <Link
            to="/shop"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            Shop All
          </Link>
          <Link
            to="/track"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            Track Order
          </Link>
          <Link
            to={customer ? "/account" : "/login"}
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            {customer ? "My Account" : "Sign In / Register"}
          </Link>
          <Link
            to="/wishlist"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            Saved Items ({ids.length})
          </Link>
          <Link
            to="/shipping"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            Shipping & Returns
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            Contact Support
          </Link>
          <Link
            to="/faq"
            onClick={() => setMobileMenuOpen(false)}
            className="block rounded-xl px-4 py-3 text-lg font-medium hover:bg-muted"
          >
            FAQ
          </Link>

          <div className="border-t border-border pt-4 mt-4">
            <div className="flex items-center justify-between px-4 mb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Browse Categories
              </p>
              <Link
                to="/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs text-accent hover:underline"
              >
                All pieces →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 px-3 pb-6">
              {categories
                .filter((c) => !c.parentId)
                .map((c) => (
                  <Link
                    key={c._id}
                    to="/category/$slug"
                    params={{ slug: c.slug }}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between rounded-xl border border-border bg-card/60 px-3.5 py-2.5 text-sm font-medium transition hover:border-primary hover:bg-muted"
                  >
                    <span>{c.name}</span>
                    <span className="text-xs text-muted-foreground">→</span>
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Floating WhatsApp button */}
      {whatsapp.trim() ? (
        <a
          href={cleanWhatsAppUrl(whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl transition-all duration-300 hover:scale-110 active:scale-95 md:bottom-6 md:right-6 md:h-14 md:w-14"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6 md:h-7 md:w-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        </a>
      ) : null}

      {/* Modern App-Style Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-border bg-background/95 px-2 py-2 backdrop-blur-lg md:hidden"
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        <Link
          to="/"
          className="flex min-w-14 flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground active:scale-95 [&.active]:text-accent"
        >
          <Home className="h-5 w-5" />
          <span>Home</span>
        </Link>
        <Link
          to="/shop"
          className="flex min-w-14 flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground active:scale-95 [&.active]:text-accent"
        >
          <Compass className="h-5 w-5" />
          <span>Shop</span>
        </Link>
        <button
          onClick={() => setSearchOpen(true)}
          className="flex min-w-14 flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground active:scale-95"
        >
          <Search className="h-5 w-5" />
          <span>Search</span>
        </button>
        <Link
          to="/wishlist"
          className="relative flex min-w-14 flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground active:scale-95 [&.active]:text-accent"
        >
          <Heart className="h-5 w-5" />
          <span>Saved</span>
          {ids.length > 0 && (
            <span className="absolute right-2 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
              {ids.length}
            </span>
          )}
        </Link>
        <button
          onClick={() => setOpen(true)}
          className="relative flex min-w-14 flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] font-medium text-muted-foreground transition hover:text-foreground active:scale-95"
        >
          <ShoppingBag className="h-5 w-5" />
          <span>Bag</span>
          {count > 0 && (
            <span className="absolute right-2 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
              {count}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
}
