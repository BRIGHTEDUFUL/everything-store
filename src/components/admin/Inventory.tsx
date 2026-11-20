/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search, Warehouse, Users, Truck } from "lucide-react";
import { api, m } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, AdminProductFull, Run } from "./types";
import { dateTimeLabel, isLow } from "./types";
import { Badge, btnAltCls, cardCls, Empty, Panel, Search as SearchBox, Toolbar } from "./ui";
import Suppliers from "./Suppliers";
import PurchaseOrders from "./PurchaseOrders";

type SubTab = "stock" | "suppliers" | "pos";

export default function Inventory({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [sub, setSub] = useState<SubTab>("stock");
  const [find, setFind] = useState("");

  const low = useMemo(
    () => data.products.filter(isLow).sort((a, b) => a.stock - b.stock),
    [data.products],
  );

  const moves = useMemo(() => {
    const needle = find.trim().toLowerCase();
    return data.movements.filter(
      (x) => !needle || `${x.name} ${x.reason}`.toLowerCase().includes(needle),
    );
  }, [data.movements, find]);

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

  return (
    <Panel title="Inventory" subtitle="Watch stock levels, suppliers and purchase orders">
      <div className="mb-4 flex flex-wrap gap-2">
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
          <div className="grid gap-4 lg:grid-cols-2">
            <div className={`${cardCls} overflow-hidden`}>
              <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-4">
                <div>
                  <h3 className="font-display text-2xl">Low stock</h3>
                  <p className="text-xs text-muted-foreground">At or below their warning level</p>
                </div>
                <Badge tone={low.length ? "danger" : "success"}>{low.length} products</Badge>
              </div>
              {low.length === 0 ? (
                <Empty
                  title="All stocked up"
                  hint="No products are below their low-stock threshold."
                />
              ) : (
                <div className="divide-y divide-border">
                  {low.map((p) => (
                    <div key={p._id} className="flex flex-wrap items-center gap-3 p-4">
                      {p.image && (
                        <img
                          src={p.image}
                          alt=""
                          className="h-11 w-11 rounded-xl border border-border object-cover"
                        />
                      )}
                      <div className="min-w-32 flex-1">
                        <p className="font-medium">{p.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.category} · {p.sku || "No code"} · {money(p.price)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular font-semibold text-destructive">{p.stock} left</p>
                        <p className="text-xs text-muted-foreground">Warn at {p.lowStock ?? 5}</p>
                      </div>
                      <div className="flex gap-1">
                        {[-1, 1, 10].map((c) => (
                          <button
                            key={c}
                            onClick={() => void adjust(p, c)}
                            className="rounded-full border border-border px-2 py-1 text-xs transition hover:border-accent"
                          >
                            {c > 0 ? `+${c}` : c}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={`${cardCls} overflow-hidden`}>
              <div className="border-b border-border px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl">Movement log</h3>
                    <p className="text-xs text-muted-foreground">
                      Last {data.movements.length} stock changes
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <Toolbar>
                    <SearchBox
                      value={find}
                      onChange={setFind}
                      placeholder="Search product or reason"
                    />
                  </Toolbar>
                </div>
              </div>
              {moves.length === 0 ? (
                <Empty
                  title="No movements"
                  hint="Stock changes and order activity will show up here."
                />
              ) : (
                <div className="max-h-[520px] divide-y divide-border overflow-y-auto">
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
                        <p
                          className={`tabular font-semibold ${x.change < 0 ? "text-destructive" : "text-emerald-700"}`}
                        >
                          {x.change > 0 ? "+" : ""}
                          {x.change}
                        </p>
                        <p className="text-xs text-muted-foreground">now {x.after}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </Panel>
  );
}
