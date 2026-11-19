import { Link } from "@tanstack/react-router";
import { Plus, Heart } from "lucide-react";
import { useWishlist } from "@/lib/wishlist";
import { useCart } from "@/lib/cart";
import { money, type Product } from "@/lib/products";

export function ProductCard({ p }: { p: Product }) {
  const { add } = useCart();
  const w = useWishlist();
  const on = w.has(p.id);
  return (
    <div className="group relative">
      <Link to="/product/$id" params={{ id: p.id }} className={`relative block overflow-hidden rounded-3xl ${p.tone}`}>
        <img src={p.image} alt={p.name} width={768} height={960} loading="lazy" className="aspect-[4/5] w-full object-cover transition duration-700 ease-out group-hover:scale-[1.06]" />
        <span className="absolute left-4 top-4 rounded-full bg-background/85 px-3 py-1 text-xs backdrop-blur">{p.category}</span>
        <span className="absolute inset-x-0 bottom-0 flex translate-y-3 justify-center bg-gradient-to-t from-foreground/50 to-transparent pb-5 pt-12 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          <span className="rounded-full bg-background px-4 py-2 text-xs font-medium text-foreground shadow-soft">View piece</span>
        </span>
      </Link>
      <button onClick={() => w.toggle(p.id)} aria-label={on ? `Remove ${p.name} from wishlist` : `Save ${p.name}`} className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-background/80 backdrop-blur transition hover:scale-110"><Heart className={`h-4 w-4 ${on ? "fill-accent text-accent" : ""}`} /></button>
      <div className="mt-4 flex items-start justify-between gap-3">
        <div><p className="font-medium leading-snug">{p.name}</p><p className="tabular mt-1 text-sm text-muted-foreground">{money(p.price)}</p></div>
        {p.stock === 0 ? (
          <span className="rounded-full bg-muted px-3 py-2 text-xs">Sold out</span>
        ) : (
          <button onClick={() => add(p.id)} aria-label={`Add ${p.name}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft transition-all duration-300 hover:rotate-90 hover:scale-110 hover:bg-accent hover:text-accent-foreground"><Plus className="h-4 w-4" /></button>
        )}
      </div>
    </div>
  );
}
