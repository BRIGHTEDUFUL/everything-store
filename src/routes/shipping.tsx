import { createFileRoute, Link } from "@tanstack/react-router";
import { Truck, RotateCcw, PackageCheck } from "lucide-react";
import { Shell } from "@/components/Shell";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/shipping")({
  head: () => ({
    meta: [
      { property: "og:description", content: "Free shipping over GH₵500, 30-day returns, and how delivery works at Akoma Market." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Shipping & returns — Akoma Market" },
      { name: "description", content: "Free shipping over GH₵500, 30-day returns, and how delivery works at Akoma Market." },
      { property: "og:title", content: "Shipping & returns — Akoma Market" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
    ],
  }),
  component: Shipping,
});

function Shipping() {
  useCurrency();
  const blocks = [
    {
      icon: Truck,
      title: "Delivery",
      lines: [
        `Free shipping on every order over ${money(500)}.`,
        `A flat ${money(50)} shipping fee applies to smaller orders, shown at checkout.`,
        "Accra deliveries usually arrive in 1–2 working days; elsewhere in Ghana, 3–5 working days.",
        "You'll see your order move from processing to shipped to delivered on your confirmation page.",
      ],
    },
    {
      icon: RotateCcw,
      title: "Returns",
      lines: [
        "You have 30 days from delivery to return an item in its original condition.",
        "Items marked as final sale or personalised can't be returned.",
        "Contact us with your order reference and we'll arrange the return with you.",
        "Refunds are sent back to the payment method you used where possible.",
      ],
    },
    {
      icon: PackageCheck,
      title: "Order help",
      lines: [
        "Wrong item or something damaged? Tell us within 48 hours of delivery.",
        "Include your order reference — it starts with EDY and is on your confirmation page.",
        "We'll arrange a replacement or refund as quickly as we can.",
      ],
    },
  ];
  return (
    <Shell>
      <section className="mx-auto max-w-5xl px-5 pt-14 pb-10">
        <h1 className="font-display text-6xl leading-none md:text-8xl">Shipping <em className="text-accent">& returns.</em></h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">Simple, straightforward, and no surprises at checkout.</p>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {blocks.map(({ icon: Icon, title, lines }) => (
            <div key={title} className="rounded-[2rem] bg-card p-8 shadow-soft">
              <Icon className="mb-5 h-8 w-8 text-accent" />
              <h2 className="font-display text-3xl">{title}</h2>
              <ul className="mt-5 space-y-3 text-sm leading-relaxed text-muted-foreground">
                {lines.map((line) => <li key={line} className="flex gap-2"><span className="text-accent">✦</span><span>{line}</span></li>)}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-[2rem] bg-accent p-10 text-accent-foreground">
          <div>
            <p className="font-display text-4xl">Need a hand?</p>
            <p className="mt-1 text-sm">Tell us what happened and we'll sort it out.</p>
          </div>
          <Link to="/contact" className="rounded-full bg-primary px-7 py-3 text-sm text-primary-foreground">Contact us</Link>
        </div>
      </section>
    </Shell>
  );
}
