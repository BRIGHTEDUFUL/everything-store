/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import { Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, m, q, type ArgsOf } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, AdminProductFull } from "./types";
import { blankProduct, dateLabel, isLow, type Run } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  Empty,
  iconBtnCls,
  Pagination,
  Panel,
  Search as SearchBox,
  Toolbar,
} from "./ui";
import ProductEditor from "./ProductEditor";

const PER_PAGE = 10;
type SortKey = "name" | "price-asc" | "price-desc" | "stock-asc" | "newest";

export default function Products({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<"all" | "active" | "hidden">("all");
  const [sort, setSort] = useState<SortKey>("newest");
  const [lowOnly, setLowOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [edit, setEdit] = useState<AdminProductFull | null>(null);
  const [csvBusy, setCsvBusy] = useState(false);

  const categories = useMemo(
    () =>
      Array.from(
        new Set([...data.categories.map((c) => c.name), ...data.products.map((p) => p.category)]),
      )
        .filter(Boolean)
        .sort(),
    [data.categories, data.products],
  );

  const shown = useMemo(() => {
    const needle = find.trim().toLowerCase();
    const out = data.products.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (status === "active" && !p.active) return false;
      if (status === "hidden" && p.active) return false;
      if (lowOnly && !isLow(p)) return false;
      if (!needle) return true;
      return `${p.name} ${p.sku ?? ""} ${p.category} ${(p.tags ?? []).join(" ")}`
        .toLowerCase()
        .includes(needle);
    });
    if (sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "price-asc") out.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") out.sort((a, b) => b.price - a.price);
    if (sort === "stock-asc") out.sort((a, b) => a.stock - b.stock);
    if (sort === "newest") out.sort((a, b) => (b._creationTime ?? 0) - (a._creationTime ?? 0));
    return out;
  }, [data.products, find, category, status, sort, lowOnly]);

  useEffect(() => setPage(1), [find, category, status, sort, lowOnly]);

  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const allOnPage = rows.length > 0 && rows.every((p) => selected.includes(p._id));

  const toggleAll = () => {
    const ids = rows.map((p) => p._id);
    setSelected((prev) =>
      allOnPage ? prev.filter((id) => !ids.includes(id)) : Array.from(new Set([...prev, ...ids])),
    );
  };
  const toggleOne = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  async function bulk(action: "activate" | "deactivate" | "delete") {
    if (!selected.length) return;
    if (
      action === "delete" &&
      !window.confirm(
        `Delete ${selected.length} product${selected.length === 1 ? "" : "s"}? This cannot be undone.`,
      )
    )
      return;
    const ok = await run(
      () => m(api.products.bulk, { key: k, ids: selected as any, action }),
      `${selected.length} product${selected.length === 1 ? "" : "s"} updated`,
    );
    if (ok) setSelected([]);
  }

  const adjust = (p: AdminProductFull, change: number) =>
    run(
      () =>
        m(api.products.adjust, {
          key: k,
          id: p._id as any,
          change,
          reason: change < 0 ? "Manual reduction" : "Manual restock",
        }),
      "Stock updated",
    );

  const save = (payload: Record<string, unknown>) =>
    run(async () => {
      await m(api.products.save, {
        key: k,
        ...payload,
      } as ArgsOf<typeof api.products.save>);
    }, "Product saved");

  return (
    <Panel
      title="Products"
      subtitle={`${data.products.length} items in your catalogue`}
      actions={
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setEdit({ ...blankProduct })} className={btnCls}>
            <Plus className="h-4 w-4" /> Add product
          </button>
          <button
            onClick={async () => {
              if (!selected.length) return alert("Select products first");
              const mode = window.prompt("Mode: percent or fixed?", "percent");
              if (mode !== "percent" && mode !== "fixed") return;
              const val = Number(
                window.prompt(
                  mode === "percent" ? "Percent change (e.g. 10 or -5):" : "Fixed amount to add:",
                  "0",
                ),
              );
              if (Number.isNaN(val)) return;
              await run(
                () => m(api.products.bulkPrice, { key: k, ids: selected as any, mode, value: val }),
                `Bulk price updated for ${selected.length} products`,
              );
            }}
            disabled={!selected.length}
            className={btnAltCls}
          >
            Bulk price
          </button>
          <button
            onClick={async () => {
              setCsvBusy(true);
              try {
                const csv = await q(api.products.exportCsv, { key: k });
                const blob = new Blob([csv as string], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "products.csv";
                a.click();
                URL.revokeObjectURL(url);
              } finally {
                setCsvBusy(false);
              }
            }}
            disabled={csvBusy}
            className={btnAltCls}
          >
            Export CSV
          </button>
          <label className={`${btnAltCls} cursor-pointer`}>
            {csvBusy ? "Importing…" : "Import CSV"}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setCsvBusy(true);
                try {
                  const text = await file.text();
                  const lines = text.split(/\r?\n/).filter((l) => l.trim());
                  if (lines.length < 2) return;
                  const header = (lines[0] ?? "")
                    .split(",")
                    .map((h) => h.trim().replace(/^"|"$/g, ""));
                  const idx = (name: string) => header.indexOf(name);
                  const rows = lines
                    .slice(1)
                    .map((line) => {
                      const cols = line
                        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
                        .map((c) => c.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
                      const get = (name: string) => {
                        const i = idx(name);
                        return i >= 0 ? (cols[i] ?? "") : "";
                      };
                      const row: Record<string, unknown> = {
                        slug: get("slug"),
                        name: get("name"),
                        category: get("category"),
                        price: Number(get("price") || 0),
                      };
                      const image = get("image");
                      if (image) row["image"] = image;
                      const blurb = get("blurb");
                      if (blurb) row["blurb"] = blurb;
                      const stock = get("stock");
                      if (stock) row["stock"] = Number(stock);
                      const sku = get("sku");
                      if (sku) row["sku"] = sku;
                      const cost = get("cost");
                      if (cost) row["cost"] = Number(cost);
                      const active = get("active");
                      if (active) row["active"] = active === "true";
                      return row as any;
                    })
                    .filter((r: any) => r.slug && r.name);
                  await m(api.products.importRows, { key: k, rows });
                  await run(async () => {}, "Imported products");
                } finally {
                  setCsvBusy(false);
                  e.target.value = "";
                }
              }}
            />
          </label>
        </div>
      }
    >
      <div className={`${cardCls} p-4`}>
        <Toolbar>
          <SearchBox
            value={find}
            onChange={setFind}
            placeholder="Search name, code, tag or category"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            aria-label="Filter by visibility"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="active">Visible</option>
            <option value="hidden">Hidden</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            aria-label="Sort products"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="newest">Recently added</option>
            <option value="name">Name A–Z</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="stock-asc">Stock: low to high</option>
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Low stock only
          </label>
        </Toolbar>
      </div>

      {selected.length > 0 && (
        <div className="sticky top-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-sm text-primary-foreground shadow-lg">
          <span className="font-medium">{selected.length} selected</span>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void bulk("activate")}
              className="rounded-full bg-primary-foreground px-3 py-1.5 text-primary"
            >
              Activate
            </button>
            <button
              onClick={() => void bulk("deactivate")}
              className="rounded-full bg-primary-foreground px-3 py-1.5 text-primary"
            >
              Deactivate
            </button>
            <button
              onClick={() => void bulk("delete")}
              className="rounded-full bg-destructive px-3 py-1.5 text-destructive-foreground"
            >
              Delete
            </button>
            <button
              onClick={() => setSelected([])}
              className="rounded-full border border-primary-foreground/40 px-3 py-1.5"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all on page"
                    checked={allOnPage}
                    onChange={toggleAll}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </th>
                <th className="px-2 py-3">Product</th>
                <th className="px-2 py-3">Price</th>
                <th className="px-2 py-3">Stock</th>
                <th className="px-2 py-3">Status</th>
                <th className="px-2 py-3">Added</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((p) => {
                const low = isLow(p);
                return (
                  <tr key={p._id} className={low ? "bg-destructive/[0.04]" : undefined}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.name}`}
                        checked={selected.includes(p._id)}
                        onChange={() => toggleOne(p._id)}
                        className="h-4 w-4 accent-[var(--accent)]"
                      />
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-3">
                        {p.image && (
                          <img
                            src={p.image}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-xl border border-border object-cover"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-medium">{p.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.category}
                            {p.sku ? ` · ${p.sku}` : ""}
                            {p.variants?.length ? ` · ${p.variants.length} options` : ""}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {p.featured && <Badge tone="accent">Featured</Badge>}
                            {p.isNew && <Badge tone="info">New</Badge>}
                            {low && <Badge tone="danger">Low stock</Badge>}
                            {(p.tags ?? []).slice(0, 2).map((t) => (
                              <Badge key={t}>{t}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="tabular whitespace-nowrap px-2 py-3">
                      <span className="font-medium">{money(p.price)}</span>
                      {p.compareAtPrice ? (
                        <span className="ml-2 text-xs text-muted-foreground line-through">
                          {money(p.compareAtPrice)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-2 py-3">
                      <span className={`tabular font-semibold ${low ? "text-destructive" : ""}`}>
                        {p.stock}
                      </span>
                      <div className="mt-1 flex gap-1">
                        {[-1, 1, 10].map((c) => (
                          <button
                            key={c}
                            onClick={() => void adjust(p, c)}
                            title={c < 0 ? "Remove one" : "Restock"}
                            className="rounded-full border border-border px-2 py-0.5 text-xs transition hover:border-accent"
                          >
                            {c > 0 ? `+${c}` : c}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="px-2 py-3">
                      <Badge tone={p.active ? "success" : "neutral"}>
                        {p.active ? "Visible" : "Hidden"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-2 py-3 text-xs text-muted-foreground">
                      {p._creationTime ? dateLabel(p._creationTime) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setEdit(p)}
                          aria-label={`Edit ${p.name}`}
                          title="Edit"
                          className={iconBtnCls}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() =>
                            void run(
                              () => m(api.products.duplicate, { key: k, id: p._id as any }),
                              "Product duplicated",
                            )
                          }
                          aria-label={`Duplicate ${p.name}`}
                          title="Duplicate"
                          className={iconBtnCls}
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Delete ${p.name}?`))
                              void run(
                                () => m(api.products.remove, { key: k, id: p._id as any }),
                                "Product deleted",
                              );
                          }}
                          aria-label={`Delete ${p.name}`}
                          title="Delete"
                          className={`${iconBtnCls} text-destructive`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <Empty
                      title="No products found"
                      hint="Try a different search, or add a new product to get started."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={current} pages={pages} total={shown.length} onChange={setPage} />
      </div>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Search className="h-4 w-4" /> Stock changes are logged in the Inventory tab.
      </p>

      {edit && (
        <ProductEditor
          product={edit}
          categories={data.categories}
          k={k}
          onClose={() => setEdit(null)}
          onSave={save}
        />
      )}
    </Panel>
  );
}
