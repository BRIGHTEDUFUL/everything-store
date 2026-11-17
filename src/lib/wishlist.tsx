import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Ctx = { ids: string[]; toggle: (id: string) => void; has: (id: string) => boolean };
const W = createContext<Ctx | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => { try { setIds(JSON.parse(localStorage.getItem("wishlist") || "[]")); } catch {} }, []);
  const save = (n: string[]) => { setIds(n); localStorage.setItem("wishlist", JSON.stringify(n)); };
  return <W.Provider value={{ ids, has: (id) => ids.includes(id), toggle: (id) => save(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]) }}>{children}</W.Provider>;
}
export const useWishlist = () => { const c = useContext(W); if (!c) throw new Error("no wishlist"); return c; };
