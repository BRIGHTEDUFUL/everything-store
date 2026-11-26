import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CreditCard, Smartphone, Landmark, Banknote, Check, Tag, X, ChevronDown, ChevronUp, ShoppingBag } from "lucide-react";
import { Shell } from "@/components/Shell";
import { useCart } from "@/lib/cart";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import { act, api, m, q, type PaymentMethod, type Settings } from "@/lib/admin-api";
import { paymentDetails } from "@/lib/payment-info";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { name: "description", content: "Complete your Akoma Market order and choose your payment and delivery details." },
      { property: "og:title", content: "Checkout — Akoma Market" },
      { property: "og:description", content: "Complete your Akoma Market order and choose your payment and delivery details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Checkout — Akoma Market" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

const methods: { id: PaymentMethod; label: string; hint: string; icon: typeof CreditCard }[] = [
  { id: "paystack", label: "Paystack", hint: "Card or bank — hosted checkout", icon: CreditCard },
  { id: "mtn-momo", label: "MTN MoMo", hint: "Mobile money", icon: Smartphone },
  { id: "telecel-cash", label: "Telecel Cash", hint: "Mobile money", icon: Smartphone },
  { id: "airteltigo-money", label: "AirtelTigo Money", hint: "Mobile money", icon: Smartphone },
  { id: "bank", label: "Bank Transfer", hint: "Direct deposit", icon: Landmark },
  { id: "cod", label: "Cash on Delivery", hint: "Pay when it arrives", icon: Banknote },
];

const input =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

function Checkout() {
  const { lines, total, clear } = useCart();
  const currency = useCurrency();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("paystack");
  const [showMobileSummary, setShowMobileSummary] = useState(false);
  const [form, setForm] = useState({
    email: "",
    name: "",
    phone: "",
    address: "",
    city: "",
    note: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState("");
  const [promoSuccess, setPromoSuccess] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discount: number;
    freeShipping: boolean;
    description?: string;
    type?: string;
    value?: number;
  } | null>(null);

  useEffect(() => {
    q(api.settings.get, {})
      .then((r: Settings | null) => setSettings(r))
      .catch(() => {});
  }, []);

  // Re-validate applied promo if cart total changes
  useEffect(() => {
    if (appliedPromo && total > 0) {
      q(api.promos.validate, { code: appliedPromo.code, subtotal: total })
        .then((res: any) => {
          if (res?.valid) {
            setAppliedPromo(res);
          } else {
            setAppliedPromo(null);
            setPromoError(res?.message || "Promo code is no longer applicable.");
          }
        })
        .catch(() => {});
    }
  }, [total]);

  async function applyPromo() {
    if (!promoCodeInput.trim()) return;
    setPromoBusy(true);
    setPromoError("");
    setPromoSuccess("");
    try {
      const res: any = await q(api.promos.validate, {
        code: promoCodeInput.trim(),
        subtotal: total,
      });
      if (res?.valid) {
        setAppliedPromo(res);
        setPromoSuccess(res.message || `${res.code} applied!`);
        setPromoCodeInput("");
      } else {
        setPromoError(res?.message || "Invalid promo code.");
      }
    } catch (err) {
      setPromoError((err as Error).message ?? "Could not validate promo code.");
    } finally {
      setPromoBusy(false);
    }
  }

  const discountAmount = appliedPromo ? appliedPromo.discount : 0;
  const discountedSubtotal = Math.max(0, total - discountAmount);
  const freeShipping = appliedPromo?.freeShipping || discountedSubtotal >= (settings?.freeShipping ?? 500);
  const shipping = !lines.length || freeShipping ? 0 : (settings?.shippingFee ?? 50);
  const tax = settings?.taxRate ? Math.round(discountedSubtotal * settings.taxRate * 100) / 100 : 0;
  const grand = discountedSubtotal + shipping + tax;
  const closed = settings?.open === false;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!lines.length) return setError("Your bag is empty.");
    setBusy(true);
    setError("");
    try {
      const result = await m(api.orders.create, {
        items: lines.map((l) => l.variantId ? { slug: l.id, qty: l.qty, variantId: l.variantId } : { slug: l.id, qty: l.qty }),
        paymentMethod: method,
        customer: form,
        promoCode: appliedPromo?.code,
      });
      if (method === "paystack") {
        const { authorizationUrl } = await act("paystack:initialize", {
          reference: result.reference,
          amountInSubunits: result.amountInSubunits,
          email: form.email,
          returnUrl: `${window.location.origin}/order/${result.reference}?paystack=1`,
          currency: result.currency,
        });
        clear();
        window.location.href = authorizationUrl;
      } else {
        clear();
        navigate({ to: "/order/$id", params: { id: result.reference } });
      }
    } catch (err) {
      setError((err as Error).message ?? "Could not place your order.");
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-10">
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← Back to shop
        </Link>
        <h1 className="mt-4 font-display text-4xl sm:text-5xl md:text-6xl">Checkout</h1>

        {closed && (
          <p className="mt-6 rounded-2xl bg-destructive/10 p-4 text-sm text-destructive">
            The shop is closed right now. Please check back soon.
          </p>
        )}
        {!lines.length && !closed && (
          <p className="mt-6 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
            Your bag is empty.{" "}
            <Link to="/" className="underline">
              Browse the shop
            </Link>
            .
          </p>
        )}

        {/* Mobile-only Collapsible Order Summary preview */}
        {lines.length > 0 && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card md:hidden">
            <button
              type="button"
              onClick={() => setShowMobileSummary(!showMobileSummary)}
              className="flex w-full items-center justify-between p-4 text-left text-sm font-medium"
            >
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-accent" />
                <span>{showMobileSummary ? "Hide" : "Show"} order summary ({lines.reduce((s, l) => s + l.qty, 0)})</span>
                {showMobileSummary ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <span className="font-semibold">{money(grand)}</span>
            </button>
            {showMobileSummary && (
              <div className="border-t border-border bg-muted/30 p-4 space-y-3">
                {lines.map((l) => (
                  <div key={l.id} className="flex gap-3 text-xs">
                    <img src={l.product.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                    <div className="flex-1">
                      <p className="font-medium">{l.product.name}</p>
                      {l.variantLabel && (
                        <p className="text-muted-foreground">{l.variantLabel}</p>
                      )}
                      <p className="text-muted-foreground">
                        Qty {l.qty} × {money(l.unitPrice)}
                      </p>
                    </div>
                    <p className="font-medium">{money(l.qty * l.unitPrice)}</p>
                  </div>
                ))}
                <div className="border-t border-border pt-2 text-xs space-y-1">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{money(total)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                      <span>Discount ({appliedPromo?.code})</span>
                      <span>-{money(discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-muted-foreground">
                    <span>Shipping</span>
                    <span>{shipping === 0 ? "Free" : money(shipping)}</span>
                  </div>
                  <div className="flex justify-between pt-1 font-semibold text-sm">
                    <span>Total due</span>
                    <span>{money(grand)}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <form onSubmit={submit} className="mt-8 grid gap-8 md:gap-10 md:grid-cols-[1.4fr_1fr]">
          <div className="space-y-8 md:space-y-10">
            <div>
              <h2 className="mb-4 font-display text-2xl sm:text-3xl">Your details</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">
                  Full name
                  <input
                    required
                    name="name"
                    autoComplete="name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-medium">
                  Email
                  <input
                    required
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-medium">
                  Phone
                  <input
                    required
                    name="tel"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="e.g. 0244123456"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-medium">
                  City
                  <input
                    required
                    name="city"
                    autoComplete="address-level2"
                    placeholder="e.g. Accra"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Delivery address
                  <textarea
                    required
                    name="address"
                    autoComplete="street-address"
                    rows={2}
                    placeholder="Street, landmark, digital address (e.g. GA-123-4567)"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="text-sm font-medium sm:col-span-2">
                  Note (optional)
                  <textarea
                    name="note"
                    rows={2}
                    placeholder="Special delivery instructions, gate code, etc."
                    value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    className={input}
                  />
                </label>
              </div>
            </div>

            <div>
              <h2 className="mb-4 font-display text-2xl sm:text-3xl">Payment method</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {methods.map((mth) => {
                  const Icon = mth.icon;
                  const active = method === mth.id;
                  return (
                    <button
                      type="button"
                      key={mth.id}
                      aria-pressed={active}
                      onClick={() => setMethod(mth.id)}
                      className={`group relative flex items-center gap-3 rounded-2xl border p-4 text-left transition-all duration-200 ${
                        active
                          ? "border-primary bg-accent/10 shadow-soft"
                          : "border-border hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-soft"
                      }`}
                    >
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors ${active ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground group-hover:text-foreground"}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="flex-1">
                        <span className="block text-sm font-medium">{mth.label}</span>
                        <span className="text-xs text-muted-foreground">{mth.hint}</span>
                      </span>
                      {active && <Check className="h-4 w-4 text-accent" />}
                    </button>
                  );
                })}
              </div>
              <p className="mt-4 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                {paymentDetails(method, settings)}
              </p>
            </div>
          </div>

          <aside className="h-fit rounded-3xl bg-card p-6 shadow-soft md:sticky md:top-28">
            <h2 className="mb-6 font-display text-3xl">Order summary</h2>
            <div className="space-y-4">
              {lines.map((l) => (
                <div key={l.id} className="flex gap-3">
                  <img src={l.product.image} alt="" className="h-16 w-14 rounded-lg object-cover" />
                  <div className="flex-1 text-sm">
                    <p className="font-medium">{l.product.name}</p>
                    {l.variantLabel && (
                      <p className="text-xs text-muted-foreground">{l.variantLabel}</p>
                    )}
                    <p className="text-muted-foreground">
                      Qty {l.qty} × {money(l.unitPrice)}
                    </p>
                  </div>
                  <p className="text-sm">{money(l.qty * l.unitPrice)}</p>
                </div>
              ))}
              {!lines.length && (
                <p className="text-sm text-muted-foreground">Nothing in your bag yet.</p>
              )}
            </div>
            {/* Promo Code Box */}
            <div className="mt-6 border-t border-border pt-4">
              {appliedPromo ? (
                <div className="flex items-center justify-between rounded-2xl bg-accent/15 px-4 py-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-accent" />
                    <div>
                      <p className="font-semibold text-accent">{appliedPromo.code}</p>
                      <p className="text-muted-foreground">{appliedPromo.description || "Promo applied"}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedPromo(null);
                      setPromoCodeInput("");
                      setPromoSuccess("");
                    }}
                    className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label="Remove promo code"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Promo / Coupon code"
                      value={promoCodeInput}
                      onChange={(e) => {
                        setPromoCodeInput(e.target.value.toUpperCase());
                        setPromoError("");
                        setPromoSuccess("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          applyPromo();
                        }
                      }}
                      className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs uppercase tracking-wider outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      disabled={!promoCodeInput.trim() || promoBusy}
                      onClick={applyPromo}
                      className="rounded-xl border border-border bg-background px-4 py-2 text-xs font-medium transition hover:border-primary hover:bg-muted disabled:opacity-40"
                    >
                      {promoBusy ? "..." : "Apply"}
                    </button>
                  </div>
                  {promoError && (
                    <p className="text-xs text-destructive">{promoError}</p>
                  )}
                  {promoSuccess && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">{promoSuccess}</p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-6 space-y-2 border-t border-border pt-6 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{money(total)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between font-medium text-emerald-600 dark:text-emerald-400">
                  <span>Discount ({appliedPromo?.code})</span>
                  <span>-{money(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span>{shipping === 0 ? "Free" : money(shipping)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{money(tax)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-border pt-3 text-lg font-semibold">
                <span>Total</span>
                <span>{money(grand)}</span>
              </div>
            </div>
            {error && <p className="mt-4 text-sm text-destructive">{error}</p>}
            <button
              disabled={busy || closed || !lines.length}
              className="mt-6 flex w-full min-h-[48px] items-center justify-center rounded-full bg-primary py-4 px-6 font-medium text-primary-foreground shadow-sm transition active:scale-[0.99] disabled:opacity-40"
            >
              {busy
                ? "Placing order…"
                : method === "paystack"
                  ? `Pay ${money(grand)} with Paystack`
                  : "Place order"}
            </button>
            <p className="mt-4 text-center text-xs text-muted-foreground">
              All amounts in {currency.name} ({currency.code}).
            </p>
          </aside>
        </form>
      </section>
    </Shell>
  );
}
