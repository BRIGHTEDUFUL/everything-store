import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Mail, MessageCircle } from "lucide-react";
import { Shell } from "@/components/Shell";
import { api, m } from "@/lib/admin-api";
import headphones from "@/assets/headphones.webp.asset.json";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { property: "og:description", content: "Questions about an order, a product or payments? Get in touch with Akoma Market." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Contact — Akoma Market" },
      {
        name: "description",
        content: "Questions about an order, a product or payments? We'd love to hear from you.",
      },
      { property: "og:title", content: "Contact — Akoma Market" },
      { property: "og:image", content: headphones.url },
      { name: "twitter:image", content: headphones.url },
    ],
  }),
  component: Contact,
});

const input =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await m(api.leads.contact, form);
      setDone(true);
      setForm({ name: "", email: "", message: "" });
    } catch (err) {
      setError((err as Error).message ?? "Could not send your message.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-10">
        <h1 className="font-display text-6xl leading-none md:text-8xl">
          Let's <em className="text-accent">talk.</em>
        </h1>
        <p className="mt-6 max-w-lg text-lg text-muted-foreground">
          Something on your mind? Drop us a note and we'll get back to you. For order questions,
          include your order reference.
        </p>

        <div className="mt-14 grid gap-10 md:grid-cols-[1.3fr_1fr]">
          <div className="rounded-[2rem] bg-card p-8 shadow-soft">
            {done ? (
              <div className="py-16 text-center">
                <p className="font-display text-4xl">
                  Message sent <em className="text-accent">✓</em>
                </p>
                <p className="mt-3 text-muted-foreground">
                  Thanks for reaching out. We'll be in touch soon.
                </p>
                <button
                  onClick={() => setDone(false)}
                  className="mt-8 rounded-full bg-primary px-7 py-3 text-sm text-primary-foreground"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <h2 className="mb-6 font-display text-3xl">Send a message</h2>
                <label className="block text-sm">
                  Your name
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="block text-sm">
                  Email
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={input}
                  />
                </label>
                <label className="block text-sm">
                  Message
                  <textarea
                    required
                    rows={6}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className={input}
                  />
                </label>
                {error && <p className="text-sm text-destructive">{error}</p>}
                <button
                  disabled={busy}
                  className="rounded-full bg-primary px-8 py-3 text-sm text-primary-foreground transition hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
                >
                  {busy ? "Sending…" : "Send message"}
                </button>
              </form>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-[2rem] bg-[#25D366]/10 border border-[#25D366]/30 p-8 text-foreground">
              <MessageCircle className="mb-5 h-8 w-8 text-[#25D366]" />
              <p className="font-display text-3xl">Chat on WhatsApp</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Get quick answers to product questions and order help right on WhatsApp (+233 55 343 9161).
              </p>
              <a
                href="https://wa.me/233553439161"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-medium text-white shadow-soft transition hover:scale-105"
              >
                Chat with us on WhatsApp →
              </a>
            </div>
            <div className="rounded-[2rem] bg-accent p-8 text-accent-foreground">
              <Mail className="mb-5 h-8 w-8" />
              <p className="font-display text-3xl">Prefer email?</p>
              <p className="mt-2 text-sm">
                Write to us any time and we'll reply as soon as we can.
              </p>
              <p className="mt-6 text-sm font-semibold">hello@akomamarket.com</p>
            </div>
            <div className="rounded-[2rem] bg-muted p-8">
              <MessageCircle className="mb-5 h-8 w-8" />
              <p className="font-display text-3xl">Order questions</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Have your order reference handy — it starts with EDY and appears on your
                confirmation page.
              </p>
              <Link to="/faq" className="mt-5 inline-block text-sm underline">
                Browse the FAQ →
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </Shell>
  );
}
