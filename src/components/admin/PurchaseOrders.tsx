/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { Plus, Package, Truck, CheckCircle2 } from "lucide-react";
import { api, m, q, type ArgsOf } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, Run } from "./types";
import type { PurchaseOrder, PurchaseOrderItem, Supplier } from "@/lib/admin-api";
import { dateTimeLabel } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  Empty,
  Field,
  inputCls,
  Panel,
  Search as SearchBox,
} from "./ui";

const STATUSES = ["draft", "ordered", "partially_received", "received", "cancelled"] as const;

export default function PurchaseOrders({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [view, setView] = useState<"list" | "create" | "receive">("list");
  const [selected, setSelected] = useState<PurchaseOrder | null>(null);
  const [items, setItems] = useState<PurchaseOrderItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [supplierId, setSupplierId] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("ordered");
  const [lines, setLines] = useState<
    {
      productId: string;
      name: string;
      sku?: string;
      variantLabel?: string;
      qtyOrdered: number;
      unitCost: number;
    }[]
  >([]);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, number>>({});

  const suppliers = data.suppliers as Supplier[];

  async function openReceive(po: PurchaseOrder) {
    setSelected(po);
    setLoadingItems(true);
    setView("receive");
    try {
      const res = (await q(api.purchaseOrders.itemsFor, {
        key: k,
        poId: po._id as any,
      })) as PurchaseOrderItem[];
      setItems(res);
      const qmap: Record<string, number> = {};
      for (const it of res) qmap[it._id] = 0;
      setReceiveQtys(qmap);
    } catch {
      setItems([]);
    } finally {
      setLoadingItems(false);
    }
  }

  function addLine(productId: string) {
    const p = data.products.find((x: any) => x._id === productId) as
      { name: string; sku?: string; cost?: number } | undefined;
    if (!p) return;
    setLines((prev) => [
      ...prev,
      {
        productId,
        name: p.name,
        qtyOrdered: 1,
        unitCost: p.cost ?? 0,
        ...(p.sku ? { sku: p.sku } : {}),
      },
    ]);
  }

  async function createPo() {
    if (!supplierId || !lines.length) return;
    const ok = await run(
      () =>
        m(api.purchaseOrders.save, {
          key: k,
          supplierId: supplierId as any,
          status,
          notes: notes || undefined,
          items: lines.map((l) => ({
            productId: l.productId as any,
            name: l.name,
            sku: l.sku,
            variantLabel: l.variantLabel,
            qtyOrdered: l.qtyOrdered,
            unitCost: l.unitCost,
          })),
        } as ArgsOf<typeof api.purchaseOrders.save>),
      "Purchase order created",
    );
    if (ok) {
      setView("list");
      setLines([]);
      setNotes("");
      setSupplierId("");
    }
  }

  async function receiveGoods() {
    if (!selected) return;
    const linesToReceive = items
      .map((it) => ({ itemId: it._id as any, qtyReceived: receiveQtys[it._id] ?? 0 }))
      .filter((l) => l.qtyReceived > 0);
    if (!linesToReceive.length) return;
    const ok = await run(
      () =>
        m(api.purchaseOrders.receive, {
          key: k,
          id: selected._id as any,
          lines: linesToReceive,
        } as ArgsOf<typeof api.purchaseOrders.receive>),
      "Goods received",
    );
    if (ok) setView("list");
  }

  async function changeStatus(po: PurchaseOrder, s: (typeof STATUSES)[number]) {
    await run(
      () =>
        m(api.purchaseOrders.setStatus, { key: k, id: po._id as any, status: s } as ArgsOf<
          typeof api.purchaseOrders.setStatus
        >),
      `Status set to ${s}`,
    );
  }

  if (view === "create") {
    return (
      <Panel title="New purchase order" subtitle="Raise a PO against a supplier">
        <div className={`${cardCls} space-y-4 p-5`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Supplier">
              <select
                className={inputCls}
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                <option value="">Select a supplier…</option>
                {suppliers
                  .filter((s) => s.active)
                  .map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value as (typeof STATUSES)[number])}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.replace("_", " ")}
                  </option>
                ))}
              </select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  className={inputCls}
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Line items
            </p>
            <div className="flex flex-wrap gap-2">
              <select
                className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                onChange={(e) => {
                  if (e.target.value) addLine(e.target.value);
                  e.target.value = "";
                }}
                defaultValue=""
              >
                <option value="">Add product…</option>
                {data.products.map((p: any) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            {lines.length > 0 && (
              <div className="mt-3 divide-y divide-border rounded-2xl border border-border">
                {lines.map((l, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                    <span className="min-w-0 flex-1 font-medium">{l.name}</span>
                    <label className="flex items-center gap-1 text-xs text-muted-foreground">
                      Qty
                      <input
                        type="number"
                        min={1}
                        className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-sm"
                        value={l.qtyOrdered}
                        onChange={(e) =>
                          setLines(
                            (prev) =>
                              prev.map((x, idx) =>
                                idx === i
                                  ? { ...x, qtyOrdered: Math.max(1, Number(e.target.value) || 1) }
                                  : x,
                              ) as any,
                          )
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1 text-xs text-muted-foreground">
                      Unit cost
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        className="w-20 rounded-lg border border-border bg-background px-2 py-1 text-sm"
                        value={l.unitCost}
                        onChange={(e) =>
                          setLines(
                            (prev) =>
                              prev.map((x, idx) =>
                                idx === i
                                  ? { ...x, unitCost: Math.max(0, Number(e.target.value) || 0) }
                                  : x,
                              ) as any,
                          )
                        }
                      />
                    </label>
                    <button
                      onClick={() => setLines((prev) => prev.filter((_, idx) => idx !== i))}
                      className={btnAltCls}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
            {lines.length > 0 && (
              <p className="mt-2 text-sm font-semibold">
                Subtotal: {money(lines.reduce((s, l) => s + l.qtyOrdered * l.unitCost, 0))}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => void createPo()}
              className={btnCls}
              disabled={!supplierId || !lines.length}
            >
              Create PO
            </button>
            <button onClick={() => setView("list")} className={btnAltCls}>
              Cancel
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  if (view === "receive" && selected) {
    return (
      <Panel title={`Receive goods — ${selected.reference}`} subtitle="Enter quantities received">
        {loadingItems ? (
          <p className="text-sm text-muted-foreground">Loading line items…</p>
        ) : (
          <div className={`${cardCls} divide-y divide-border`}>
            {items.map((it) => (
              <div key={it._id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{it.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Ordered {it.qtyOrdered} · received {it.qtyReceived}
                    {it.variantLabel ? ` · ${it.variantLabel}` : ""}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  Receive now
                  <input
                    type="number"
                    min={0}
                    className="w-20 rounded-lg border border-border bg-background px-2 py-1 text-sm"
                    value={receiveQtys[it._id] ?? 0}
                    onChange={(e) =>
                      setReceiveQtys((p) => ({
                        ...p,
                        [it._id]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                  />
                </label>
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 flex gap-2">
          <button onClick={() => void receiveGoods()} className={btnCls}>
            <Truck className="h-4 w-4" /> Receive
          </button>
          <button onClick={() => setView("list")} className={btnAltCls}>
            Cancel
          </button>
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      title="Purchase orders"
      subtitle={`${data.purchaseOrders.length} purchase orders`}
      actions={
        <button onClick={() => setView("create")} className={btnCls}>
          <Plus className="h-4 w-4" /> New PO
        </button>
      }
    >
      {data.purchaseOrders.length === 0 ? (
        <div className={cardCls}>
          <Empty title="No purchase orders" hint="Raise a PO to restock from a supplier." />
        </div>
      ) : (
        <div className={`${cardCls} divide-y divide-border`}>
          {data.purchaseOrders.map((po) => {
            const supplier = suppliers.find((s) => s._id === po.supplierId);
            return (
              <div key={po._id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{po.reference}</p>
                  <p className="text-xs text-muted-foreground">
                    {supplier?.name ?? "Unknown supplier"} · {money(po.subtotal)} ·{" "}
                    {dateTimeLabel(po.createdAt)}
                  </p>
                  {po.notes && <p className="text-xs text-muted-foreground">{po.notes}</p>}
                </div>
                <Badge
                  tone={
                    po.status === "received"
                      ? "success"
                      : po.status === "cancelled"
                        ? "neutral"
                        : "accent"
                  }
                >
                  {po.status.replace("_", " ")}
                </Badge>
                <div className="flex flex-wrap gap-2">
                  {po.status !== "received" && po.status !== "cancelled" && (
                    <button onClick={() => void openReceive(po)} className={btnAltCls}>
                      <Package className="h-4 w-4" /> Receive
                    </button>
                  )}
                  <select
                    value={po.status}
                    onChange={(e) =>
                      void changeStatus(po, e.target.value as (typeof STATUSES)[number])
                    }
                    className="rounded-lg border border-border bg-background px-2 py-1 text-xs"
                    aria-label="Set status"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
