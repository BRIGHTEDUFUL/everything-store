import headphones from "@/assets/headphones.webp.asset.json";
import vase from "@/assets/vase.webp.asset.json";
import sneaker from "@/assets/sneaker.webp.asset.json";
import serum from "@/assets/serum.webp.asset.json";
import bottle from "@/assets/bottle.webp.asset.json";
import coffee from "@/assets/coffee.webp.asset.json";
import toy from "@/assets/toy.webp.asset.json";
import yoga from "@/assets/yoga.webp.asset.json";
import pets from "@/assets/categories/pets.webp.asset.json";
import stationery from "@/assets/categories/stationery.webp.asset.json";
import sports from "@/assets/categories/sports.webp.asset.json";
import garden from "@/assets/categories/garden.webp.asset.json";
import books from "@/assets/categories/books.webp.asset.json";
import accessories from "@/assets/categories/accessories.webp.asset.json";
import fragrance from "@/assets/categories/fragrance.webp.asset.json";
import gifts from "@/assets/categories/gifts.webp.asset.json";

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
  { id: "halo-headphones", name: "Halo Wireless Headphones", category: "Tech", price: 2499, image: headphones.url, tone: "bg-tone-sage", blurb: "Plush over-ear comfort, 40-hour battery and studio-grade sound in a soft matte shell." },
  { id: "terra-vase", name: "Terra Clay Vase", category: "Home", price: 680, image: vase.url, tone: "bg-tone-sand", blurb: "Hand-thrown terracotta with ribbed detailing. Each piece is one of a kind." },
  { id: "drift-runner", name: "Drift Runner Sneaker", category: "Fashion", price: 1350, image: sneaker.url, tone: "bg-tone-sky", blurb: "Sculpted cushioned sole, breathable mesh and a hit of tangerine." },
  { id: "glow-serum", name: "Brightening Serum", category: "Beauty", price: 420, image: serum.url, tone: "bg-tone-blush", blurb: "Vitamin C and niacinamide for radiant, even-toned skin. 30 ml." },
  { id: "trail-bottle", name: "Trail Insulated Bottle", category: "Outdoor", price: 380, image: bottle.url, tone: "bg-tone-sage", blurb: "Keeps drinks cold for 24 hours or hot for 12. Leak-proof, 1 litre." },
  { id: "slow-pour", name: "Slow Pour Coffee Set", category: "Kitchen", price: 740, image: coffee.url, tone: "bg-tone-sand", blurb: "Stoneware dripper and carafe for a calm, perfect morning cup." },
  { id: "rainbow-stacker", name: "Rainbow Wooden Stacker", category: "Kids", price: 320, image: toy.url, tone: "bg-tone-blush", blurb: "Six soft-painted beechwood arches for building, balancing and play." },
  { id: "cork-mat", name: "Cork Yoga Mat", category: "Wellness", price: 890, image: yoga.url, tone: "bg-tone-sky", blurb: "Natural cork grip that gets better with sweat. Carry strap included." },
  { id: "cloud-pet-bed", name: "Cloud Pet Bed", category: "Pets", price: 620, image: pets.url, tone: "bg-tone-sage", blurb: "A soft, rounded bed your pet will happily claim as their own." },
  { id: "studio-notebook", name: "Studio Notebook", category: "Stationery", price: 180, image: stationery.url, tone: "bg-tone-sand", blurb: "Lay-flat binding and fountain-pen friendly pages for daily thoughts." },
  { id: "court-tennis-racket", name: "Court Tennis Racket", category: "Sports", price: 1450, image: sports.url, tone: "bg-tone-sky", blurb: "Balanced graphite frame designed for effortless power and touch." },
  { id: "little-monstera", name: "Little Monstera Plant", category: "Garden", price: 240, image: garden.url, tone: "bg-tone-sage", blurb: "A healthy potted cutting with iconic split leaves, easy to tend." },
  { id: "design-library", name: "Design Library Set", category: "Books", price: 290, image: books.url, tone: "bg-tone-sand", blurb: "Three clothbound monographs exploring typography, space and form." },
  { id: "everyday-watch", name: "Everyday Watch", category: "Fashion", price: 890, image: accessories.url, tone: "bg-tone-blush", blurb: "A clean, quiet timepiece that goes with everything." },
  { id: "amber-evening-oil", name: "Amber Evening Oil", category: "Fragrance", price: 260, image: fragrance.url, tone: "bg-tone-sand", blurb: "Warm amber and soft resin for the end of the day." },
  { id: "gift-edit-box", name: "The Gift Edit", category: "Gifts", price: 450, image: gifts.url, tone: "bg-tone-blush", blurb: "A little box of good things, ready to give." },
];
export const categories = ["All", ...Array.from(new Set(products.map((p) => p.category)))];

export type MoneyOptions = {
  symbol?: string;
  decimals?: number;
  locale?: string;
};

let activeCurrency: Required<MoneyOptions> = {
  symbol: "GH₵",
  decimals: 2,
  locale: "en-GH",
};

export function setActiveCurrency(opts: Partial<MoneyOptions>) {
  activeCurrency = {
    symbol: opts.symbol ?? activeCurrency.symbol,
    decimals: opts.decimals ?? activeCurrency.decimals,
    locale: opts.locale ?? activeCurrency.locale,
  };
}

export const money = (n: number, opts?: MoneyOptions) => {
  const symbol = opts?.symbol ?? activeCurrency.symbol;
  const decimals = opts?.decimals ?? activeCurrency.decimals;
  const locale = opts?.locale ?? activeCurrency.locale;
  return `${symbol}${n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
};

export const toSubunits = (n: number, decimals = activeCurrency.decimals) =>
  Math.round(n * 10 ** decimals);

export type Sort = "featured" | "low" | "high" | "name";
export function filterProducts(list: Product[], q: string, cat: string, sort: Sort) {
  const s = q.trim().toLowerCase();
  const out = list.filter((p) => (cat === "All" || p.category === cat) && (!s || `${p.name} ${p.category} ${p.blurb}`.toLowerCase().includes(s)));
  if (sort === "low") out.sort((a, b) => a.price - b.price);
  if (sort === "high") out.sort((a, b) => b.price - a.price);
  if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}
