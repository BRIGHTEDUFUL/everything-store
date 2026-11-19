import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingBag, X, Minus, Plus, Heart } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";
import type { ReactNode } from "react";
import { useCart } from "@/lib/cart";
import { money } from "@/lib/products";
import { useEffect, useState } from "react";
import { m, q } from "@/lib/admin-api";

export function Shell({ children }: { children: ReactNode }) {
  const { ids } = useWishlist();
  const navigate = useNavigate();
  const [banner, setBanner] = useState("Free shipping over GH₵500 · 30-day returns");
  const [email, setEmail] = useState("");
  const [joined, setJoined] = useState(false);
  useEffect(() => { q("settings:get", {}).then((r) => { if (r) setBanner(r.open ? r.banner : "The shop is closed right now"); }).catch(() => {}); }, []);
  const { count, open, setOpen, lines, setQty, total } = useCart();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="bg-primary py-2 text-center text-xs tracking-widest text-primary-foreground uppercase">{banner}</div>
      <header className="sticky top-0 z-30 border-b border-border bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <Link to="/" className="font-display text-3xl italic">Everyday<span className="text-accent">.</span></Link>
          <nav className="hidden gap-8 text-sm md:flex"><a href="/#shop" className="hover:text-accent">Shop</a><a href="/#categories" className="hover:text-accent">Categories</a><a href="/#story" className="hover:text-accent">Story</a></nav>
          <div className="flex items-center gap-2">
          <Link to="/wishlist" aria-label="Wishlist" className="relative grid h-10 w-10 place-items-center rounded-full border border-border transition hover:border-primary"><Heart className="h-4 w-4" />{ids.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs text-accent-foreground">{ids.length}</span>}</Link>
          <button onClick={() => setOpen(true)} aria-label="Open bag" className="relative flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground transition hover:scale-105">
            <ShoppingBag className="h-4 w-4" /> Bag
            {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs text-accent-foreground">{count}</span>}
          </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-24 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 md:grid-cols-3">
          <div><p className="font-display text-5xl italic">Everyday<span className="text-accent">.</span></p><p className="mt-3 text-sm text-primary-foreground/90">Good things, for every part of life.</p></div>
          <div className="text-sm text-primary-foreground/95 space-y-2">
            <Link to="/shipping" className="block hover:text-accent">Shipping & returns</Link>
            <Link to="/contact" className="block hover:text-accent">Contact</Link>
            <Link to="/faq" className="block hover:text-accent">FAQ</Link>
          </div>
          <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (!email.trim()) return; try { await m("leads:subscribe", { email }); setJoined(true); } catch { /* ignore */ } }}>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Your email" className="flex-1 rounded-full bg-primary-foreground/10 px-4 py-3 text-sm outline-none placeholder:text-primary-foreground/80" />
            <button className="rounded-full bg-accent px-5 text-sm text-accent-foreground">{joined ? "Joined ✓" : "Join"}</button>
          </form>
        </div>
      </footer>
      <div className={`fixed inset-0 z-40 bg-foreground/40 transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} onClick={() => setOpen(false)} />
      <aside className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-card transition-all duration-500 ${open ? "translate-x-0 shadow-2xl" : "translate-x-full invisible"}`}>
        <div className="flex items-center justify-between border-b border-border p-5"><h2 className="font-display text-3xl">Your bag</h2><button onClick={() => setOpen(false)} aria-label="Close"><X /></button></div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {lines.length === 0 && <p className="text-muted-foreground">Your bag is empty.</p>}
          {lines.map((l) => (
            <div key={l.id} className="flex gap-4">
              <img src={l.product.image} alt={l.product.name} className="h-24 w-20 rounded-xl object-cover" />
              <div className="flex-1"><p className="font-medium">{l.product.name}</p><p className="text-sm text-muted-foreground">{money(l.product.price)}</p>
                <div className="mt-2 inline-flex items-center gap-3 rounded-full border border-border px-3 py-1"><button aria-label="Less" onClick={() => setQty(l.id, l.qty - 1)}><Minus className="h-3 w-3" /></button><span className="text-sm">{l.qty}</span><button aria-label="More" onClick={() => setQty(l.id, l.qty + 1)}><Plus className="h-3 w-3" /></button></div>
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-5"><div className="mb-4 flex justify-between text-lg"><span>Subtotal</span><span className="font-semibold">{money(total)}</span></div><button disabled={!lines.length} onClick={() => { setOpen(false); navigate({ to: "/checkout" }); }} className="w-full rounded-full bg-accent py-4 font-medium text-accent-foreground disabled:opacity-40">Checkout</button></div>
      </aside>
    </div>
  );
}
