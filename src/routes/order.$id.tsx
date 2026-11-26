import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, Printer, Search, MessageCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Shell } from "@/components/Shell";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { act, api, q, type Order, type Settings } from "@/lib/admin-api";
import { methodLabel, paymentDetails } from "@/lib/payment-info";
import { resolveProductImage } from "@/lib/category-images";

export const Route = createFileRoute("/order/$id")({
  head: () => ({
    meta: [
      { name: "description", content: "View your Akoma Market order confirmation, payment details and delivery status." },
      { property: "og:title", content: "Your order — Akoma Market" },
      { property: "og:description", content: "View your Akoma Market order confirmation, payment details and delivery status." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Your order — Akoma Market" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderPage,
});

const badge: Record<Order["paymentStatus"], string> = {
  paid: "bg-emerald-100 text-emerald-800",
  pending: "bg-amber-100 text-amber-800",
  failed: "bg-destructive/15 text-destructive",
  refunded: "bg-muted text-muted-foreground",
};

function OrderPage() {
  useCurrency();
  const { id } = Route.useParams();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [verifying, setVerifying] = useState(false);

  const load = () =>
    q(api.orders.getByReference, { reference: id })
      .then((o: Order | null) => setOrder(o))
      .catch(() => setOrder(null));

  useEffect(() => {
    load();
    q(api.settings.get, {})
      .then((s: Settings | null) => setSettings(s))
      .catch(() => { });
  }, [id]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("paystack") !== "1") return;
    setVerifying(true);
    act("paystack:verify", { reference: id })
      .catch(() => undefined)
      .finally(() => {
        setVerifying(false);
        load();
      });
  }, [id]);

  if (order === undefined) {
    return (
      <Shell>
        <p className="mx-auto max-w-2xl px-5 py-24 text-center text-muted-foreground">
          Loading your order…
        </p>
      </Shell>
    );
  }
  if (order === null) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl px-5 py-24 text-center">
          <h1 className="font-display text-5xl">Order not found</h1>
          <p className="mt-4 text-muted-foreground">
            Check the reference and try again, or contact us with your details.
          </p>
          <Link
            to="/"
            className="mt-8 inline-block rounded-full bg-primary px-7 py-3 text-primary-foreground"
          >
            Back to shop
          </Link>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <section className="mx-auto max-w-3xl px-5 pt-14 pb-10">
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Back to shop
        </Link>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <h1 className="font-display text-5xl md:text-6xl">
            Thank you{order.customer.name ? `, ${order.customer.name.split(" ")[0]}` : ""}!
          </h1>
          <span
            className={`rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-wider ${badge[order.paymentStatus]}`}
          >
            {order.paymentStatus}
          </span>
        </div>

        {verifying && (
          <p className="mt-6 rounded-2xl bg-muted p-4 text-sm">
            Verifying your Paystack payment… this can take a few seconds.
          </p>
        )}

        <p className="mt-4 text-muted-foreground">
          Your order reference is <strong className="text-foreground">{order.reference}</strong>.
          Keep it handy — you'll use it for any questions about this order.
        </p>

        {/* Action Toolbar */}
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              toast.success("Order link copied to clipboard!");
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition hover:border-primary"
          >
            <Copy className="h-3.5 w-3.5" /> Copy Link
          </button>
          <Link
            to="/track"
            search={{ ref: order.reference }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition hover:border-primary"
          >
            <Search className="h-3.5 w-3.5" /> Track Status
          </Link>
          <Link
            to="/invoice/$reference"
            params={{ reference: order.reference }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-medium transition hover:border-primary"
          >
            <Printer className="h-3.5 w-3.5" /> View Invoice
          </Link>
          <a
            href={`https://wa.me/233553439161?text=${encodeURIComponent(`Hi Akoma Market, I have a question about my order ${order.reference}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366] px-4 py-2 text-xs font-medium text-white transition hover:opacity-90"
          >
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Support
          </a>
        </div>

        {order.paymentStatus === "pending" && (
          <div className="mt-8 rounded-3xl border border-amber-300 bg-amber-50 p-6 text-sm">
            <h2 className="font-display text-2xl text-amber-900">Complete your payment</h2>
            <p className="mt-2 text-amber-900">{paymentDetails(order.paymentMethod, settings)}</p>
            <p className="mt-3 font-semibold text-amber-900">Amount to pay: {money(order.total)}</p>
            {order.paymentMethod !== "paystack" && (
              <p className="mt-2 text-amber-800">
                We'll mark your order as paid once we confirm receipt. You can refresh this page to
                check the status.
              </p>
            )}
          </div>
        )}

        {order.paymentStatus === "paid" && (
          <p className="mt-8 rounded-3xl bg-emerald-50 p-6 text-sm text-emerald-900">
            Payment received. We're getting your order ready — status:{" "}
            <strong>{order.fulfillmentStatus}</strong>.
          </p>
        )}

        <div className="mt-10 rounded-3xl bg-card p-6 shadow-soft">
          <h2 className="mb-6 font-display text-3xl">Your items</h2>
          <div className="space-y-4">
            {order.items.map((item) => (
              <div key={item.slug} className="flex gap-4">
                <img src={resolveProductImage({ image: item.image, slug: item.slug })} alt="" className="h-20 w-16 rounded-xl object-cover" />
                <div className="flex-1 text-sm">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-muted-foreground">
                    Qty {item.qty} × {money(item.unitPrice)}
                  </p>
                </div>
                <p className="text-sm">{money(item.qty * item.unitPrice)}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 space-y-2 border-t border-border pt-6 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{money(order.subtotal)}</span>
            </div>
            {Boolean(order.discount) && (
              <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span>-{money(order.discount!)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping</span>
              <span>{order.shipping === 0 ? "Free" : money(order.shipping)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold">
              <span>Total</span>
              <span>{money(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-3xl bg-muted p-6 text-sm">
            <h3 className="font-display text-2xl">Delivery</h3>
            <p className="mt-3">{order.customer.name}</p>
            <p className="text-muted-foreground">
              {order.customer.address}, {order.customer.city}
            </p>
            <p className="text-muted-foreground">{order.customer.phone}</p>
          </div>
          <div className="rounded-3xl bg-muted p-6 text-sm">
            <h3 className="font-display text-2xl">Payment</h3>
            <p className="mt-3">{methodLabel[order.paymentMethod]}</p>
            <p className="text-muted-foreground">{order.customer.email}</p>
            {order.paidAt && (
              <p className="text-muted-foreground">
                Paid {new Date(order.paidAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      </section>
    </Shell>
  );
}
