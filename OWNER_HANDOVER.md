# Akoma Market — Owner Handover Guide

**Prepared for:** Edith Mama  
**Storefront Brand:** Akoma Market (*"Curated with heart, everyday"*)  
**Live Website:** [https://akoma-market.edimamfaidol.workers.dev](https://akoma-market.edimamfaidol.workers.dev)  
**GitHub Repository:** `BRIGHTEDUFUL/everything-store` (`main` branch — auto-deploys to Cloudflare Workers on every push)  
**WhatsApp Support:** `0553439161` (`+233 55 343 9161`)  
**Currency:** Ghana Cedis (`GHS` / `GH₵`)

---

## 1. Overview

Akoma Market is a full-stack e-commerce storefront and store management platform built with **React**, **TanStack Router**, **Tailwind CSS**, and a real-time **Convex** backend, with **Paystack** integration for online payments.

It is designed specifically for smooth shopping in Ghana—supporting Mobile Money, Paystack, Bank Transfer, Cash on Delivery, WhatsApp customer support, and end-to-end inventory and order operations.

---

## 2. Core Features (Customer Storefront)

### Storefront & Discovery
- **Homepage (`/`)**: Editorial hero section, scrolling category marquee, visual category grid, **"The edit"** (featured products), **"Just landed"** (new arrivals), and store guarantee highlights (free shipping over GH₵500 by default, 30-day returns, secure checkout).
- **Shop & Category Pages (`/shop`, `/category/$slug`)**:
  - Live search across product names, categories, descriptions, and tags.
  - Filter by category/subcategory, price range (min/max), and in-stock availability.
  - Sort by Featured, Newest, Price (Low to High / High to Low), or Name (A–Z).
  - Switch between Grid and List views with paginated loading.
- **Global Quick Search (`Ctrl+K` / `Cmd+K`)**: Instant search modal accessible from any page in the header.
- **Product Detail Pages (`/product/$id`)**:
  - Multi-image gallery with thumbnail switching.
  - Product variants (e.g., Size, Colour) with per-variant pricing, SKU, and stock levels.
  - Quantity selector, Add to Bag, and related product recommendations.
  - Customer ratings and reviews section.

### Shopping Bag, Wishlist & Accounts
- **Slide-Out Shopping Bag**: Accessible from the header on any page to adjust quantities, remove items, see subtotals, and proceed to checkout.
- **Wishlist (`/wishlist`)**: Customers can save favorite items for later.
- **Customer Accounts (`/login`, `/account`)**: Customers can register, sign in, and manage their account details.

### Checkout, Payments & Order Tracking
- **Checkout (`/checkout`)**:
  - **6 Payment Methods**:
    1. **Paystack** (Card or bank via hosted Paystack checkout)
    2. **MTN MoMo**
    3. **Telecel Cash**
    4. **AirtelTigo Money**
    5. **Bank Transfer**
    6. **Cash on Delivery (COD)**
  - **Promo Codes**: Supports percentage discounts, fixed amount discounts, and free-shipping promo codes (with minimum order limits, max discount caps, expiry dates, and usage limits).
  - **Dynamic Shipping & Tax**: Automatically applies free shipping above the configured threshold (default GH₵500) and calculates tax if a tax rate is set.
- **Order Confirmation (`/order/$id`)**:
  - Automatic Paystack payment verification upon redirect.
  - Displays MoMo / Bank Transfer payment instructions when applicable.
  - Direct WhatsApp button for customer follow-up.
- **Order Tracking (`/track`)**: Customers can look up their order status (Payment Status + Fulfillment Status + Tracking Number/Carrier) using their order reference.
- **Printable Invoice (`/invoice/$reference`)**: Clean, print-ready invoice view for any order.
- **Support Pages**: Contact form (`/contact`), FAQ (`/faq`), and Shipping & Returns info (`/shipping`).

---

## 3. Unique & Standout Features

1. **20-Minute Cart Stock Reservations**
   - When a customer adds an item to their bag, the system places a **20-minute stock reservation** for their session (with automatic expiration). This prevents two customers from buying the last unit at the exact same time.
2. **Never-Blank Resilient Catalog**
   - Live products from Convex are merged over a built-in starter catalog. Even if the database is temporarily unreachable, the storefront continues to display products instead of showing a blank page.
3. **Ghana-First Payment & WhatsApp Workflow**
   - Built-in fields for MTN MoMo, Telecel Cash, AirtelTigo Money, Bank Details, Cash on Delivery notes, and Paystack in `GHS`, alongside direct `wa.me` WhatsApp links in the storefront footer and order pages.
4. **Full Procurement & Inventory Ledger (Not Just Basic Stock Counts)**
   - Includes **Suppliers**, **Purchase Orders** (`draft`, `ordered`, `partially_received`, `received`, `cancelled`), **Stock Movement History** (every stock change is logged with reason and timestamp), and automatic stock restoration when orders are cancelled.
5. **Role-Based Staff Access & Audit Trail**
   - Supports `customer`, `staff`, `manager`, and `admin` roles, account suspension, and an **Activity Log** (`adminAudit`) that records admin logins and management actions.

---

## 4. Admin Console (`/admin`)

The Owner / Admin area is located at **`/admin`** and includes **10 management tabs**:

| Tab | What You Can Do |
| --- | --- |
| **Dashboard** | View 30-day revenue, units sold, order count, average order value (AOV), pending payments, orders ready to ship, low-stock alerts, unread inbox messages, and top 5 products. |
| **Analytics** | View sales and performance charts over time. |
| **Products** | Add/edit products, upload product photos, manage variants (size/colour/price/stock), set SKUs, compare-at prices, tags, SEO titles/descriptions, and publish/draft/archive status. |
| **Categories** | Create and reorder categories and subcategories, upload category images, and toggle active visibility. |
| **Orders** | Filter and manage orders, mark payments as paid/refunded/failed, update fulfillment (`processing`, `shipped`, `delivered`, `cancelled`), add carrier & tracking numbers, write internal notes, and print packing slips. |
| **Accounts & Customers** | View customer profiles, order counts, total spend, create new team/customer accounts, promote/demote roles (`customer`, `staff`, `manager`, `admin`), set/reset passwords, suspend or reactivate accounts, merge duplicates, and delete accounts. |
| **Inventory** | Monitor stock levels, reorder points, and storage locations; manage **Suppliers**, create/receive **Purchase Orders**, and review the **Stock Movement** ledger. |
| **Inbox** | Read and manage contact form inquiries and newsletter sign-ups. |
| **Activity** | Review the security & operations audit log of admin actions. |
| **Settings** | Update store name, upload logo, set announcement banner, toggle **Store Open/Closed** or **Maintenance Mode**, configure free-shipping threshold, shipping fee, tax rate, MoMo numbers (MTN, Telecel, AirtelTigo), bank details, COD note, WhatsApp number, alert email, and social media links (Instagram, TikTok, Facebook, X, YouTube — any blank link is automatically hidden on the storefront). |

---

## 5. Admin Login Credentials

Go to **`/admin`** on your website. There are two ways to sign in:

### Option A: Admin Account (Email & Password) — *Recommended*
Select the **Admin Account** tab on `/admin` and enter:
- **Admin Email:** `admin@everydaystore.com`
- **Password:** `EverydayAdmin2026!`

> **Tip:** If you are already signed into the main storefront with this email (or any account tagged as `admin`), `/admin` will show a **1-click "Enter Owner Console"** button.

### Option B: Owner Key
Select the **Owner Key** tab on `/admin` and enter:
- **Owner Key:** `EverydayAdmin2026!` *(or the custom `ADMIN_KEY` value set in your Convex Dashboard environment variables)*

---

## 6. Security & Go-Live Checklist for Edith Mama

Before launching publicly to customers, please complete these quick steps:

1. **Change the Default Admin Password & Key**:
   - In your **Convex Dashboard → Settings → Environment Variables**, set a strong, private `ADMIN_KEY`.
   - Update the admin password/key in code (`convex/admin.ts` and `convex/admin_auth.ts`) or remove the default fallback password (`EverydayAdmin2026!`) so only your private credentials work.
2. **Verify Paystack Environment Variable**:
   - Ensure `PAYSTACK_SECRET_KEY` is set in your Convex Dashboard environment variables for live card/bank payments.
3. **Update Store Settings in `/admin` → Settings**:
   - Confirm your **MTN MoMo**, **Telecel Cash**, and **AirtelTigo Money** numbers.
   - Confirm your **Bank Details**, **WhatsApp number**, **Free Shipping threshold**, and **Social Media links**.
   - Ensure **Store Open** is switched ON and **Maintenance Mode** is OFF when ready to accept orders.

---

*Session Security Note: Admin sessions remain active for 12 hours per browser tab session and include rate-limiting protection (8 failed attempts per 5-minute window).*
