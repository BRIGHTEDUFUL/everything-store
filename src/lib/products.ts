import headphones from "@/assets/p-headphones.jpg";
import vase from "@/assets/p-vase.jpg";
import sneaker from "@/assets/p-sneaker.jpg";
import serum from "@/assets/p-serum.jpg";
import bottle from "@/assets/p-bottle.jpg";
import coffee from "@/assets/p-coffee.jpg";
import toy from "@/assets/p-toy.jpg";
import yoga from "@/assets/p-yoga.jpg";

export type Variant = {
  label: string;
  sku?: string;
  priceDelta: number;
  stock: number;
  attributes?: { size?: string; colour?: string };
};
export type Product = {
  id: string;
  name: string;
  category: string;
  categoryId?: string | undefined;
  price: number;
  image: string;
  images?: string[] | undefined;
  tone: string;
  blurb: string;
  stock?: number | undefined;
  featured?: boolean | undefined;
  isNew?: boolean | undefined;
  compareAtPrice?: number | undefined;
  tags?: string[] | undefined;
  variants?: Variant[] | undefined;
};
export const variantPrice = (p: Product, variant?: Variant) => p.price + (variant?.priceDelta ?? 0);
export const variantStock = (p: Product, variant?: Variant) => variant ? variant.stock : (p.stock ?? 99);

// All prices are in Ghana Cedis (GHS). Paystack is charged in pesewas (cedis × 100).
export const products: Product[] = [
  { id: "halo-headphones", name: "Halo Wireless Headphones", category: "Tech", price: 2499, image: headphones, tone: "bg-tone-sage", blurb: "Plush over-ear comfort, 40-hour battery and studio-grade sound in a soft matte shell." },
  { id: "terra-vase", name: "Terra Clay Vase", category: "Home", price: 680, image: vase, tone: "bg-tone-sand", blurb: "Hand-thrown terracotta with ribbed detailing. Each piece is one of a kind." },
  { id: "drift-runner", name: "Drift Runner Sneaker", category: "Fashion", price: 1350, image: sneaker, tone: "bg-tone-sky", blurb: "Sculpted cushioned sole, breathable mesh and a hit of tangerine." },
  { id: "glow-serum", name: "Brightening Serum", category: "Beauty", price: 420, image: serum, tone: "bg-tone-blush", blurb: "Vitamin C and niacinamide for radiant, even-toned skin. 30 ml." },
  { id: "trail-bottle", name: "Trail Insulated Bottle", category: "Outdoor", price: 380, image: bottle, tone: "bg-tone-sage", blurb: "Keeps drinks cold for 24 hours or hot for 12. Leak-proof, 1 litre." },
  { id: "slow-pour", name: "Slow Pour Coffee Set", category: "Kitchen", price: 740, image: coffee, tone: "bg-tone-sand", blurb: "Stoneware dripper and carafe for a calm, perfect morning cup." },
  { id: "rainbow-stacker", name: "Rainbow Wooden Stacker", category: "Kids", price: 320, image: toy, tone: "bg-tone-blush", blurb: "Six soft-painted beechwood arches for building, balancing and play." },
  { id: "cork-mat", name: "Cork Yoga Mat", category: "Wellness", price: 890, image: yoga, tone: "bg-tone-sky", blurb: "Natural cork grip that gets better with sweat. Carry strap included." },
];
export const categories = ["All", ...Array.from(new Set(products.map((p) => p.category)))];
export const money = (n: number) => `GH₵${n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const toSubunits = (n: number) => Math.round(n * 100);

export type Sort = "featured" | "low" | "high" | "name";
export function filterProducts(list: Product[], q: string, cat: string, sort: Sort) {
  const s = q.trim().toLowerCase();
  const out = list.filter((p) => (cat === "All" || p.category === cat) && (!s || `${p.name} ${p.category} ${p.blurb}`.toLowerCase().includes(s)));
  if (sort === "low") out.sort((a, b) => a.price - b.price);
  if (sort === "high") out.sort((a, b) => b.price - a.price);
  if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
