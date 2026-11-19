/* eslint-disable @typescript-eslint/no-explicit-any */
import { ConvexHttpClient } from "convex/browser";
import { makeFunctionReference as ref } from "convex/server";
import { CONVEX_URL } from "./products-store";

const client = new ConvexHttpClient(CONVEX_URL);
export const q = (name: string, args: any) => client.query(ref<"query", any, any>(name), args);
export const m = (name: string, args: any) => client.mutation(ref<"mutation", any, any>(name), args);
export const act = (name: string, args: any) => client.action(ref<"action", any, any>(name), args);

export type AdminProduct = { _id?: string; slug: string; name: string; category: string; price: number; image: string; blurb: string; stock: number; sku?: string; cost?: number; lowStock?: number; active: boolean };
export type Movement = { _id: string; name: string; change: number; after: number; reason: string; at: number };
export type Settings = {
  storeName: string;
  banner: string;
  freeShipping: number;
  shippingFee?: number;
  lowStockDefault: number;
  open: boolean;
  momoMtn?: string;
  momoTelecel?: string;
  momoAirteltigo?: string;
  bankDetails?: string;
  codNote?: string;
  logo?: string;
  announcement?: string;
  taxRate?: number;
  maintenanceMode?: boolean;
};
export type Lead = {
  _id: string;
  type: "newsletter" | "contact";
  email: string;
  name?: string;
  message?: string;
  createdAt: number;
};
export type PaymentMethod = "paystack" | "mtn-momo" | "telecel-cash" | "airteltigo-money" | "cod" | "bank";
export type Order = {
  _id: string;
  reference: string;
  items: { slug: string; name: string; unitPrice: number; qty: number; image: string }[];
  subtotal: number;
  shipping: number;
  total: number;
  currency: "GHS";
  amountInSubunits: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "pending" | "paid" | "failed";
  fulfillmentStatus: "processing" | "shipped" | "delivered" | "cancelled";
  customer: { email: string; name: string; phone: string; address: string; city: string; note?: string };
  paidAt?: number;
  createdAt: number;
};

export async function uploadPhoto(key: string, file: File): Promise<string> {
  const url: string = await m("admin:uploadUrl", { key });
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  const { storageId } = await res.json();
  return m("admin:fileUrl", { key, storageId });
}
