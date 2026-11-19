import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Product } from "./products";
import { useProducts } from "./products-store";

type Line = { id: string; qty: number };
type Ctx = {
  lines: (Line & { product: Product })[];
  add: (id: string, qty?: number) => void;
  setQty: (id: string, q: number) => void;
  clear: () => void;
  count: number;
  total: number;
  open: boolean;
  setOpen: (o: boolean) => void;
};
const CartCtx = createContext<Ctx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [open, setOpen] = useState(false);
  const products = useProducts();
  useEffect(() => { const s = localStorage.getItem("cart"); if (s) setLines(JSON.parse(s)); }, []);
  useEffect(() => { localStorage.setItem("cart", JSON.stringify(lines)); }, [lines]);

  const capFor = (id: string) => products.find((p) => p.id === id)?.stock ?? Infinity;

  const add = (id: string, qty = 1) => {
    const product = products.find((p) => p.id === id);
    const next = (lines.find((x) => x.id === id)?.qty ?? 0) + qty;
    if (next > capFor(id)) {
      toast.error(`Only ${product?.stock ?? 0} left of ${product?.name ?? "this item"}`);
      return;
    }
    setLines((l) => {
      const existing = l.find((x) => x.id === id);
      return existing
        ? l.map((x) => (x.id === id ? { ...x, qty: x.qty + qty } : x))
        : [...l, { id, qty }];
    });
    if (product) toast.success(`${product.name} added to your bag`);
    setOpen(true);
  };
  const setQty = (id: string, q: number) =>
    setLines((l) =>
      q <= 0
        ? l.filter((x) => x.id !== id)
        : l.map((x) => (x.id === id ? { ...x, qty: Math.min(q, capFor(id)) } : x))
    );
  const clear = () => setLines([]);

  const full = lines.map((l) => ({ ...l, product: products.find((p) => p.id === l.id)! })).filter((l) => l.product);
  const count = full.reduce((a, l) => a + l.qty, 0);
  const total = full.reduce((a, l) => a + l.qty * l.product.price, 0);
  return (
    <CartCtx.Provider value={{ lines: full, add, setQty, clear, count, total, open, setOpen }}>
      {children}
    </CartCtx.Provider>
  );
}
export const useCart = () => { const c = useContext(CartCtx); if (!c) throw new Error("no cart"); return c; };
