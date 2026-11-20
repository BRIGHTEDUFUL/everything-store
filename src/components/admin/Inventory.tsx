import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search, Warehouse } from "lucide-react";
import { api, m } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, AdminProductFull, Run } from "./types";
import { dateTimeLabel, isLow } from "./types";
import { Badge, cardCls, Empty, Panel, Search as SearchBox, Toolbar } from "./ui";

export default function Inventory({ data, k, run }: { data: AdminData; k: string; run: Run }) {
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
    <Panel title="Inventory" subtitle="Watch stock levels and review every change">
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
            <Empty title="All stocked up" hint="No products are below their low-stock threshold." />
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
                <SearchBox value={find} onChange={setFind} placeholder="Search product or reason" />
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

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Warehouse className="h-4 w-4" />
        <Search className="h-3.5 w-3.5" /> Adjustments here are logged with your reason and shown in
        the movement log.
      </p>
    </Panel>
  );
}
