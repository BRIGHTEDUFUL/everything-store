import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Shell } from "@/components/Shell";
import { useCustomerAuth } from "@/lib/customer-auth";
import { q, api } from "@/lib/admin-api";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { resolveProductImage } from "@/lib/category-images";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "My Account — Akoma Market" },
      { name: "description", content: "View your Akoma Market account orders and profile." },
      { property: "og:title", content: "My Account — Akoma Market" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  useCurrency();
  const { customer, token, logout, loading } = useCustomerAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  useEffect(() => {
    if (!loading && !customer) {
      navigate({ to: "/login" });
    }
  }, [customer, loading, navigate]);

  useEffect(() => {
    if (!token) return;
    setOrdersLoading(true);
    q(api.customerAuth.myOrders, { token })
      .then((o: any) => setOrders(o ?? []))
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }, [token]);

  if (loading || !customer) return null;

  const statusColor: Record<string, string> = {
    paid: "bg-emerald-100 text-emerald-800",
    pending: "bg-amber-100 text-amber-800",
    failed: "bg-destructive/15 text-destructive",
    refunded: "bg-muted text-muted-foreground",
  };

  return (
    <Shell>
      <section className="mx-auto max-w-4xl px-5 pt-14 pb-10">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl md:text-6xl">
              Hello, <em className="text-accent">{customer.name.split(" ")[0]}.</em>
            </h1>
            <p className="mt-2 text-muted-foreground">{customer.email}</p>
          </div>
          <button
            onClick={async () => {
              await logout();
              navigate({ to: "/" });
            }}
            className="rounded-full border border-border px-5 py-2 text-sm transition hover:border-primary"
          >
            Sign out
          </button>
        </div>

        {(customer.tags?.includes("admin") || customer.email === "admin@everydaystore.com") && (
          <div className="mb-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-accent/40 bg-accent/10 p-6">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-accent-foreground font-bold">
                ✓
              </span>
              <div>
                <p className="font-semibold text-foreground">Store Administrator</p>
                <p className="text-xs text-muted-foreground">You have full store owner & management access.</p>
              </div>
            </div>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition hover:bg-accent hover:text-accent-foreground"
            >
              Open Owner Console →
            </Link>
          </div>
        )}

        <h2 className="mb-6 font-display text-3xl">Your orders</h2>
        {ordersLoading && <p className="text-muted-foreground">Loading orders…</p>}
        {!ordersLoading && orders.length === 0 && (
          <div className="rounded-3xl bg-card p-10 text-center shadow-soft">
            <p className="text-muted-foreground">You haven't placed any orders yet.</p>
            <Link
              to="/shop"
              className="mt-5 inline-block rounded-full bg-primary px-7 py-3 text-sm text-primary-foreground"
            >
              Start shopping
            </Link>
          </div>
        )}
        <div className="space-y-4">
          {orders.map((o: any) => (
            <div key={o._id} className="rounded-3xl bg-card p-6 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-base">Order {o.reference}</p>
                  <p className="text-xs text-muted-foreground">
                    Placed {new Date(o.createdAt).toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric" })}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                      statusColor[o.paymentStatus] ?? "bg-muted"
                    }`}
                  >
                    {o.paymentStatus}
                  </span>
                  <span className="font-semibold">{money(o.total)}</span>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4">
                {o.items.map((item: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <img src={resolveProductImage({ image: item.image, slug: item.slug || item.productSlug })} alt="" className="h-12 w-10 rounded-lg object-cover" />
                    <span>
                      {item.name} × {item.qty}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-4 pt-2">
                <Link to="/order/$id" params={{ id: o.reference }} className="text-sm underline hover:text-accent">
                  Order status & tracking →
                </Link>
                <Link to="/invoice/$reference" params={{ reference: o.reference }} className="text-sm underline hover:text-accent">
                  View invoice →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </Shell>
  );
}
