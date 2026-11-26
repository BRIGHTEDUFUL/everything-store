import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Search, Package, CheckCircle2, Clock, Truck, Copy, ExternalLink, Printer, MessageCircle, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Shell } from "@/components/Shell";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { api, q, type Order, type Settings } from "@/lib/admin-api";
import { resolveProductImage } from "@/lib/category-images";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/track")({
  head: () => ({
    meta: [
      { name: "description", content: "Track your Akoma Market order delivery status, view items and download invoices." },
      { property: "og:title", content: "Track Order — Akoma Market" },
      { property: "og:description", content: "Track your Akoma Market order delivery status, view items and download invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
      { title: "Track Your Order — Akoma Market" },
    ],
  }),
  component: TrackPage,
});

export function TrackPage() {
  useCurrency();
  const [refInput, setRefInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    q(api.settings.get, {})
      .then((s: Settings | null) => setSettings(s))
      .catch(() => {});

    const params = new URLSearchParams(window.location.search);
    const initialRef = params.get("ref");
    if (initialRef) {
      setRefInput(initialRef);
      fetchOrder(initialRef, params.get("email") || undefined);
    }
  }, []);

  async function fetchOrder(ref: string, email?: string) {
    if (!ref.trim()) {
      setError("Please enter your order reference.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await q(api.orders.lookup, {
        reference: ref.trim(),
        email: email?.trim() || undefined,
      });
      if (!res) {
        setOrder(null);
        setError("Order not found. Please double-check your order reference or email.");
      } else {
        setOrder(res);
        setError("");
        // Update URL cleanly without full reload
        const url = new URL(window.location.href);
        url.searchParams.set("ref", res.reference);
        window.history.replaceState({}, "", url.toString());
      }
    } catch (err) {
      setError((err as Error).message ?? "Could not find order.");
      setOrder(null);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    fetchOrder(refInput, emailInput);
  }

  function copyTrackingLink() {
    if (!order) return;
    const url = `${window.location.origin}/track?ref=${order.reference}`;
    navigator.clipboard.writeText(url);
    toast.success("Tracking link copied to clipboard!");
  }

  const steps = [
    {
      title: "Order Placed",
      desc: order ? new Date(order.createdAt).toLocaleDateString("en-GH", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "",
      done: true,
      active: order?.fulfillmentStatus === "processing" && order?.paymentStatus === "pending",
    },
    {
      title: "Payment",
      desc: order?.paymentStatus === "paid" ? "Confirmed" : "Pending",
      done: order?.paymentStatus === "paid",
      active: order?.paymentStatus === "pending",
    },
    {
      title: "Processing",
      desc: "Packed at warehouse",
      done: order?.fulfillmentStatus === "shipped" || order?.fulfillmentStatus === "delivered",
      active: order?.fulfillmentStatus === "processing" && order?.paymentStatus === "paid",
    },
    {
      title: "Shipped",
      desc: order?.carrier ? `${order.carrier}${order.trackingNumber ? ` · ${order.trackingNumber}` : ""}` : "On the way",
      done: order?.fulfillmentStatus === "delivered",
      active: order?.fulfillmentStatus === "shipped",
    },
    {
      title: "Delivered",
      desc: order?.fulfillmentStatus === "delivered" ? "Arrived" : "Final destination",
      done: order?.fulfillmentStatus === "delivered",
      active: false,
    },
  ];

  return (
    <Shell>
      <section className="mx-auto max-w-4xl px-5 pt-14 pb-16">
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Order Status & Tracking
          </p>
          <h1 className="mt-3 font-display text-5xl md:text-6xl">
            Track your <em className="text-accent">order.</em>
          </h1>
          <p className="mx-auto mt-4 max-w-md text-muted-foreground text-sm">
            Enter your order reference (starts with EDY-) and optional email to view real-time delivery status and invoices.
          </p>
        </div>

        {/* Lookup Form */}
        <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-6 shadow-soft">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Order Reference
              </label>
              <div className="relative">
                <Search className="absolute left-4 top-3.5 h-4 w-4 text-muted-foreground" />
                <input
                  required
                  type="text"
                  placeholder="e.g. EDY-202611-ABC12345"
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                  className="w-full rounded-2xl border border-border bg-background py-3 pl-11 pr-4 text-sm uppercase tracking-wider outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Customer Email (Optional verification)
              </label>
              <input
                type="email"
                placeholder="The email used at checkout"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              disabled={busy}
              type="submit"
              className="w-full rounded-full bg-primary py-3.5 text-sm font-medium text-primary-foreground transition hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
            >
              {busy ? "Checking status…" : "Track Order"}
            </button>
          </form>
        </div>

        {/* Order Details View */}
        {order && (
          <div className="mt-12 space-y-8 animate-in fade-in duration-500">
            {/* Header Card */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-6 shadow-soft">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl font-semibold">Order {order.reference}</span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                      order.paymentStatus === "paid"
                        ? "bg-emerald-100 text-emerald-800"
                        : order.paymentStatus === "pending"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-destructive/15 text-destructive"
                    }`}
                  >
                    {order.paymentStatus}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Placed on {new Date(order.createdAt).toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric" })} · {order.items.length} {order.items.length === 1 ? "item" : "items"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={copyTrackingLink}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium transition hover:border-primary"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </button>
                <Link
                  to="/invoice/$reference"
                  params={{ reference: order.reference }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-2 text-xs font-medium transition hover:border-primary"
                >
                  <Printer className="h-3.5 w-3.5" /> Invoice
                </Link>
                <a
                  href={`https://wa.me/233553439161?text=${encodeURIComponent(`Hi Akoma Market, I have a question about my order ${order.reference}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Help
                </a>
              </div>
            </div>

            {/* Stepper Card */}
            <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
              <h2 className="mb-6 font-display text-2xl">Delivery Progress</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
                {steps.map((st, i) => (
                  <div key={st.title} className="relative flex flex-col items-center text-center">
                    <div
                      className={`grid h-10 w-10 place-items-center rounded-full transition ${
                        st.done
                          ? "bg-primary text-primary-foreground"
                          : st.active
                            ? "border-2 border-accent bg-accent/15 text-accent animate-pulse"
                            : "border border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {st.done ? (
                        <CheckCircle2 className="h-5 w-5" />
                      ) : st.active ? (
                        <Clock className="h-5 w-5" />
                      ) : (
                        <Package className="h-4 w-4" />
                      )}
                    </div>
                    <p className="mt-3 text-xs font-semibold">{st.title}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{st.desc}</p>
                  </div>
                ))}
              </div>

              {order.carrier && (
                <div className="mt-6 rounded-2xl bg-muted/60 p-4 text-xs text-muted-foreground flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-accent" />
                    <span>Dispatched via <strong>{order.carrier}</strong></span>
                  </div>
                  {order.trackingNumber && (
                    <span>Tracking #: <strong className="text-foreground">{order.trackingNumber}</strong></span>
                  )}
                </div>
              )}
            </div>

            {/* Items & Address Grid */}
            <div className="grid gap-6 sm:grid-cols-2">
              {/* Items Card */}
              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft">
                <h3 className="mb-4 font-display text-xl">Purchased Items</h3>
                <div className="space-y-3 divide-y divide-border/60">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex gap-3 pt-3 first:pt-0">
                      <img
                        src={resolveProductImage({ image: item.image, slug: item.slug })}
                        alt={item.name}
                        className="h-14 w-12 rounded-xl object-cover"
                      />
                      <div className="flex-1 text-xs">
                        <p className="font-semibold">{item.name}</p>
                        {item.variantLabel && (
                          <p className="text-muted-foreground">{item.variantLabel}</p>
                        )}
                        <p className="text-muted-foreground mt-0.5">
                          {item.qty} × {money(item.unitPrice)}
                        </p>
                      </div>
                      <p className="text-xs font-semibold">{money(item.qty * item.unitPrice)}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-xs">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{money(order.subtotal)}</span>
                  </div>
                  {Boolean(order.discount) && (
                    <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                      <span>Discount</span>
                      <span>-{money(order.discount!)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span>{order.shipping === 0 ? "Free" : money(order.shipping)}</span>
                  </div>
                  <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
                    <span>Total</span>
                    <span>{money(order.total)}</span>
                  </div>
                </div>
              </div>

              {/* Delivery & Payment Card */}
              <div className="rounded-3xl border border-border bg-card p-6 shadow-soft space-y-6">
                <div>
                  <h3 className="mb-2 font-display text-xl">Shipping Details</h3>
                  <p className="text-xs font-medium text-foreground">{order.customer.name}</p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {order.customer.address}, {order.customer.city}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{order.customer.phone}</p>
                </div>

                <div className="border-t border-border pt-4">
                  <h3 className="mb-2 font-display text-xl">Payment Details</h3>
                  <p className="text-xs text-muted-foreground">
                    Method: <strong className="text-foreground uppercase">{order.paymentMethod}</strong>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Contact Email: <strong className="text-foreground">{order.customer.email}</strong>
                  </p>
                  {order.paidAt && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                      Paid on {new Date(order.paidAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </Shell>
  );
}
