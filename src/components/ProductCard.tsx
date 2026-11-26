import { Link } from "@tanstack/react-router";
import { Plus, Heart } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";
import { useCart } from "@/lib/cart";
import { money, type Product } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";

export function ProductCard({ p }: { p: Product }) {
  useCurrency();
  const { add } = useCart();
  const w = useWishlist();
  const on = w.has(p.id);
  return (
    <div className="group relative">
      <Link
        to="/product/$id"
        params={{ id: p.id }}
        className={`relative block overflow-hidden rounded-2xl sm:rounded-3xl ${p.tone} transition active:scale-[0.99]`}
      >
        <img
          src={p.image}
          alt={p.name}
          width={768}
          height={960}
          loading="lazy"
          className="aspect-[4/5] w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]"
        />
        <span className="absolute left-2.5 top-2.5 rounded-full bg-background/85 px-2.5 py-0.5 text-[11px] sm:left-4 sm:top-4 sm:px-3 sm:py-1 sm:text-xs backdrop-blur font-medium">
          {p.category}
        </span>
        <span className="absolute inset-x-0 bottom-0 flex translate-y-3 justify-center bg-gradient-to-t from-foreground/50 to-transparent pb-5 pt-12 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="rounded-full bg-background px-4 py-2 text-xs font-medium text-foreground shadow-soft">
            View piece
          </span>
        </span>
      </Link>
      <button
        onClick={() => w.toggle(p.id)}
        aria-label={on ? `Remove ${p.name} from wishlist` : `Save ${p.name}`}
        className="absolute right-2.5 top-2.5 grid h-9 w-9 sm:right-4 sm:top-4 sm:h-10 sm:w-10 place-items-center rounded-full bg-background/80 backdrop-blur transition hover:scale-110 active:scale-90"
      >
        <Heart className={`h-4 w-4 ${on ? "fill-accent text-accent" : ""}`} />
      </button>
      <div className="mt-3 flex items-start justify-between gap-2 sm:mt-4 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-sm sm:text-base leading-snug line-clamp-1 sm:line-clamp-none">{p.name}</p>
          <p className="tabular mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">{money(p.price)}</span>
            {p.compareAtPrice && <span className="text-[11px] sm:text-xs line-through">{money(p.compareAtPrice)}</span>}
          </p>
          {(p.isNew || p.featured || (p.stock !== undefined && p.stock <= 5)) && (
            <div className="mt-1.5 flex flex-wrap gap-1 sm:mt-2 sm:gap-1.5">
              {p.isNew && <span className="rounded-full bg-tone-sage/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">New</span>}
              {p.featured && <span className="rounded-full bg-tone-blush/50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Featured</span>}
              {p.stock !== undefined && p.stock > 0 && p.stock <= 5 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">Only {p.stock}</span>}
            </div>
          )}
        </div>
        {p.stock === 0 ? (
          <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] sm:px-3 sm:py-2 sm:text-xs">Sold out</span>
        ) : (
          <button
            onClick={() => add(p.id)}
            aria-label={`Add ${p.name}`}
            className="grid h-9 w-9 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-all duration-300 hover:rotate-90 hover:scale-110 active:scale-95 hover:bg-accent hover:text-accent-foreground"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
