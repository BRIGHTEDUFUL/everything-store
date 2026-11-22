/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckSquare,
  ClipboardList,
  Download,
  Kanban,
  MessageCircle,
  Package,
  Printer,
  Square,
  Truck,
} from "lucide-react";
import { api, m, q, type ArgsOf } from "@/lib/admin-api";
import type { OrderNote } from "@/lib/admin-api";
import { methodLabel } from "@/lib/payment-info";
import { money } from "@/lib/products";
import type { AdminData, FulfillmentStatus, OrderFull, PaymentStatus, Run } from "./types";
import { dateLabel, dateTimeLabel } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  btnDangerCls,
  cardCls,
  Drawer,
  Empty,
  fulfillmentTone,
  paymentTone,
  Panel,
  Search as SearchBox,
  Toolbar,
} from "./ui";
import { openPrintSlip } from "./PrintSlip";

// ─── helpers ───────────────────────────────────────────────────────────────

function exportCSV(orders: OrderFull[]) {
  const header = [
    "Reference",
    "Date",
    "Customer",
    "Email",
    "Phone",
    "City",
    "Payment",
    "Fulfillment",
    "Subtotal",
    "Shipping",
    "Discount",
    "Total",
    "Items",
  ].join(",");

  const rows = orders.map((o) => {
    const items = o.items.map((i) => `${i.qty}x ${i.name}`).join("; ");
    return [
      o.reference,
      new Date(o.createdAt).toLocaleDateString("en-GH"),
      `"${o.customer.name}"`,
      o.customer.email,
      o.customer.phone,
      `"${o.customer.city}"`,
      o.paymentMethod,
      o.fulfillmentStatus,
      o.subtotal.toFixed(2),
      o.shipping.toFixed(2),
      (o.discount ?? 0).toFixed(2),
      o.total.toFixed(2),
      `"${items}"`,
    ].join(",");
  });

  const csv = [header, ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `akoma-orders-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function whatsappNotify(order: OrderFull, settings?: { whatsapp?: string }) {
  const phone = settings?.whatsapp ?? order.customer.phone;
  const tracking = (order as any).trackingNumber as string | undefined;
  const carrier = (order as any).carrier as string | undefined;

  let msg = `Hi ${order.customer.name.split(" ")[0] || "there"}! 👋\n\nYour Akoma Market order *${order.reference}* has been shipped and is on its way to you.`;
  if (tracking) msg += `\n\n📦 Tracking: *${tracking}*${carrier ? ` via ${carrier}` : ""}`;
  msg += `\n\nTotal paid: *${money(order.total)}*\n\nThank you for shopping with us! 🛍️`;

  const cleanPhone = phone.replace(/\D/g, "");
  window.open(
    `https://wa.me/${cleanPhone.startsWith("0") ? "233" + cleanPhone.slice(1) : cleanPhone}?text=${encodeURIComponent(msg)}`,
    "_blank",
  );
}

// ─── order card ───────────────────────────────────────────────────────────

