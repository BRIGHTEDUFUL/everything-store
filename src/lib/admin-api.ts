import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference as ref } from "convex/server";
import { CONVEX_URL } from "./products-store";

const client = new ConvexHttpClient(CONVEX_URL);
/* eslint-disable @typescript-eslint/no-explicit-any */
export const q = (name: string, args: any) => client.query(ref<"query", any, any>(name), args);
export const m = (name: string, args: any) => client.mutation(ref<"mutation", any, any>(name), args);

export type AdminProduct = { _id?: string; slug: string; name: string; category: string; price: number; image: string; blurb: string; stock: number; sku?: string; cost?: number; lowStock?: number; active: boolean };
export type Movement = { _id: string; name: string; change: number; after: number; reason: string; at: number };
export type Settings = { storeName: string; banner: string; freeShipping: number; lowStockDefault: number; open: boolean };

export async function uploadPhoto(key: string, file: File): Promise<string> {
  const url: string = await m("admin:uploadUrl", { key });
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  const { storageId } = await res.json();
  return m("admin:fileUrl", { key, storageId });
}
