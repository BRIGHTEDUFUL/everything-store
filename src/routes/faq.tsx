import { createFileRoute, Link } from "@tanstack/react-router";
import { Shell } from "@/components/Shell";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { money } from "@/lib/products";
import { useCurrency } from "@/lib/currency-context";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { property: "og:description", content: "Answers about ordering, payments, delivery and returns at Akoma Market." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "FAQ — Akoma Market" },
      { name: "description", content: "Answers about ordering, payments, delivery and returns at Akoma Market." },
      { property: "og:title", content: "FAQ — Akoma Market" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
    ],
  }),
  component: Faq,
});

function Faq() {
  const currency = useCurrency();
  const faqs = [
    {
      q: "What currency are your prices in?",
      a: `Everything is priced in ${currency.name} (${currency.symbol.trim()}). Prices shown at checkout are the final amount you pay — there are no hidden charges.`,
    },
    {
      q: "How do I pay?",
      a: "You can pay securely with Paystack (card or bank), or use MTN MoMo, Telecel Cash, AirtelTigo Money, bank transfer, or cash on delivery. Your available options are shown at checkout.",
    },
    {
      q: "How does mobile money payment work?",
      a: "Choose your network at checkout. We'll show the number to send to and your order reference — use that reference as your payment note. Once we confirm receipt, we mark your order as paid and start preparing it.",
    },
    {
      q: "When will my order arrive?",
      a: "Orders within Accra usually arrive in 1–2 working days; elsewhere in Ghana, 3–5 working days. You'll get updates as your order moves from processing to shipped to delivered.",
    },
    {
      q: "How much is shipping?",
      a: `Shipping is free on orders over ${money(500)}. Below that, there's a flat fee of ${money(50)}, shown clearly at checkout before you pay.`,
    },
    {
      q: "Can I return something?",
      a: "Yes. You have 30 days from delivery to return an item in its original condition. See our Shipping & returns page for the full details.",
    },
    {
      q: "How do I track my order?",
      a: (
        <span>
          Your confirmation page shows your order reference and current status. You can revisit that page any time, look up live status on our{" "}
          <Link to="/track" className="underline font-medium text-foreground hover:text-accent">
            Track Order page
          </Link>
          , or contact us with your reference.
        </span>
      ),
    },
    {
      q: "Can I change or cancel my order?",
      a: "Get in touch as soon as possible with your order reference. If we haven't packed it yet, we'll do our best to help.",
    },
  ];
  return (
    <Shell>
      <section className="mx-auto max-w-4xl px-5 pt-14 pb-10">
        <h1 className="font-display text-6xl leading-none md:text-8xl">Good <em className="text-accent">questions.</em></h1>
        <p className="mt-6 max-w-lg text-lg text-muted-foreground">Everything you might want to know before you shop — and after.</p>

        <Accordion type="single" collapsible className="mt-14 rounded-[2rem] bg-card px-8 shadow-soft">
          {faqs.map((item, i) => (
            <AccordionItem key={item.q} value={`item-${i}`} className="last:border-0">
              <AccordionTrigger className="py-6 text-base font-medium">{item.q}</AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-muted-foreground">{item.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>

        <div className="mt-10 rounded-[2rem] bg-accent p-10 text-center text-accent-foreground">
          <p className="font-display text-4xl">Still wondering?</p>
          <p className="mt-2 text-sm">We're happy to help with anything at all.</p>
          <Link to="/contact" className="mt-6 inline-block rounded-full bg-primary px-7 py-3 text-sm text-primary-foreground">Get in touch</Link>
        </div>
      </section>
    </Shell>
  );
}
