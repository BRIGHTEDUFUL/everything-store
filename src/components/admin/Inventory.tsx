/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Download,
  PackagePlus,
  Truck,
  Upload,
  Users,
  Warehouse,
} from "lucide-react";
import { api, m } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, AdminProductFull, Run } from "./types";
import { dateTimeLabel, isLowStock } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  btnDangerCls,
  cardCls,
  Empty,
  iconBtnCls,
  inputCls,
  Modal,
  Panel,
  Search as SearchBox,
  Toolbar,
} from "./ui";
import Suppliers from "./Suppliers";
import PurchaseOrders from "./PurchaseOrders";

type SubTab = "stock" | "suppliers" | "pos";
type SortKey = "name" | "stock" | "value" | "category";

// ─── CSV export ─────────────────────────────────────────────────────────────

function exportInventoryCSV(products: AdminProductFull[]) {
  const header = ["SKU", "Name", "Category", "Stock", "Price", "Cost", "Stock Value", "Low Stock Threshold", "Active"].join(",");
  const rows = products.map((p) => [
    p.sku ?? "",
    `"${p.name}"`,
    `"${p.category}"`,
    p.stock,
    p.price.toFixed(2),
    (p.cost ?? 0).toFixed(2),
    ((p.cost ?? p.price) * p.stock).toFixed(2),
    p.reorderPoint ?? p.lowStock ?? 5,
    p.active,
  ].join(","));
  const csv = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `akoma-inventory-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── CSV import preview ──────────────────────────────────────────────────────

type CSVRow = { slug: string; name: string; newStock: number; currentStock: number; diff: number };

function parseStockCSV(text: string, products: AdminProductFull[]): CSVRow[] {
  const lines = text.trim().split("\n").filter(Boolean);
  if (!lines.length) return [];
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
  const skuIdx = header.indexOf("sku");
  const slugIdx = header.indexOf("slug");
  const stockIdx = header.indexOf("stock");
  if (stockIdx === -1) return [];

  const results: CSVRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const identifier = skuIdx !== -1 ? cols[skuIdx] : slugIdx !== -1 ? cols[slugIdx] : "";
    const newStock = parseInt(cols[stockIdx], 10);
    if (!identifier || isNaN(newStock)) continue;
    const product = products.find(
      (p) => (skuIdx !== -1 ? p.sku === identifier : p.slug === identifier),
    );
    if (!product) continue;
    results.push({
      slug: product.slug,
      name: product.name,
      newStock,
      currentStock: product.stock,
      diff: newStock - product.stock,
    });
  }
  return results;
}

// ─── restock modal ──────────────────────────────────────────────────────────

function RestockModal({
  product,
  onClose,
  onSave,
}: {
  product: AdminProductFull | null;
  onClose: () => void;
  onSave: (newStock: number, reason: string) => void;
}) {
  const [qty, setQty] = useState(product?.stock ?? 0);
  const [reason, setReason] = useState("Manual restock");

  if (!product) return null;
  const diff = qty - product.stock;

  return (
    <Modal open onClose={onClose} title={`Restock · ${product.name}`} subtitle={`Currently: ${product.stock} in stock`}>
      <div className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            New stock level
          </label>
          <input
            type="number"
            min={0}
            className={inputCls}
            value={qty}
            onChange={(e) => setQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
          />
          {diff !== 0 && (
            <p className={`mt-1 text-xs ${diff > 0 ? "text-emerald-700" : "text-destructive"}`}>
              {diff > 0 ? `+${diff}` : diff} from current level
            </p>
          )}
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Reason
          </label>
          <input
            type="text"
            className={inputCls}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Supplier delivery, stock count"
          />
        </div>
        <div className="flex gap-2 pt-2">
          <button onClick={() => onSave(qty, reason)} className={btnCls} disabled={diff === 0 || !reason.trim()}>
            Save
          </button>
          <button onClick={onClose} className={btnAltCls}>
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── main component ─────────────────────────────────────────────────────────

export default function Inventory({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [sub, setSub] = useState<SubTab>("stock");
  const [find, setFind] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("stock");
  const [sortAsc, setSortAsc] = useState(true);
  const [filterLow, setFilterLow] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkDelta, setBulkDelta] = useState(0);
  const [bulkReason, setBulkReason] = useState("Bulk adjustment");
  const [restockTarget, setRestockTarget] = useState<AdminProductFull | null>(null);
  const [csvRows, setCsvRows] = useState<CSVRow[] | null>(null);
  const [csvApplying, setCsvApplying] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const low = useMemo(
    () => data.products.filter((p) => isLowStock(p)).sort((a, b) => a.stock - b.stock),
    [data.products],
  );

  const totalStockValue = useMemo(
    () => data.products.reduce((s, p) => s + (p.cost ?? p.price) * p.stock, 0),
    [data.products],
  );

  const sorted = useMemo(() => {
    const needle = find.trim().toLowerCase();
    let list = data.products.filter((p) => {
      if (filterLow && !isLowStock(p)) return false;
      if (!needle) return true;
      return `${p.name} ${p.sku ?? ""} ${p.category}`.toLowerCase().includes(needle);
    });
    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "stock") cmp = a.stock - b.stock;
      else if (sortKey === "value") cmp = (a.cost ?? a.price) * a.stock - (b.cost ?? b.price) * b.stock;
      else if (sortKey === "category") cmp = a.category.localeCompare(b.category);
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [data.products, find, filterLow, sortKey, sortAsc]);

  const moves = useMemo(() => {
    const needle = find.trim().toLowerCase();
    return data.movements.filter(
      (x) => !needle || `${x.name} ${x.reason}`.toLowerCase().includes(needle),
    );
  }, [data.movements, find]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(key === "stock"); }
  }

  function SortTh({ k: colKey, label }: { k: SortKey; label: string }) {
    return (
      <th
        className="cursor-pointer select-none px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
        onClick={() => toggleSort(colKey)}
      >
        {label} {sortKey === colKey ? (sortAsc ? "↑" : "↓") : ""}
      </th>
    );
  }

  const adjust = (p: AdminProductFull, change: number, reason?: string) =>
    run(
      () =>
        m(api.products.adjust, {
          key: k,
          id: p._id as any,
          change,
          reason: reason ?? (change < 0 ? "Manual reduction" : "Manual restock"),
        }),
      "Stock updated",
    );

  async function applyBulk() {
    if (!selected.size || bulkDelta === 0) return;
    for (const id of selected) {
      const p = data.products.find((x) => x._id === id);
      if (!p) continue;
      await run(
        () => m(api.products.adjust, { key: k, id: p._id as any, change: bulkDelta, reason: bulkReason }),
        "",
      );
    }
    setSelected(new Set());
    setBulkDelta(0);
  }

  async function applyCSV() {
    if (!csvRows?.length) return;
    setCsvApplying(true);
    for (const row of csvRows) {
      if (row.diff === 0) continue;
      const p = data.products.find((x) => x.slug === row.slug);
      if (!p) continue;
      await run(
        () => m(api.products.adjust, { key: k, id: p._id as any, change: row.diff, reason: "CSV stock import" }),
        "",
      );
    }
    setCsvApplying(false);
    setCsvRows(null);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      setCsvRows(parseStockCSV(text, data.products));
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  return (
    <Panel
      title="Inventory"
      subtitle={`${data.products.length} products · Total value ${money(totalStockValue)}`}
      actions={
        sub === "stock" ? (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className={btnAltCls}
              title="Import stock from CSV (columns: slug or sku, stock)"
            >
              <Upload className="h-4 w-4" /> Import CSV
            </button>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
            <button onClick={() => exportInventoryCSV(data.products)} className={btnAltCls}>
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
        ) : undefined
      }
    >
      {/* sub-tab nav */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "stock", label: "Stock", icon: Warehouse },
            { id: "suppliers", label: "Suppliers", icon: Users },
            { id: "pos", label: "Purchase orders", icon: Truck },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSub(id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${sub === id ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:border-primary"}`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      {sub === "suppliers" && <Suppliers data={data} k={k} run={run} />}
      {sub === "pos" && <PurchaseOrders data={data} k={k} run={run} />}

      {sub === "stock" && (
        <>
          {/* CSV import preview */}
          {csvRows && (
            <div className={`${cardCls} overflow-hidden`}>
              <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <h3 className="font-display text-2xl">CSV import preview</h3>
                  <p className="text-xs text-muted-foreground">
                    {csvRows.length} products found · review before applying
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => void applyCSV()} disabled={csvApplying} className={btnCls}>
                    {csvApplying ? "Applying…" : "Apply all"}
                  </button>
                  <button onClick={() => setCsvRows(null)} className={btnAltCls}>
                    Cancel
                  </button>
                </div>
              </div>
              <div className="divide-y divide-border">
                {csvRows.map((r) => (
                  <div key={r.slug} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                    <span className="font-medium">{r.name}</span>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-muted-foreground">{r.currentStock} → {r.newStock}</span>
                      <span className={`font-semibold ${r.diff > 0 ? "text-emerald-700" : "text-destructive"}`}>
                        {r.diff > 0 ? `+${r.diff}` : r.diff}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KPI strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Total products", value: data.products.length },
              { label: "Low stock", value: low.length, alert: low.length > 0 },
              { label: "Out of stock", value: data.products.filter((p) => p.stock === 0).length, alert: true },
              { label: "Total value", value: money(totalStockValue) },
            ].map(({ label, value, alert }) => (
              <div key={label} className={`${cardCls} p-4`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
                <p className={`mt-1 font-display text-3xl ${alert && value ? "text-destructive" : ""}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* filters + bulk */}
          <div className={`${cardCls} p-4`}>
            <Toolbar>
              <SearchBox value={find} onChange={setFind} placeholder="Search product, SKU or category" />
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={filterLow}
                  onChange={(e) => setFilterLow(e.target.checked)}
                />
                Low stock only
              </label>
              {selected.size > 0 && (
                <button onClick={() => setSelected(new Set())} className={btnAltCls}>
                  Clear {selected.size} selected
                </button>
              )}
            </Toolbar>
          </div>

          {/* bulk adjust bar */}
          {selected.size > 0 && (
            <div className={`${cardCls} flex flex-wrap items-center gap-3 p-4`}>
              <span className="text-sm font-medium">{selected.size} products selected</span>
              <input
                type="number"
                className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-sm"
                placeholder="±qty"
                value={bulkDelta || ""}
                onChange={(e) => setBulkDelta(parseInt(e.target.value, 10) || 0)}
              />
              <input
                type="text"
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                placeholder="Reason"
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
              />
              <button
                onClick={() => void applyBulk()}
                disabled={bulkDelta === 0}
                className={btnCls}
              >
                Apply
              </button>
              <button onClick={() => setSelected(new Set())} className={btnAltCls}>
                Cancel
              </button>
            </div>
          )}

          {/* full stock table */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-b border-border bg-muted/40">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.size === sorted.length && sorted.length > 0}
                        onChange={(e) =>
                          setSelected(e.target.checked ? new Set(sorted.map((p) => p._id)) : new Set())
                        }
                      />
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product</th>
                    <SortTh k="category" label="Category" />
                    <SortTh k="stock" label="Stock" />
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Reorder at</th>
                    <SortTh k="value" label="Value" />
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sorted.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <Empty title="No products" hint="Adjust your search or filter." />
                      </td>
                    </tr>
                  ) : (
                    sorted.map((p) => {
                      const threshold = p.reorderPoint ?? p.lowStock ?? 5;
                      const isLow = p.stock <= threshold;
                      const pct = threshold > 0 ? Math.min(1, p.stock / (threshold * 2)) : 1;
                      const stockValue = (p.cost ?? p.price) * p.stock;

                      return (
                        <tr key={p._id} className={`transition hover:bg-muted/30 ${selected.has(p._id) ? "bg-accent/5" : ""}`}>
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={selected.has(p._id)}
                              onChange={(e) => {
                                const next = new Set(selected);
                                if (e.target.checked) next.add(p._id);
                                else next.delete(p._id);
                                setSelected(next);
                              }}
                            />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {p.image && (
                                <img
                                  src={p.image}
                                  alt=""
                                  className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-medium max-w-[160px]">{p.name}</p>
                                <p className="text-xs text-muted-foreground">{p.sku ?? "No SKU"} · {money(p.price)}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{p.category}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {isLow && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                              <div>
                                <span className={`tabular font-semibold ${p.stock === 0 ? "text-destructive" : isLow ? "text-amber-600" : ""}`}>
                                  {p.stock}
                                </span>
                                {/* mini progress bar */}
                                <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                                  <div
                                    className={`h-full rounded-full transition-all ${p.stock === 0 ? "bg-destructive" : isLow ? "bg-amber-400" : "bg-emerald-500"}`}
                                    style={{ width: `${pct * 100}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">{threshold}</td>
                          <td className="px-4 py-3 tabular text-muted-foreground">{money(stockValue)}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              {[-5, -1, 1, 5].map((c) => (
                                <button
                                  key={c}
                                  onClick={() => void adjust(p, c)}
                                  className="rounded-full border border-border px-2 py-0.5 text-xs transition hover:border-accent"
                                >
                                  {c > 0 ? `+${c}` : c}
                                </button>
                              ))}
                              <button
                                onClick={() => setRestockTarget(p)}
                                title="Set absolute stock level"
                                className={iconBtnCls}
                              >
                                <PackagePlus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* movement log */}
          <div className={`${cardCls} overflow-hidden`}>
            <div className="border-b border-border px-5 py-4">
              <h3 className="font-display text-2xl">Movement log</h3>
              <p className="text-xs text-muted-foreground">Last {data.movements.length} stock changes</p>
            </div>
            {moves.length === 0 ? (
              <Empty title="No movements" hint="Stock changes and order activity will show up here." />
            ) : (
              <div className="max-h-80 divide-y divide-border overflow-y-auto">
                {moves.map((x) => (
                  <div
                    key={x._id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${x.change < 0 ? "bg-destructive/10 text-destructive" : "bg-emerald-100 text-emerald-700"}`}
                      >
                        {x.change < 0 ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{x.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {x.reason} · {dateTimeLabel(x.at)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`tabular font-semibold ${x.change < 0 ? "text-destructive" : "text-emerald-700"}`}>
                        {x.change > 0 ? "+" : ""}{x.change}
                      </p>
                      <p className="text-xs text-muted-foreground">now {x.after}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* restock modal */}
      {restockTarget && (
        <RestockModal
          product={restockTarget}
          onClose={() => setRestockTarget(null)}
          onSave={(newStock, reason) => {
            const diff = newStock - restockTarget.stock;
            if (diff !== 0) {
              void run(
                () => m(api.products.adjust, { key: k, id: restockTarget._id as any, change: diff, reason }),
                "Stock updated",
              );
            }
            setRestockTarget(null);
          }}
        />
      )}
    </Panel>
  );
}
