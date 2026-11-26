/* eslint-disable @typescript-eslint/no-explicit-any */
import { ConvexHttpClient } from "convex/browser";
import type { FunctionReference, FunctionReturnType, OptionalRestArgs } from "convex/server";
import { api } from "../../convex/_generated/api";
import { CONVEX_URL } from "./products-store";

// Re-export the generated `api` so admin code has a single import for both the
// typed call helpers below and the function references they accept.
export { api };

const client = new ConvexHttpClient(CONVEX_URL);

// The ConvexHttpClient call signatures are generic rest-tuple types; going
// through a narrow raw form keeps the helpers' own inference intact.
// Important: methods must remain bound to `client` so `this.enqueueMutation` works.
type RawCall = (fn: unknown, args?: Record<string, unknown>) => Promise<unknown>;
const rawQuery: RawCall = (fn, args) => client.query(fn as any, args as any);
const rawMutation: RawCall = (fn, args) => client.mutation(fn as any, args as any);
const rawAction: RawCall = (fn, args) => client.action(fn as any, args as any);

/**
 * Typed query — the argument object and the return type both come from the
 * `api.*` reference passed as the first argument, so call sites read like
 * `q(api.products.list, {})` instead of `q("products:list", {})`.
 */
export const q = <Fn extends FunctionReference<"query", "public", any, any>>(
  fn: Fn,
  ...args: OptionalRestArgs<Fn>
): Promise<FunctionReturnType<Fn>> =>
  rawQuery(fn, args[0] as Record<string, unknown> | undefined) as Promise<FunctionReturnType<Fn>>;

/** Typed mutation — same contract as {@link q} for `client.mutation`. */
export const m = <Fn extends FunctionReference<"mutation", "public", any, any>>(
  fn: Fn,
  ...args: OptionalRestArgs<Fn>
): Promise<FunctionReturnType<Fn>> =>
  rawMutation(fn, args[0] as Record<string, unknown> | undefined) as Promise<
    FunctionReturnType<Fn>
  >;

/**
 * Actions stay string-based for now (the paystack action call sites pass
 * strings by design); convert them to `api.paystack.*` in a later pass.
 */
export const act = (name: string, args: Record<string, unknown>): Promise<any> =>
  rawAction(name, args);

/** The argument object type of a generated function reference (for casting dynamic payloads). */
export type ArgsOf<F> = F extends FunctionReference<any, any, infer A, any> ? A : never;

export type AdminProduct = {
  _id?: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
  blurb: string;
  stock: number;
  sku?: string;
  cost?: number;
  lowStock?: number;
  active: boolean;
};
export type Movement = {
  _id: string;
  name: string;
  change: number;
  after: number;
  reason: string;
  at: number;
};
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
  whatsapp?: string;
  bankDetails?: string;
  codNote?: string;
  logo?: string;
  announcement?: string;
  taxRate?: number;
  maintenanceMode?: boolean;
  instagram?: string;
  tiktok?: string;
  facebook?: string;
  twitter?: string;
  youtube?: string;
};
export type Lead = {
  _id: string;
  type: "newsletter" | "contact";
  email: string;
  name?: string;
  message?: string;
  createdAt: number;
};
export type PaymentMethod =
  "paystack" | "mtn-momo" | "telecel-cash" | "airteltigo-money" | "cod" | "bank";
export type Order = {
  _id: string;
  reference: string;
  items: { slug: string; name: string; unitPrice: number; qty: number; image: string; variantLabel?: string }[];
  subtotal: number;
  shipping: number;
  discount?: number;
  tax?: number;
  total: number;
  currency: string;
  amountInSubunits: number;
  paymentMethod: PaymentMethod;
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  fulfillmentStatus: "processing" | "shipped" | "delivered" | "cancelled";
  customer: {
    email: string;
    name: string;
    phone: string;
    address: string;
    city: string;
    note?: string;
  };
  paidAt?: number;
  createdAt: number;
};

/* ---------- procurement, notes, audit and analytics (new backend modules) ---------- */

export type Supplier = {
  _id: string;
  _creationTime: number;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
  notes?: string;
  active: boolean;
  createdAt: number;
  updatedAt: number;
};

export type PurchaseOrderStatus =
  "draft" | "ordered" | "partially_received" | "received" | "cancelled";

export type PurchaseOrder = {
  _id: string;
  _creationTime: number;
  reference: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  notes?: string;
  subtotal: number;
  expectedAt?: number;
  createdAt: number;
  updatedAt: number;
  receivedAt?: number;
};

export type PurchaseOrderItem = {
  _id: string;
  _creationTime: number;
  poId: string;
  productId: string;
  name: string;
  sku?: string;
  variantLabel?: string;
  qtyOrdered: number;
  qtyReceived: number;
  unitCost: number;
};

export type OrderNote = {
  _id: string;
  _creationTime: number;
  orderId: string;
  note: string;
  createdAt: number;
};

export type AuditEvent = {
  _id: string;
  _creationTime: number;
  actor: string;
  action: string;
  targetType?: string;
  targetId?: string;
  summary: string;
  detail?: string;
  at: number;
};

export type AnalyticsSummary = {
  revenue: number;
  orders: number;
  units: number;
  aov: number;
  refunds: number;
  refundsValue: number;
};

export type BestSeller = {
  slug: string;
  name: string;
  units: number;
  revenue: number;
};

export type DayPoint = {
  label: string;
  revenue: number;
  orders: number;
};

export type PaymentMix = {
  method: string;
  orders: number;
  revenue: number;
};

export async function uploadPhoto(key: string, file: File): Promise<string> {
  const url = await m(api.admin.uploadUrl, { key });
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": file.type },
    body: file,
  });
  const { storageId } = await res.json();
  // getUrl() can return null for a vanished blob; callers expect a string.
  return (await m(api.admin.fileUrl, { key, storageId })) as string;
}
