import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Shell } from "@/components/Shell";
import { useCustomerAuth } from "@/lib/customer-auth";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — Akoma Market" },
      { name: "description", content: "Sign in to your Akoma Market account." },
      { property: "og:title", content: "Sign in — Akoma Market" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { login, signup, customer } = useCustomerAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ email: "", name: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (customer) {
      navigate({ to: "/account" });
    }
  }, [customer, navigate]);

  const input =
    "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") {
        await login(form.email, form.password);
      } else {
        await signup(form.email, form.name, form.password);
      }
      navigate({ to: "/account" });
    } catch (err) {
      setError((err as Error).message ?? "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      <section className="mx-auto max-w-md px-5 pt-20 pb-10">
        <h1 className="font-display text-5xl">
          {mode === "login" ? "Welcome back." : "Create account."}
        </h1>
        <form onSubmit={submit} className="mt-10 space-y-4 rounded-3xl bg-card p-8 shadow-soft">
          {mode === "signup" && (
            <label className="block text-sm">
              Full name
              <input
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={input}
              />
            </label>
          )}
          <label className="block text-sm">
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className={input}
            />
          </label>
          <label className="block text-sm">
            Password (at least 8 characters)
            <input
              required
              type="password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              className={input}
            />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-full bg-primary py-3 text-sm text-primary-foreground transition hover:bg-accent hover:text-accent-foreground disabled:opacity-40"
          >
            {busy ? "Signing in…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
          <p className="text-center text-sm text-muted-foreground">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <button
              type="button"
              onClick={() => {
                setError("");
                setMode(mode === "login" ? "signup" : "login");
              }}
              className="underline hover:text-foreground"
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </button>
          </p>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground space-y-2">
          <div>
            <Link to="/" className="underline hover:text-foreground">
              ← Back to shop
            </Link>
          </div>
          <div>
            <Link to="/admin" className="text-xs text-muted-foreground hover:text-accent">
              Store owner or manager? Access Owner Area →
            </Link>
          </div>
        </p>
      </section>
    </Shell>
  );
}
