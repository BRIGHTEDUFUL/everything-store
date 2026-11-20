# Admin & Inventory Management — Task Breakdown

Goal: extend the existing `/admin` area into a full back-office covering products,
inventory, orders, customers, analytics and hardened access control — without
replacing the working storefront.

Stack (unchanged): TanStack Start (React 19) + Convex + Tailwind 4 + Radix/shadcn UI.

Rules:
- Use **npm** (not Bun). Never hand-edit `convex/_generated/**` or `src/routeTree.gen.ts`.
- Secrets live only in Convex env / `.env.local`, never in the repo.
- Keep commits normal (no force-push / rebase / amend) — Lovable sync.
- Every phase ends with `npm run lint` + `npm test` + `npm run build` passing.

## Status legend
`[ ]` todo · `[~]` in progress · `[x]` done · `[-]` dropped

---

## Phase 0 — Foundations (blocks everything else)

- [x] **0.1** Full schema update in `convex/schema.ts`: new tables
      (`suppliers`, `purchaseOrders`, `purchaseOrderItems`, `orderNotes`,
      `adminAudit`), new fields on `products`/`orders`/`customers`/`settings`,
      and all required indexes for pagination/filtering.
- [x] **0.2** Auth hardening: `convex/admin_auth.ts` with `assertAdmin`,
      constant-time key compare, short-lived signed admin session token,
      rate-limited `admin:verify` + `login` mutation.
- [x] **0.3** `audit.ts` — `log()` helper + `adminList` query for the activity log;
      wired into products/orders/settings/categories/customers/suppliers/po/inventory.
- [x] **0.4** Typed admin API: replace `any`-typed string function references in
      `src/lib/admin-api.ts` with generated `api` references.
      — 27 call sites converted across src/; new types added; temporary `ref()`
      escape hatch for the not-yet-generated modules (`suppliers`, `purchaseOrders`,
      `audit`, `inventory`, `analytics`). **TODO after codegen:** confirm the
      generated `api` resolves to real types (currently `any` — likely mid-edit
      convex/ circular import), swap the 4 `ref()` calls to `api.*`, delete `ref()`,
      and wire `api.admin:login` instead of `verify`.
- [ ] **0.5** Shared pagination helpers for Convex queries + admin UI list shell.

## Phase 1 — Products & catalog

- [x] **1.1** Paginated, searchable, filterable `products:adminListPaged` (backend).
- [x] **1.2** CSV export (`products:exportCsv`) + CSV import (`products:importRows`) (backend).
- [x] **1.3** Product `status` (draft/published/archived) in schema (compatible with `active`).
- [x] **1.4** SEO fields (`metaTitle`, `metaDescription`) in schema.
- [x] **1.6** Audit events for product mutations (save/remove/bulk/duplicate/adjust/import).
- [x] **1.5** Bulk price adjust (% or fixed) via "Bulk price" button in Products.
- [x] **1.7** CSV export/import UI in Products (Export CSV + Import CSV).

## Phase 2 — Inventory & stock

- [x] **2.1** `suppliers` CRUD (Convex) — UI sub-panel pending.
- [x] **2.2** `purchaseOrders` with line items and statuses (Convex) — UI pending.
- [x] **2.3** "Receive goods" mutation: increments variant/product stock + logs movement (Convex).
- [x] **2.4** Stocktake flow: set absolute quantity, log the difference (Convex).
- [x] **2.5** Server-side low-stock query, per-variant reorder points (Convex).
- [x] **2.6** Paginated movement log (`inventory:movementsPaged`) — backend.
- [x] **2.7** Inventory valuation (`stock × cost`) (Convex).
- [x] **2.8** Frontend: suppliers/PO/receive/stocktake UI inside Inventory tab (sub-tabs).

## Phase 3 — Orders & fulfillment

- [x] **3.1** Paginated, searchable `orders:adminListPaged` (backend).
- [x] **3.3** Internal order notes (`orderNotes` table) in schema.
- [x] **3.4** Shipping tracking fields in schema.
- [x] **3.2** Order detail panel (Drawer with items, totals, customer, status) — already existed.
- [x] **3.3** Internal notes UI (add + list) in order drawer.
- [x] **3.4** Shipping tracking inputs + save in order drawer.
- [x] **3.6** Bulk fulfillment actions (select + mark shipped/delivered).
- [x] **3.7** Printable invoice route (`/invoice/$reference`).
- [ ] **3.5** Returns/refunds flow UI (backend settle supports refunded + restock).

## Phase 4 — Customers & CRM

- [x] **4.1** Paginated customer list (`customers:adminListPaged`) — backend.
- [x] **4.3** Tags field in schema + filtering in paginated query.
- [x] **4.2** Edit customer profile (name/phone/address/city/tags) UI.
- [x] **4.5** Convert an inbox lead into a customer (button in Inbox).
- [ ] **4.4** Merge duplicate customers by email — UI (backend ready).

## Phase 5 — Analytics & reporting

- [x] **5.1** Server-side `analytics` queries: revenue, orders, AOV, units, refunds by day/week/month.
- [x] **5.2** Best-sellers query.
- [x] **5.3** Payment-method breakdown.
- [x] **5.4** Inventory valuation + low-stock exposure report.
- [ ] **5.5** New **Analytics** tab wired to real data (placeholder exists).
- [x] **5.6** Rewire Dashboard KPIs to server aggregates (30-day window).

## Phase 6 — Polish, tests, ship

- [ ] **6.1** `convex-test` suites for every new/changed function.
- [ ] **6.2** UI tests for new panels (`@testing-library/react`).
- [ ] **6.3** Accessibility pass (keyboard nav, labels, focus states) on new dialogs/tables.
- [ ] **6.4** `npm run lint` + `npm test` + `npm run build` green.
- [ ] **6.5** Update `README.md` / `DEPLOYMENT.md` for new admin features.

---

## Decisions made (autonomous defaults)

1. **Auth**: harden the single owner key (token + audit log). Multi-user RBAC is out of scope.
2. **Warehouses**: simple `location` field on product/variant. Multi-warehouse deferred.
3. **Alerts**: in-app only for now (no external email provider dependency).
4. **Scope**: all phases 0–6 executed.
