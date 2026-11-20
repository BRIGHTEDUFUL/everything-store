import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { q } from "@/lib/admin-api";
import { api } from "../../../convex/_generated/api";
import { money } from "@/lib/products";
import type { AnalyticsSummary, BestSeller, DayPoint, PaymentMix } from "@/lib/admin-api";
import { Badge, cardCls, Empty, Panel } from "./ui";

const RANGES = [
  { label: "7 days", days: 7 },
  { label: "14 days", days: 14 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
];

export default function Analytics({ k }: { k: string }) {
  const [days, setDays] = useState(14);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [byDay, setByDay] = useState<DayPoint[]>([]);
  const [best, setBest] = useState<BestSeller[]>([]);
  const [mix, setMix] = useState<PaymentMix[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const to = Date.now();
    const from = to - days * 24 * 60 * 60 * 1000;
    Promise.all([
      q(api.analytics.summary, { key: k, from, to }),
      q(api.analytics.byDay, { key: k, from, to }),
      q(api.analytics.bestSellers, { key: k, from, to, limit: 8 }),
      q(api.analytics.paymentMix, { key: k, from, to }),
    ])
      .then(([s, d, b, m]) => {
        if (cancelled) return;
        setSummary(s);
        setByDay(d);
        setBest(b);
        setMix(m);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [k, days]);

  return (
    <Panel
      title="Analytics"
      subtitle="Sales, best sellers and payment mix over a chosen window."
      actions={
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="rounded-xl border border-border bg-card px-3 py-2 text-sm"
        >
          {RANGES.map((r) => (
            <option key={r.days} value={r.days}>
              {r.label}
            </option>
          ))}
        </select>
      }
    >
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!loading && summary && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Revenue</p>
              <p className="font-display text-2xl">{money(summary.revenue)}</p>
            </div>
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Orders</p>
              <p className="font-display text-2xl">{summary.orders}</p>
            </div>
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Units</p>
              <p className="font-display text-2xl">{summary.units}</p>
            </div>
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">AOV</p>
              <p className="font-display text-2xl">{money(summary.aov)}</p>
            </div>
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Refunds</p>
              <p className="font-display text-2xl">{summary.refunds}</p>
            </div>
            <div className={`${cardCls} p-4`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Refunded</p>
              <p className="font-display text-2xl">{money(summary.refundsValue)}</p>
            </div>
          </div>

          <div className={`${cardCls} p-5`}>
            <h3 className="mb-4 font-display text-2xl">Revenue by day</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={byDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(v) => `₵${Number(v).toLocaleString()}`}
                  />
                  <Tooltip formatter={(v) => money(Number(v))} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="oklch(0.66 0.19 40)"
                    fill="oklch(0.66 0.19 40 / 0.2)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={`${cardCls} overflow-hidden`}>
              <div className="border-b border-border px-5 py-4">
                <h3 className="font-display text-2xl">Best sellers</h3>
              </div>
              {best.length === 0 ? (
                <Empty title="No sales yet" hint="Best sellers appear once orders are paid." />
              ) : (
                <div className="divide-y divide-border">
                  {best.map((b) => (
                    <div
                      key={b.slug}
                      className="flex items-center justify-between px-5 py-3 text-sm"
                    >
                      <span className="font-medium">{b.name}</span>
                      <span className="text-muted-foreground">
                        {b.units} units · {money(b.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className={`${cardCls} overflow-hidden`}>
              <div className="border-b border-border px-5 py-4">
                <h3 className="font-display text-2xl">Payment mix</h3>
              </div>
              {mix.length === 0 ? (
                <Empty title="No orders yet" hint="Payment mix appears once orders exist." />
              ) : (
                <div className="h-64 w-full p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={mix}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--border)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="method"
                        tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      />
                      <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                      <Tooltip />
                      <Bar dataKey="orders" fill="oklch(0.66 0.19 40)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      )}
      {!loading && !summary && <Empty title="No data" hint="Couldn't load analytics." />}
    </Panel>
  );
}
