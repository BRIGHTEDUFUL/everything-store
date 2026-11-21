import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { Product, Variant } from "./products";
import { variantPrice, variantStock } from "./products";
import { useProducts } from "./products-store";
import { api, m } from "./admin-api";

function getSessionId(): string {
  let s = localStorage.getItem("cart-session");
  if (!s) {
    s = `cs_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem("cart-session", s);
  }
  return s;
}

type Line = { id: string; qty: number; variantId?: string | undefined; variantLabel?: string | undefined };
type FullLine = Line & { product: Product; unitPrice: number };
type Ctx = {
  lines: FullLine[];
  add: (id: string, qty?: number, variant?: Variant) => void;
  setQty: (id: string, q: number, variantId?: string) => void;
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

  const keyOf = (id: string, variantId?: string) => variantId ? `${id}::${variantId}` : id;

  const capFor = (id: string, variantId?: string) => {
    const p = products.find((x) => x.id === id);
    const variant = variantId ? p?.variants?.find((v) => v.label === variantId) : undefined;
    return variantStock(p ?? ({ price: 0 } as Product), variant);
  };

  const add = (id: string, qty = 1, variant?: Variant) => {
    const product = products.find((p) => p.id === id);
    const variantId = variant?.label;
    const current = lines.find((x) => keyOf(x.id, x.variantId) === keyOf(id, variantId))?.qty ?? 0;
    const next = current + qty;
    if (next > capFor(id, variantId)) {
      toast.error(`Only ${capFor(id, variantId)} left of ${product?.name ?? "this item"}`);
      return;
    }
    setLines((l) => {
      const existing = l.find((x) => keyOf(x.id, x.variantId) === keyOf(id, variantId));
      return existing
        ? l.map((x) => (x === existing ? { ...x, qty: x.qty + qty } : x))
        : [...l, { id, qty, variantId, variantLabel: variant?.label }];
    });
    try {
      const sessionId = getSessionId();
      void m(api.reservations.reserve, {
        sessionId,
        productSlug: id,
        variantLabel: variantId,
        qty: next,
      }).catch(() => {});
    } catch {}
    if (product) toast.success(`${product.name}${variant ? ` · ${variant.label}` : ""} added to your bag`);
    setOpen(true);
  };

  const setQty = (id: string, q: number, variantId?: string) => {
    try {
      const sessionId = getSessionId();
      void m(api.reservations.reserve, {
        sessionId,
        productSlug: id,
        variantLabel: variantId,
        qty: Math.max(0, Math.min(q, capFor(id, variantId))),
      }).catch(() => {});
    } catch {}
    setLines((l) =>
      l.flatMap((x) => {
        if (keyOf(x.id, x.variantId) !== keyOf(id, variantId)) return [x];
        if (q <= 0) return [];
        return [{ ...x, qty: Math.min(q, capFor(id, variantId)) }];
      })
    );
  };

  const clear = () => {
    try {
      const sessionId = getSessionId();
      void m(api.reservations.release, { sessionId }).catch(() => {});
    } catch {}
    setLines([]);
  };

  const full: FullLine[] = lines.flatMap((l) => {
    const product = products.find((p) => p.id === l.id);
    if (!product) return [];
    const variant = l.variantId ? product.variants?.find((v) => v.label === l.variantId) : undefined;
    return [{ ...l, product, unitPrice: variantPrice(product, variant) }];
  });
  const count = full.reduce((a, l) => a + l.qty, 0);
  const total = full.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  return (
    <CartCtx.Provider value={{ lines: full, add, setQty, clear, count, total, open, setOpen }}>
      {children}
    </CartCtx.Provider>
  );
}
export const useCart = () => { const c = useContext(CartCtx); if (!c) throw new Error("no cart"); return c; };
