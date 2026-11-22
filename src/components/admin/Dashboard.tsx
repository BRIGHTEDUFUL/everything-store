import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Boxes,
  CircleDollarSign,
  PackageCheck,
  ShoppingCart,
  Users,
} from "lucide-react";
import { money } from "@/lib/products";
import { methodLabel } from "@/lib/payment-info";
import type { AdminData } from "./types";
import { dateLabel, dateTimeLabel, isLow } from "./types";
import { Badge, btnAltCls, cardCls, Empty, fulfillmentTone, paymentTone, Panel, Stat } from "./ui";

export type Tab =
  | "dashboard"
  | "analytics"
  | "products"
  | "categories"
  | "orders"
  | "customers"
  | "inventory"
  | "inbox"
  | "activity"
  | "settings";

import { useEffect, useState } from "react";
import { q } from "@/lib/admin-api";
import { api } from "../../../convex/_generated/api";
import type { AnalyticsSummary } from "@/lib/admin-api";

export default function Dashboard({
  data,
  k,
  onNavigate,
}: {
  data: AdminData;
  k: string;
  onNavigate: (tab: Tab) => void;
}) {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  useEffect(() => {
    const to = Date.now();
    const from = to - 30 * 24 * 60 * 60 * 1000;
    q(api.analytics.summary, { key: k, from, to })
      .then((s) => setSummary(s as AnalyticsSummary))
      .catch(() => {});
  }, [k]);
  const paid = useMemo(() => data.orders.filter((o) => o.paymentStatus === "paid"), [data.orders]);
  const clientRevenue = paid.reduce((sum, o) => sum + o.total, 0);
  const clientUnits = paid.reduce((sum, o) => sum + o.items.reduce((n, i) => n + i.qty, 0), 0);
  const revenue = summary?.revenue ?? clientRevenue;
  const units = summary?.units ?? clientUnits;
  const ordersCount = summary?.orders ?? data.orders.length;
  const lowCount = data.products.filter(isLow).length;
  const newLeads = data.leads.filter((l) => !l.read).length;

  // Extra KPIs
  const pendingPayment = data.orders.filter((o) => o.paymentStatus === "pending").length;
  const toShip = data.orders.filter(
    (o) => o.paymentStatus === "paid" && o.fulfillmentStatus === "processing",
  ).length;
  const aov = paid.length ? clientRevenue / paid.length : 0;

  // Top 5 products by revenue this month
  const topProducts = useMemo(() => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const map = new Map<string, { name: string; revenue: number; units: number }>();
    for (const o of paid) {
      if (o.createdAt < cutoff) continue;
      for (const item of o.items) {
        const existing = map.get(item.slug) ?? { name: item.name, revenue: 0, units: 0 };
        map.set(item.slug, {
          ...existing,
          revenue: existing.revenue + item.unitPrice * item.qty,
          units: existing.units + item.qty,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [paid]);

  const chart = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (13 - i));
      return {
        key: d.toDateString(),
        label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
        revenue: 0,
        orders: 0,
      };
    });
    for (const o of paid) {
      const hit = days.find((d) => d.key === new Date(o.createdAt).toDateString());
      if (hit) {
        hit.revenue += o.total;
        hit.orders += 1;
      }
    }
    return days.map(({ key: _key, ...rest }) => rest);
  }, [paid]);

  const recent = data.orders.slice(0, 5);

  return (
    <Panel
      title="Overview"
      subtitle="A quick look at how the shop is doing."
      actions={
        <button onClick={() => onNavigate("products")} className={btnAltCls}>
          Manage products
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        <Stat label="Revenue" value={money(revenue)} sub="From paid orders" tone="accent" />
        <Stat label="Orders" value={ordersCount} sub={`${paid.length} paid (30d)`} />
        <Stat label="Units sold" value={units} sub="Across paid orders" />
        <Stat
          label="Low stock"
          value={lowCount}
          sub="Products need attention"
          tone={lowCount ? "destructive" : undefined}
        />
        <Stat label="New leads" value={newLeads} sub={`${data.leads.length} total`} />
      </div>

      {/* action-needed KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat
          label="Pending payment"
          value={pendingPayment}
          sub="Awaiting confirmation"
          tone={pendingPayment ? "destructive" : undefined}
        />
        <Stat
          label="Ready to ship"
          value={toShip}
          sub="Paid but not shipped"
          tone={toShip ? "destructive" : undefined}
        />
        <Stat
          label="Avg order value"
          value={money(aov)}
          sub="Paid orders only"
          tone="accent"
        />
      </div>

      <div className={`${cardCls} p-5`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-2xl">Sales, last 14 days</h3>
            <p className="text-xs text-muted-foreground">Revenue from paid orders, in cedis</p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" /> Revenue
          </div>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="adminRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="oklch(0.66 0.19 40)" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="oklch(0.66 0.19 40)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                interval="preserveStartEnd"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickFormatter={(value) => `₵${Number(value).toLocaleString()}`}
                width={64}
              />
              <Tooltip
                formatter={(value) => money(Number(value))}
                contentStyle={{
                  borderRadius: 16,
                  border: "1px solid var(--border)",
                  background: "var(--card)",
                  color: "var(--card-foreground)",
                  fontSize: 12,
                }}
                labelStyle={{ color: "var(--muted-foreground)" }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="oklch(0.66 0.19 40)"
                strokeWidth={2.5}
                fill="url(#adminRevenue)"
                activeDot={{ r: 4 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
          <div>
            <h3 className="font-display text-2xl">Recent orders</h3>
            <p className="text-xs text-muted-foreground">The latest activity in your shop</p>
          </div>
          <button
            onClick={() => onNavigate("orders")}
            className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
          >
            View all <ArrowUpRight className="h-4 w-4" />
          </button>
        </div>
        {recent.length === 0 ? (
          <Empty
            title="No orders yet"
            hint="Orders will appear here as soon as customers check out."
          />
        ) : (
          <div className="divide-y divide-border">
            {recent.map((o) => (
              <button
                key={o._id}
                onClick={() => onNavigate("orders")}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left text-sm transition hover:bg-muted/40"
              >
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-muted text-muted-foreground">
                    <ShoppingCart className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="font-medium">{o.customer.name || o.customer.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {o.reference} · {dateTimeLabel(o.createdAt)} · {methodLabel[o.paymentMethod]}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={paymentTone(o.paymentStatus)}>{o.paymentStatus}</Badge>
                  <Badge tone={fulfillmentTone(o.fulfillmentStatus)}>{o.fulfillmentStatus}</Badge>
                  <span className="tabular min-w-20 text-right font-semibold">
                    {money(o.total)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Boxes,
            label: "Catalogue",
            value: `${data.products.length} products`,
            tab: "products" as Tab,
          },
          {
            icon: PackageCheck,
            label: "Categories",
            value: `${data.categories.length} categories`,
            tab: "categories" as Tab,
          },
          {
            icon: Users,
            label: "Customers",
            value: `${data.customers.length} customers`,
            tab: "customers" as Tab,
          },
        ].map(({ icon: Icon, label, value, tab }) => (
          <button
            key={label}
            onClick={() => onNavigate(tab)}
            className={`${cardCls} flex items-center gap-4 p-5 text-left transition hover:border-accent`}
          >
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-accent/10 text-accent">
              <Icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-xs uppercase tracking-wider text-muted-foreground">
                {label}
              </span>
              <span className="block font-display text-xl">{value}</span>
            </span>
          </button>
        ))}
      </div>

      {/* top products this month */}
      {topProducts.length > 0 && (
        <div className={`${cardCls} overflow-hidden`}>
          <div className="border-b border-border px-5 py-4">
            <h3 className="font-display text-2xl">Top products</h3>
            <p className="text-xs text-muted-foreground">By revenue, last 30 days</p>
          </div>
          <div className="divide-y divide-border">
            {topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center gap-4 px-5 py-3 text-sm">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="tabular text-xs text-muted-foreground">{p.units} units</span>
                <span className="tabular font-semibold text-accent">{money(p.revenue)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <CircleDollarSign className="h-4 w-4" /> Figures update whenever you save changes or
        refresh. · {dateLabel(Date.now())}
      </p>
    </Panel>
  );
}