function orderAge(o: OrderFull) {
  const hrs = (Date.now() - o.createdAt) / 3_600_000;
  if (hrs < 1) return `${Math.round(hrs * 60)}m ago`;
  if (hrs < 24) return `${Math.round(hrs)}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function isPriority(o: OrderFull) {
  const hrs = (Date.now() - o.createdAt) / 3_600_000;
  return (
    o.total >= 500 ||
    (o.paymentMethod === "cod" && o.fulfillmentStatus === "processing") ||
    (hrs > 48 && o.fulfillmentStatus === "processing")
  );
}

// ─── main component ────────────────────────────────────────────────────────

type ViewMode = "list" | "kanban";

export default function Orders({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [payment, setPayment] = useState<PaymentStatus | "all">("all");
  const [fulfillment, setFulfillment] = useState<FulfillmentStatus | "all">("all");
  const [open, setOpen] = useState<OrderFull | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState<OrderNote[]>([]);
  const [noteDraft, setNoteDraft] = useState("");
  const [tracking, setTracking] = useState({ trackingNumber: "", carrier: "", shippingNote: "" });
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundReason, setRefundReason] = useState("");
  const [refundRestock, setRefundRestock] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>("list");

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

  // Kanban lanes
  const lanes: { status: FulfillmentStatus; label: string; color: string }[] = [
    { status: "processing", label: "Processing", color: "border-amber-400" },
    { status: "shipped", label: "Shipped", color: "border-sky-400" },
    { status: "delivered", label: "Delivered", color: "border-emerald-400" },
    { status: "cancelled", label: "Cancelled", color: "border-muted-foreground" },
  ];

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

  useEffect(() => {
    if (!active) {
      setNotes([]);
      setNoteDraft("");
      return;
    }
    setTracking({
      trackingNumber: (active as any).trackingNumber ?? "",
      carrier: (active as any).carrier ?? "",
      shippingNote: (active as any).shippingNote ?? "",
    });
    q(api.orders.notesFor, { key: k, orderId: active._id as any })
      .then((r) => setNotes(r as OrderNote[]))
      .catch(() => setNotes([]));
  }, [active, k]);

  // ── order card (shared between list and kanban) ──
  function OrderCard({ o, compact = false }: { o: OrderFull; compact?: boolean }) {
    const priority = isPriority(o);
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen(o)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setOpen(o); }}
        className={`${cardCls} cursor-pointer p-4 text-left transition hover:border-accent ${priority ? "ring-2 ring-amber-400/50" : ""}`}
      >
        {/* header row */}
        <div className="mb-2 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                setSelected((prev) => {
                  const next = new Set(prev);
                  if (next.has(o.reference)) next.delete(o.reference);
                  else next.add(o.reference);
                  return next;
                })
              }
              className="text-muted-foreground hover:text-accent"
              aria-label="Select order"
            >
              {selected.has(o.reference) ? (
                <CheckSquare className="h-4 w-4" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>
            {priority && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                Priority
              </span>
            )}
          </div>
          <span className="text-xs text-muted-foreground">{orderAge(o)}</span>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-display text-xl">
              {money(o.total)}{" "}
              <span className="text-sm text-muted-foreground">· {o.customer.name || "Customer"}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {o.reference} · {methodLabel[o.paymentMethod]}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={paymentTone(o.paymentStatus)}>{o.paymentStatus}</Badge>
            {!compact && <Badge tone={fulfillmentTone(o.fulfillmentStatus)}>{o.fulfillmentStatus}</Badge>}
          </div>
        </div>

        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <Package className="h-3.5 w-3.5 shrink-0" />
          <span className="line-clamp-1">
            {o.items.map((i) => `${i.qty}× ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}`).join(", ")}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {o.customer.email} · {o.customer.city}
        </p>

        {/* Quick actions – stop propagation so row click doesn't fire */}
        <div className="mt-3" onClick={(e) => e.stopPropagation()}>
          {actions(o, true)}
        </div>
      </div>
    );
  }

  // ─── kanban board ───
  function KanbanBoard() {
    return (
      <div className="grid gap-4 lg:grid-cols-4">
        {lanes.map((lane) => {
          const laneOrders = shown.filter((o) => o.fulfillmentStatus === lane.status);
          return (
            <div key={lane.status} className={`${cardCls} overflow-hidden border-t-4 ${lane.color}`}>
              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
                <span className="text-sm font-semibold">{lane.label}</span>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                  {laneOrders.length}
                </span>
              </div>
              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-3">
                {laneOrders.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">Empty</p>
                ) : (
                  laneOrders.map((o) => <OrderCard key={o._id} o={o} compact />)
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // ─── list view ───
  function ListView() {
    return shown.length === 0 ? (
      <div className={cardCls}>
        <Empty title="No orders found" hint="Try clearing a filter or search term." />
      </div>
    ) : (
      <div className="grid gap-4 lg:grid-cols-2">
        {shown.map((o) => <OrderCard key={o._id} o={o} />)}
      </div>
    );
  }

  // ─── summary counts ───
  const counts = useMemo(
    () => ({
      processing: data.orders.filter((o) => o.fulfillmentStatus === "processing").length,
      shipped: data.orders.filter((o) => o.fulfillmentStatus === "shipped").length,
      pendingPayment: data.orders.filter((o) => o.paymentStatus === "pending").length,
    }),
    [data.orders],
  );

  return (
    <Panel
      title="Orders"
      subtitle={`${data.orders.length} orders on record`}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {/* view toggle */}
          <div className="flex rounded-xl border border-border bg-card p-0.5">
            <button
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <ClipboardList className="h-3.5 w-3.5" /> List
            </button>
            <button
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${viewMode === "kanban" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Kanban className="h-3.5 w-3.5" /> Board
            </button>
          </div>
          <button
            onClick={() => exportCSV(shown)}
            className={btnAltCls}
            title="Export filtered orders as CSV"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      }
    >
      {/* quick KPI chips */}
      <div className="flex flex-wrap gap-2">
        {counts.pendingPayment > 0 && (
          <button
            onClick={() => { setPayment("pending"); setFulfillment("all"); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-200"
          >
            {counts.pendingPayment} pending payment
          </button>
        )}
        {counts.processing > 0 && (
          <button
            onClick={() => { setFulfillment("processing"); setPayment("all"); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800 transition hover:bg-sky-200"
          >
            {counts.processing} to ship
          </button>
        )}
        {counts.shipped > 0 && (
          <button
            onClick={() => { setFulfillment("shipped"); setPayment("all"); }}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-200"
          >
            {counts.shipped} in transit
          </button>
        )}
      </div>

      {/* filters */}
      <div className={`${cardCls} p-4`}>
        <Toolbar>
          <SearchBox value={find} onChange={setFind} placeholder="Search reference, customer or phone" />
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
          {(payment !== "all" || fulfillment !== "all" || find) && (
            <button
              onClick={() => { setPayment("all"); setFulfillment("all"); setFind(""); }}
              className={btnAltCls}
            >
              Clear filters
            </button>
          )}
        </Toolbar>
      </div>

      {/* bulk action bar */}
      {selected.size > 0 && (
        <div className={`${cardCls} flex flex-wrap items-center gap-3 p-4`}>
          <span className="text-sm font-medium">{selected.size} selected</span>
          <button
            onClick={() =>
              void run(
                () => m(api.orders.bulkSettle, { key: k, references: [...selected], fulfillmentStatus: "shipped" }),
                "Marked as shipped",
              ).then(() => setSelected(new Set()))
            }
            className={btnCls}
          >
            Mark shipped
          </button>
          <button
            onClick={() =>
              void run(
                () => m(api.orders.bulkSettle, { key: k, references: [...selected], fulfillmentStatus: "delivered" }),
                "Marked as delivered",
              ).then(() => setSelected(new Set()))
            }
            className={btnAltCls}
          >
            Mark delivered
          </button>
          <button onClick={() => setSelected(new Set())} className={btnAltCls}>
            Clear
          </button>
        </div>
      )}

      {/* main view */}
      {viewMode === "kanban" ? <KanbanBoard /> : <ListView />}

      {/* ── order detail drawer ── */}
      <Drawer
        open={Boolean(active)}
        onClose={() => setOpen(null)}
        title={active ? `Order ${active.reference}` : "Order"}
        subtitle={active ? `Placed ${dateTimeLabel(active.createdAt)}` : undefined}
      >
        {active && (
          <div className="space-y-6 text-sm">
            {/* status badges */}
            <div className="flex flex-wrap gap-2">
              <Badge tone={paymentTone(active.paymentStatus)}>Payment: {active.paymentStatus}</Badge>
              <Badge tone={fulfillmentTone(active.fulfillmentStatus)}>Fulfilment: {active.fulfillmentStatus}</Badge>
              {active.paidAt && <Badge tone="success">Paid {dateLabel(active.paidAt)}</Badge>}
            </div>

            {/* quick utility buttons */}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => openPrintSlip(active)}
                className={btnAltCls}
                title="Print packing slip"
              >
                <Printer className="h-4 w-4" /> Print slip
              </button>
              <button
                onClick={() => whatsappNotify(active)}
                className={btnAltCls}
                title="Send WhatsApp shipping notification"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp notify
              </button>
            </div>

            {/* customer */}
            <div className="grid gap-4 rounded-2xl bg-muted/50 p-4 sm:grid-cols-2">
              <Field label="Customer"><span className="font-medium">{active.customer.name || "—"}</span></Field>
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

            {/* line items */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Items</p>
              <div className="divide-y divide-border rounded-2xl border border-border">
                {active.items.map((item, i) => (
                  <div key={`${item.slug}-${i}`} className="flex items-center gap-3 p-3">
                    {item.image && (
                      <img src={item.image} alt="" className="h-12 w-12 rounded-xl border border-border object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.qty} × {money(item.unitPrice)}{item.variantLabel ? ` · ${item.variantLabel}` : ""}
                      </p>
                    </div>
                    <span className="tabular font-semibold">{money(item.qty * item.unitPrice)}</span>
                  </div>
                ))}
                {active.items.length === 0 && <p className="p-4 text-muted-foreground">No line items.</p>}
              </div>
            </div>

            {/* order totals */}
            <div className="space-y-1.5 rounded-2xl border border-border p-4">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span><span className="tabular">{money(active.subtotal)}</span>
              </div>
              {active.discount ? (
                <div className="flex justify-between text-muted-foreground">
                  <span>Discount</span><span className="tabular">−{money(active.discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-muted-foreground">
                <span>Shipping</span>
                <span className="tabular">{active.shipping ? money(active.shipping) : "Free"}</span>
              </div>
              {active.tax ? (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tax</span><span className="tabular">{money(active.tax)}</span>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <span>Total</span><span className="tabular">{money(active.total)}</span>
              </div>
              <p className="pt-1 text-xs text-muted-foreground">Paid via {methodLabel[active.paymentMethod]}</p>
            </div>

            {/* status actions */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Update order</p>
              {actions(active)}
            </div>

            {/* tracking */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tracking</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  placeholder="Tracking number"
                  value={tracking.trackingNumber}
                  onChange={(e) => setTracking({ ...tracking, trackingNumber: e.target.value })}
                />
                <input
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  placeholder="Carrier"
                  value={tracking.carrier}
                  onChange={(e) => setTracking({ ...tracking, carrier: e.target.value })}
                />
                <input
                  className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  placeholder="Shipping note"
                  value={tracking.shippingNote}
                  onChange={(e) => setTracking({ ...tracking, shippingNote: e.target.value })}
                />
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() =>
                    void run(
                      () =>
                        m(api.orders.updateTracking, {
                          key: k,
                          reference: active.reference,
                          ...(tracking.trackingNumber ? { trackingNumber: tracking.trackingNumber } : {}),
                          ...(tracking.carrier ? { carrier: tracking.carrier } : {}),
                          ...(tracking.shippingNote ? { shippingNote: tracking.shippingNote } : {}),
                        } as any),
                      "Tracking saved",
                    )
                  }
                  className={btnAltCls}
                >
                  <Truck className="h-4 w-4" /> Save tracking
                </button>
                {tracking.carrier || tracking.trackingNumber ? (
                  <button
                    onClick={() => whatsappNotify(active)}
                    className={btnAltCls}
                  >
                    <MessageCircle className="h-4 w-4" /> Notify customer
                  </button>
                ) : null}
              </div>
            </div>

            {/* internal notes */}
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Internal notes</p>
              {notes.length > 0 && (
                <div className="mb-3 space-y-2">
                  {notes.map((n) => (
                    <div key={n._id} className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
                      <p className="whitespace-pre-wrap">{n.note}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{dateTimeLabel(n.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
              <textarea
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                rows={2}
                placeholder="Add an internal note…"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
              />
              <button
                onClick={() =>
                  void run(
                    () => m(api.orders.addNote, { key: k, orderId: active._id as any, note: noteDraft }),
                    "Note added",
                  ).then((ok) => {
                    if (ok) {
                      setNoteDraft("");
                      q(api.orders.notesFor, { key: k, orderId: active!._id as any })
                        .then((r) => setNotes(r as OrderNote[]))
                        .catch(() => {});
                    }
                  })
                }
                disabled={!noteDraft.trim()}
                className={`${btnCls} mt-2`}
              >
                Add note
              </button>
            </div>

            {/* refund */}
            {active.paymentStatus === "paid" && (
              <div className={`${cardCls} space-y-3 p-4`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Refund order</p>
                {!refundOpen ? (
                  <button onClick={() => setRefundOpen(true)} className={btnDangerCls}>
                    Refund…
                  </button>
                ) : (
                  <>
                    <textarea
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                      rows={2}
                      placeholder="Reason (optional)"
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={refundRestock}
                        onChange={(e) => setRefundRestock(e.target.checked)}
                      />
                      Restock items
                    </label>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          void run(
                            () =>
                              m(api.orders.refund, {
                                key: k,
                                reference: active.reference,
                                ...(refundReason ? { reason: refundReason } : {}),
                                restock: refundRestock,
                              }),
                            "Order refunded",
                          ).then((ok) => {
                            if (ok) { setRefundOpen(false); setRefundReason(""); }
                          })
                        }
                        className={btnDangerCls}
                      >
                        Confirm refund
                      </button>
                      <button onClick={() => setRefundOpen(false)} className={btnAltCls}>
                        Cancel
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {active.restocked && (
              <p className="text-xs text-muted-foreground">Stock was returned when this order was cancelled.</p>
            )}
          </div>
        )}
      </Drawer>
    </Panel>
  );
}

// inline Field to avoid import cycle
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm">{children}</div>
    </div>
  );
}
