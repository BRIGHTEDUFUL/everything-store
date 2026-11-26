/**
 * Shared types for the owner console.
 *
 * The Convex HTTP client is intentionally loosely typed, so these shapes mirror
 * the deployed backend validators in `convex/*.ts`. Every optional field is
 * written as `?: T | undefined` so spreading/updating state stays compatible
 * with `exactOptionalPropertyTypes`.
 */
import type { AuditEvent, PurchaseOrder, Supplier } from "@/lib/admin-api";
import type { Tone } from "./ui";

export type Variant = {
  label: string;
  sku?: string | undefined;
  priceDelta: number;
  stock: number;
  attributes?: { size?: string | undefined; colour?: string | undefined } | undefined;
};

export type AdminProductFull = {
  _id: string;
  _creationTime?: number | undefined;
  slug: string;
  name: string;
  category: string;
  categoryId?: string | undefined;
  price: number;
  image: string;
  images?: string[] | undefined;
  blurb: string;
  stock: number;
  sku?: string | undefined;
  cost?: number | undefined;
  lowStock?: number | undefined;
  reorderPoint?: number | undefined;
  active: boolean;
  featured?: boolean | undefined;
  isNew?: boolean | undefined;
  compareAtPrice?: number | undefined;
  tags?: string[] | undefined;
  variants?: Variant[] | undefined;
};

export type OrderItemFull = {
  slug: string;
  name: string;
  unitPrice: number;
  qty: number;
  image: string;
  variantId?: string | undefined;
  variantLabel?: string | undefined;
};

export type PaymentMethod =
  "paystack" | "mtn-momo" | "telecel-cash" | "airteltigo-money" | "cod" | "bank";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type FulfillmentStatus = "processing" | "shipped" | "delivered" | "cancelled";

export type OrderFull = {
  _id: string;
  _creationTime?: number | undefined;
  reference: string;
  customerId?: string | undefined;
  items: OrderItemFull[];
  subtotal: number;
  shipping: number;
  discount?: number | undefined;
  tax?: number | undefined;
  total: number;
  currency: string;
  amountInSubunits: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  fulfillmentStatus: FulfillmentStatus;
  customer: {
    email: string;
    name: string;
    phone: string;
    address: string;
    city: string;
    note?: string | undefined;
  };
  paidAt?: number | undefined;
  restocked?: boolean | undefined;
  createdAt: number;
};

export type LeadFull = {
  _id: string;
  type: "newsletter" | "contact";
  email: string;
  name?: string | undefined;
  message?: string | undefined;
  read?: boolean | undefined;
  createdAt: number;
};

export type CategoryFull = {
  _id: string;
  _creationTime?: number | undefined;
  name: string;
  slug: string;
  description?: string | undefined;
  image?: string | undefined;
  icon?: string | undefined;
  order: number;
  active: boolean;
  parentId?: string | undefined;
  productCount: number;
};

export type CustomerRole = "customer" | "staff" | "manager" | "admin";
export type CustomerStatus = "active" | "suspended";

export type CustomerFull = {
  _id: string;
  email: string;
  name: string;
  phone: string;
  address: string;
  city: string;
  note?: string | undefined;
  tags?: string[] | undefined;
  role?: CustomerRole | undefined;
  status?: CustomerStatus | undefined;
  hasPassword?: boolean | undefined;
  ordersCount: number;
  totalSpent: number;
  createdAt: number;
  updatedAt: number;
};

export type MovementFull = {
  _id: string;
  productId?: string | undefined;
  name: string;
  change: number;
  after: number;
  reason: string;
  at: number;
};

export type SettingsFull = {
  storeName: string;
  banner: string;
  freeShipping: number;
  shippingFee?: number | undefined;
  lowStockDefault: number;
  open: boolean;
  momoMtn?: string | undefined;
  momoTelecel?: string | undefined;
  momoAirteltigo?: string | undefined;
  whatsapp?: string | undefined;
  bankDetails?: string | undefined;
  codNote?: string | undefined;
  logo?: string | undefined;
  announcement?: string | undefined;
  taxRate?: number | undefined;
  maintenanceMode?: boolean | undefined;
  alertEmail?: string | undefined;
  instagram?: string | undefined;
  tiktok?: string | undefined;
  facebook?: string | undefined;
  twitter?: string | undefined;
  youtube?: string | undefined;
  currency?: string | undefined;
  currencySymbol?: string | undefined;
  currencyDecimals?: number | undefined;
};

