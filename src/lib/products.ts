import headphones from "@/assets/p-headphones.jpg";
import vase from "@/assets/p-vase.jpg";
import sneaker from "@/assets/p-sneaker.jpg";
import serum from "@/assets/p-serum.jpg";

export type Product = { id: string; name: string; category: string; price: number; image: string; tone: string; blurb: string };

export const products: Product[] = [
  { id: "halo-headphones", name: "Halo Wireless Headphones", category: "Tech", price: 249, image: headphones, tone: "bg-tone-sage", blurb: "Plush over-ear comfort, 40-hour battery and studio-grade sound in a soft matte shell." },
  { id: "terra-vase", name: "Terra Clay Vase", category: "Home", price: 68, image: vase, tone: "bg-tone-sand", blurb: "Hand-thrown terracotta with ribbed detailing. Each piece is one of a kind." },
  { id: "drift-runner", name: "Drift Runner Sneaker", category: "Fashion", price: 135, image: sneaker, tone: "bg-tone-sky", blurb: "Sculpted cushioned sole, breathable mesh and a hit of tangerine." },
  { id: "glow-serum", name: "Brightening Serum", category: "Beauty", price: 42, image: serum, tone: "bg-tone-blush", blurb: "Vitamin C and niacinamide for radiant, even-toned skin. 30 ml." },
];
export const categories = ["All", "Tech", "Home", "Fashion", "Beauty"];
export const money = (n: number) => `$${n.toFixed(2)}`;
