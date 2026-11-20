import { useMemo, useState } from "react";
import { ArrowRight, Package, Search } from "lucide-react";
import { api, m, type ArgsOf } from "@/lib/admin-api";
import { methodLabel } from "@/lib/payment-info";
import { money } from "@/lib/products";
import type { AdminData, FulfillmentStatus, OrderFull, PaymentStatus, Run } from "./types";
import { dateLabel, dateTimeLabel } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  Drawer,
  Empty,
  Field,
  fulfillmentTone,
  paymentTone,
  Panel,
  Search as SearchBox,
  Toolbar,
} from "./ui";

export default function Orders({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [payment, setPayment] = useState<PaymentStatus | "all">("all");
  const [fulfillment, setFulfillment] = useState<FulfillmentStatus | "all">("all");
  const [open, setOpen] = useState<OrderFull | null>(null);

  const shown = useMemo(() => {
    const needle = find.trim().toLowerCase();
    return data.orders.filter((o) => {
      if (payment !== "all" && o.paymentStatus !== payment) return false;
      if (fulfillment !== "all" && o.fulfillmentStatus !== fulfillment) return false;
      if (!needle) return true;
      return `${o.reference} ${o.customer.name} ${o.customer.email} ${o.customer.phone}`
        .toLowerCase()
        .includes(needle);
    });
  }, [data.orders, find, payment, fulfillment]);

  const settle = (
    o: OrderFull,
    patch: {
      paymentStatus?: "paid" | "failed" | "refunded";
      fulfillmentStatus?: FulfillmentStatus;
    },
    done: string,
  ) =>
    run(
      () =>
        m(api.orders.settle, {
          key: k,
          reference: o.reference,
          ...patch,
        } as ArgsOf<typeof api.orders.settle>),
      done,
    );

  function actions(o: OrderFull, compact = false) {
    const buttons: { label: string; primary?: boolean; run: () => void }[] = [];
    if (o.paymentStatus === "pending" || o.paymentStatus === "failed") {
      buttons.push({
        label: "Mark paid",
        primary: true,
        run: () => void settle(o, { paymentStatus: "paid" }, "Marked as paid"),
      });
      buttons.push({
        label: "Mark failed",
        run: () => void settle(o, { paymentStatus: "failed" }, "Marked as failed"),
      });
    }
    if (o.paymentStatus === "paid") {
      buttons.push({
        label: "Mark refunded",
        run: () => void settle(o, { paymentStatus: "refunded" }, "Order refunded"),
      });
    }
    if (o.fulfillmentStatus === "processing") {
      buttons.push({
        label: "Mark shipped",
        primary: true,
        run: () => void settle(o, { fulfillmentStatus: "shipped" }, "Marked as shipped"),
      });
    }
    if (o.fulfillmentStatus === "shipped") {
      buttons.push({
        label: "Mark delivered",
        primary: true,
        run: () => void settle(o, { fulfillmentStatus: "delivered" }, "Marked as delivered"),
      });
    }
    if (o.fulfillmentStatus !== "cancelled" && o.fulfillmentStatus !== "delivered") {
      buttons.push({
        label: "Cancel",
        run: () => {
          if (window.confirm(`Cancel order ${o.reference}?`))
            void settle(o, { fulfillmentStatus: "cancelled" }, "Order cancelled");
        },
      });
    }
    if (!buttons.length) buttons.push({ label: "No actions available", run: () => {} });
    return (
      <div className="flex flex-wrap gap-2">
        {buttons.map((b) => (
          <button
            key={b.label}
            disabled={b.label === "No actions available"}
            onClick={b.run}
            className={b.primary ? btnCls : btnAltCls}
          >
            {b.label}
            {!compact ? <ArrowRight className="h-3.5 w-3.5" /> : null}
          </button>
        ))}
      </div>
    );
  }

  const active = open ? (shown.find((o) => o._id === open._id) ?? open) : null;

  return (
    <Panel title="Orders" subtitle={`${data.orders.length} orders on record`}>
      <div className={`${cardCls} p-4`}>
        <Toolbar>
          <SearchBox
            value={find}
            onChange={setFind}
            placeholder="Search reference, customer or phone"
          />
          <select
            value={payment}
            onChange={(e) => setPayment(e.target.value as typeof payment)}
            aria-label="Filter by payment status"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All payments</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <select
            value={fulfillment}
            onChange={(e) => setFulfillment(e.target.value as typeof fulfillment)}
            aria-label="Filter by fulfilment status"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All fulfilment</option>
            <option value="processing">Processing</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </Toolbar>
      </div>

      {shown.length === 0 ? (
        <div className={cardCls}>
          <Empty title="No orders found" hint="Try clearing a filter or search term." />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {shown.map((o) => (
            <div
              key={o._id}
              role="button"
              tabIndex={0}
              onClick={() => setOpen(o)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") setOpen(o);
              }}
              className={`${cardCls} cursor-pointer p-5 text-left transition hover:border-accent`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl">
                    {money(o.total)}{" "}
                    <span className="text-base text-muted-foreground">
                      · {o.customer.name || "Customer"}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {o.reference} · {dateTimeLabel(o.createdAt)} · {methodLabel[o.paymentMethod]}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={paymentTone(o.paymentStatus)}>{o.paymentStatus}</Badge>
                  <Badge tone={fulfillmentTone(o.fulfillmentStatus)}>{o.fulfillmentStatus}</Badge>
                </div>
              </div>
              <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <Package className="h-4 w-4 shrink-0" />
                <span className="line-clamp-1">
                  {o.items
                    .map(
                      (i) => `${i.qty}× ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}`,
                    )
                    .join(", ")}
                </span>
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {o.customer.email} · {o.customer.phone} · {o.customer.city}
              </p>
              <div className="mt-4" onClick={(e) => e.stopPropagation()}>
                {actions(o, true)}
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(active)}
        onClose={() => setOpen(null)}
        title={active ? `Order ${active.reference}` : "Order"}
        subtitle={active ? `Placed ${dateTimeLabel(active.createdAt)}` : undefined}
      >
        {active && (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap gap-2">
              <Badge tone={paymentTone(active.paymentStatus)}>
                Payment: {active.paymentStatus}
              </Badge>
              <Badge tone={fulfillmentTone(active.fulfillmentStatus)}>
                Fulfilment: {active.fulfillmentStatus}
              </Badge>
              {active.paidAt && <Badge tone="success">Paid {dateLabel(active.paidAt)}</Badge>}
            </div>

            <div className="grid gap-4 rounded-2xl bg-muted/50 p-4 sm:grid-cols-2">
              <Field label="Customer">
                <span className="font-medium">{active.customer.name || "—"}</span>
              </Field>
              <Field label="Email">{active.customer.email}</Field>
              <Field label="Phone">{active.customer.phone || "—"}</Field>
              <Field label="City">{active.customer.city || "—"}</Field>
              <div className="sm:col-span-2">
                <Field label="Delivery address">{active.customer.address || "—"}</Field>
              </div>
              {active.customer.note && (
                <div className="sm:col-span-2">
                  <Field label="Customer note">{active.customer.note}</Field>
                </div>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Items
              </p>
              <div className="divide-y divide-border rounded-2xl border border-border">
                {active.items.map((item, i) => (
                  <div key={`${item.slug}-${i}`} className="flex items-center gap-3 p-3">
                    {item.image && (
                      <img
                        src={item.image}
                        alt=""
                        className="h-12 w-12 rounded-xl border border-border object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.qty} × {money(item.unitPrice)}
                        {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                      </p>
                    </div>
                    <span className="tabular font-semibold">
                      {money(item.qty * item.unitPrice)}
                    </span>
                  </div>
                ))}
                {active.items.length === 0 && (
                  <p className="p-4 text-muted-foreground">No line items.</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 rounded-2xl border border-border p-4">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span className="tabular">{money(active.subtotal)}</span>
              </div>
              {active.discount ? (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount</span>
                  <span className="tabular">−{money(active.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="tabular">{active.shipping ? money(active.shipping) : "Free"}</span>
              </div>
              {active.tax ? (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax</span>
                  <span className="tabular">{money(active.tax)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <span>Total</span>
                <span className="tabular">{money(active.total)}</span>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">
                Paid via {methodLabel[active.paymentMethod]}
              </p>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Update order
              </p>
              {actions(active)}
            </div>

            {active.restocked && (
              <p className="text-xs text-muted-foreground">
                Stock was returned when this order was cancelled.
              </p>
            )}
          </div>
        )}
      </Drawer>
    </Panel>
  );
}
