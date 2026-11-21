import pets from "@/assets/categories/pets.webp.asset.json";
import stationery from "@/assets/categories/stationery.webp.asset.json";
import sports from "@/assets/categories/sports.webp.asset.json";
import garden from "@/assets/categories/garden.webp.asset.json";
import books from "@/assets/categories/books.webp.asset.json";
import audio from "@/assets/categories/audio.webp.asset.json";
import fragrance from "@/assets/categories/fragrance.webp.asset.json";
import gifts from "@/assets/categories/gifts.webp.asset.json";
import accessories from "@/assets/categories/accessories.webp.asset.json";
import decor from "@/assets/categories/decor.webp.asset.json";
import lighting from "@/assets/categories/lighting.webp.asset.json";
import shoes from "@/assets/categories/shoes.webp.asset.json";
import bags from "@/assets/categories/bags.webp.asset.json";
import skincare from "@/assets/categories/skincare.webp.asset.json";
import cookware from "@/assets/categories/cookware.webp.asset.json";
import camping from "@/assets/categories/camping.webp.asset.json";
import toys from "@/assets/toy.webp.asset.json";
import yoga from "@/assets/yoga.webp.asset.json";

export const categoryImages: Record<string, string> = {
  pets: pets.url,
  stationery: stationery.url,
  sports: sports.url,
  garden: garden.url,
  books: books.url,
  audio: audio.url,
  fragrance: fragrance.url,
  gifts: gifts.url,
  accessories: accessories.url,
  decor: decor.url,
  lighting: lighting.url,
  shoes: shoes.url,
  bags: bags.url,
  skincare: skincare.url,
  cookware: cookware.url,
  camping: camping.url,
  toys: toys.url,
  yoga: yoga.url,
};

export const productImages: Record<string, string> = {
  "cloud-pet-bed": pets.url,
  "studio-notebook": stationery.url,
  "court-tennis-racket": sports.url,
  "little-monstera": garden.url,
  "design-library": books.url,
  "everyday-watch": accessories.url,
  "amber-evening-oil": fragrance.url,
  "gift-edit-box": gifts.url,
};

// Presentation-only fallbacks never override a category's existing photo.
export function categoryPhoto(category: { image?: string | undefined; slug: string }) {
  return category.image || categoryImages[category.slug];
}

export function resolveProductImage(p: {
  image?: string | undefined;
  category?: string | undefined;
  slug?: string | undefined;
  id?: string | undefined;
}): string {
  const slug = (p.slug ?? p.id ?? "").toLowerCase().trim();
  if (productImages[slug]) return productImages[slug];
  if (p.image && !p.image.startsWith("data:image/svg")) return p.image;
  const cat = (p.category ?? "").toLowerCase().trim();
  if (categoryImages[cat]) return categoryImages[cat];
  return p.image || "";
}