export type AdminData = {
  products: AdminProductFull[];
  movements: MovementFull[];
  orders: OrderFull[];
  leads: LeadFull[];
  categories: CategoryFull[];
  customers: CustomerFull[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  audit: AuditEvent[];
};

export const emptyData: AdminData = {
  products: [],
  movements: [],
  orders: [],
  leads: [],
  categories: [],
  customers: [],
  suppliers: [],
  purchaseOrders: [],
  audit: [],
};

export const defaultSettings: SettingsFull = {
  storeName: "Akoma Market",
  banner: "Free shipping over GH₵500 · 30-day returns",
  freeShipping: 500,
  shippingFee: 50,
  lowStockDefault: 5,
  open: true,
  momoMtn: "",
  momoTelecel: "",
  momoAirteltigo: "",
  whatsapp: "",
  bankDetails: "",
  codNote: "",
  logo: "",
  announcement: "",
  taxRate: 0,
  maintenanceMode: false,
  alertEmail: "",
  instagram: "",
  tiktok: "",
  facebook: "",
  twitter: "",
  youtube: "",
  currency: "GHS",
  currencySymbol: "GH₵",
  currencyDecimals: 2,
};

// A new product has no Convex id yet; the editor only sends `id` when editing.
export const blankProduct = {
  slug: "",
  name: "",
  category: "",
  price: 0,
  image: "",
  blurb: "",
  stock: 0,
  active: true,
} as AdminProductFull;

/** Runs an async mutation, reports the result and refreshes data. */
export type Run = (f: () => Promise<unknown>, done: string) => Promise<boolean>;

export const errMsg = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Remove `undefined` values so Convex's optional validators see clean payloads. */
export function clean(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(o)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/** Strip Convex metadata before sending a document back to a save mutation. */
export function docFields(p: AdminProductFull): Record<string, unknown> {
  const { _id: _ignoredId, _creationTime: _ignoredTime, ...rest } = p;
  void _ignoredId;
  void _ignoredTime;
  return clean(rest as unknown as Record<string, unknown>);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Guard against older product docs that predate optional fields. */
export function normalizeProduct(p: Record<string, unknown>): AdminProductFull {
  return {
    ...(p as unknown as AdminProductFull),
    stock: Number(p["stock"] ?? 0),
    active: p["active"] !== false,
    price: Number(p["price"] ?? 0),
    blurb: String(p["blurb"] ?? ""),
    image: String(p["image"] ?? ""),
    name: String(p["name"] ?? ""),
    slug: String(p["slug"] ?? ""),
    category: String(p["category"] ?? ""),
  };
}

export const isLow = (p: AdminProductFull): boolean => p.stock <= (p.lowStock ?? 5);

/**
 * Low-stock check honouring the newer per-product `reorderPoint` first, then
 * the legacy `lowStock` threshold, then a caller-supplied default.
 */
export function isLowStock(p: AdminProductFull, defaultThreshold = 5): boolean {
  const threshold = p.reorderPoint ?? p.lowStock ?? defaultThreshold;
  return p.stock <= threshold;
}

/** Human label for a purchase order status. */
export function poStatusLabel(status: PurchaseOrder["status"] | string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "ordered":
      return "Ordered";
    case "partially_received":
      return "Partially received";
    case "received":
      return "Received";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

/** Badge tone for an audit log action verb. */
export function auditTone(action: string): Tone {
  const a = action.toLowerCase();
  if (/(delete|remove|cancel|archive|deactivate|fail)/.test(a)) return "danger";
  if (/(create|add|new|receive|activate|login|sign)/.test(a)) return "success";
  if (/(update|edit|change|save|set|mark|ship|fulfil|restock)/.test(a)) return "info";
  if (/(verify|export|import|upload|publish)/.test(a)) return "accent";
  if (/(warn|retry|error)/.test(a)) return "warn";
  return "neutral";
}

export const dateLabel = (t: number): string =>
  new Date(t).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" });

export const dateTimeLabel = (t: number): string =>
  new Date(t).toLocaleString("en-GH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
