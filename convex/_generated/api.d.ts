/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as admin_auth from "../admin_auth.js";
import type * as analytics from "../analytics.js";
import type * as audit from "../audit.js";
import type * as auth from "../auth.js";
import type * as categories from "../categories.js";
import type * as customerAuth from "../customerAuth.js";
import type * as customers from "../customers.js";
import type * as http from "../http.js";
import type * as inventory from "../inventory.js";
import type * as leads from "../leads.js";
import type * as orders from "../orders.js";
import type * as paystack from "../paystack.js";
import type * as products from "../products.js";
import type * as promos from "../promos.js";
import type * as purchaseOrders from "../purchaseOrders.js";
import type * as reservations from "../reservations.js";
import type * as reviews from "../reviews.js";
import type * as settings from "../settings.js";
import type * as suppliers from "../suppliers.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  admin_auth: typeof admin_auth;
  analytics: typeof analytics;
  audit: typeof audit;
  auth: typeof auth;
  categories: typeof categories;
  customerAuth: typeof customerAuth;
  customers: typeof customers;
  http: typeof http;
  inventory: typeof inventory;
  leads: typeof leads;
  orders: typeof orders;
  paystack: typeof paystack;
  products: typeof products;
  promos: typeof promos;
  purchaseOrders: typeof purchaseOrders;
  reservations: typeof reservations;
  reviews: typeof reviews;
  settings: typeof settings;
  suppliers: typeof suppliers;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
