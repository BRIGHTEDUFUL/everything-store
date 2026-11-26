import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Shell } from "@/components/Shell";
import { q } from "@/lib/admin-api";
import { api } from "../../convex/_generated/api";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import type { Order } from "@/lib/admin-api";

export const Route = createFileRoute("/invoice/$reference")({
  head: () => ({ meta: [
    { title: "Invoice · Akoma Market" },
    { name: "description", content: "View and print your Akoma Market order invoice." },
    { property: "og:title", content: "Invoice · Akoma Market" },
    { property: "og:description", content: "View and print your Akoma Market order invoice." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: InvoicePage,
});

function InvoicePage() {
  useCurrency();
  const { reference } = Route.useParams();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);

  useEffect(() => {
    q(api.orders.getByReference, { reference })
      .then((o) => setOrder(o as Order | null))
      .catch(() => setOrder(null));
  }, [reference]);

  if (order === undefined)
    return (
      <Shell>
        <p className="p-10 text-center">Loading…</p>
      </Shell>
    );
  if (!order)
    return (
      <Shell>
        <p className="p-10 text-center">Order not found.</p>
      </Shell>
    );

  return (
    <Shell>
      <div className="mx-auto max-w-2xl px-5 py-10 print:py-0">
        <div className="mb-6 flex items-center justify-between print:hidden">
          <h1 className="font-display text-3xl">Invoice</h1>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm"
          >
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
        <div className="space-y-4 rounded-2xl border border-border bg-card p-6 print:border-0">
          <div className="flex justify-between">
            <div>
              <p className="font-display text-2xl">Akoma Market.</p>
              <p className="text-xs text-muted-foreground">Invoice {order.reference} · Curated with heart</p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <p>Date: {new Date(order.createdAt).toLocaleDateString()}</p>
              <p>
                Status: {order.paymentStatus} / {order.fulfillmentStatus}
              </p>
            </div>
          </div>
          <div className="border-t border-border pt-4 text-sm">
            <p className="font-medium">{order.customer.name}</p>
            <p>{order.customer.email}</p>
            <p>{order.customer.phone}</p>
            <p>
              {order.customer.address}, {order.customer.city}
            </p>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="py-2">Item</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Price</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {order.items.map((i, idx) => (
                <tr key={idx}>
                  <td className="py-2">
                    {i.name}
                    {i.variantLabel ? ` (${i.variantLabel})` : ""}
                  </td>
                  <td className="py-2 text-right">{i.qty}</td>
                  <td className="py-2 text-right">{money(i.unitPrice)}</td>
                  <td className="py-2 text-right">{money(i.qty * i.unitPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="space-y-1 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{money(order.subtotal)}</span>
            </div>
            {Boolean(order.discount) && (
              <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                <span>Discount</span>
                <span>-{money(order.discount!)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Shipping</span>
              <span>{order.shipping ? money(order.shipping) : "Free"}</span>
            </div>
            {order.tax ? (
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{money(order.tax)}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <span>Total</span>
              <span>{money(order.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
