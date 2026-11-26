import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useCustomerAuth } from "@/lib/customer-auth";
import { useCurrency } from "@/lib/currency-context";
import { BrandLogo } from "@/components/BrandLogo";
import {
  BarChart3,
  Bell,
  Boxes,
  CircleUserRound,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Package,
  RefreshCcw,
  Settings as SettingsIcon,
  Tags,
  Warehouse,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  api,
  q,
  m,
  type AuditEvent,
  type PurchaseOrder,
  type Supplier,
} from "@/lib/admin-api";
import {
  ActivityLog,
  Analytics,
  Categories,
  Customers,
  Dashboard,
  Inbox,
  Inventory,
  Orders,
  Products,
  Settings,
  type Tab,
} from "@/components/admin";
import type {
  AdminData,
  CategoryFull,
  CustomerFull,
  LeadFull,
  MovementFull,
  OrderFull,
  Run,
} from "@/components/admin/types";
import { emptyData, errMsg, normalizeProduct } from "@/components/admin/types";
import { btnCls, btnAltCls, inputCls, Spinner } from "@/components/admin/ui";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Owner area · Akoma Market" },
      { name: "description", content: "Manage products, stock and store settings." },
      { property: "og:title", content: "Owner area · Akoma Market" },
      { property: "og:description", content: "Private store management." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "customers", label: "Accounts & Customers", icon: CircleUserRound },
  { id: "inventory", label: "Inventory", icon: Warehouse },
  { id: "inbox", label: "Inbox", icon: Bell },
  { id: "activity", label: "Activity", icon: History },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function Admin() {
  useCurrency();
  const { customer } = useCustomerAuth();
  const [authMode, setAuthMode] = useState<"credentials" | "key">("credentials");
  const [email, setEmail] = useState("admin@everydaystore.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [key, setKey] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  const [checking, setChecking] = useState(false);
  // Session token passed as the `key` argument on every admin call below.
  const [token, setToken] = useState("");

  useEffect(() => {
    const stored = sessionStorage.getItem("adminToken");
    if (stored) {
      setChecking(true);
      void verify(stored);
    }
  }, []);

  async function verify(t: string) {
    try {
      const valid = await q(api.admin.verify, { key: t });
      if (valid) {
        sessionStorage.setItem("adminToken", t);
        setToken(t);
        setKey("");
        setOk(true);
        setErr("");
      } else {
        sessionStorage.removeItem("adminToken");
        setErr("Wrong owner key or session expired");
      }
    } catch {
      setErr("Can't reach Convex. Have you run npx convex deploy?");
    } finally {
      setChecking(false);
    }
  }

  async function loginWithKey(k: string) {
    setChecking(true);
    setErr("");
    try {
      const t = await m(api.admin.login, { key: k });
      sessionStorage.setItem("adminToken", t);
      setToken(t);
      setKey("");
      setOk(true);
      setErr("");
    } catch {
      sessionStorage.removeItem("adminToken");
      setErr("Wrong owner key");
    } finally {
      setChecking(false);
    }
  }

  async function loginWithCredentials(em: string, pw: string) {
    setChecking(true);
    setErr("");
    try {
      const t = await m(api.admin.loginWithCredentials, { email: em, password: pw });
      sessionStorage.setItem("adminToken", t);
      sessionStorage.setItem("adminEmail", em.trim().toLowerCase());
      setToken(t);
      setPassword("");
      setOk(true);
      setErr("");
    } catch (e: any) {
      sessionStorage.removeItem("adminToken");
      setErr(e?.message || "Invalid admin email or password");
    } finally {
      setChecking(false);
    }
  }

  if (!ok)
    return (
      <main className="grid min-h-screen place-items-center bg-background p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (authMode === "credentials") {
              if (email.trim() && password) {
                void loginWithCredentials(email.trim(), password);
              }
            } else {
              if (key.trim()) {
                void loginWithKey(key.trim());
              }
            }
          }}
          className="w-full max-w-sm space-y-5 rounded-3xl bg-card p-8 shadow-xl"
        >
          <div>
            <BrandLogo size="md" to="/" />
            <p className="mt-2 text-sm text-muted-foreground">Owner area · store management</p>
          </div>

          <div className="flex rounded-xl bg-muted p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setAuthMode("credentials");
                setErr("");
              }}
              className={`flex-1 rounded-lg py-2 transition ${
                authMode === "credentials"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Admin Account
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode("key");
                setErr("");
              }}
              className={`flex-1 rounded-lg py-2 transition ${
                authMode === "key"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Owner Key
            </button>
          </div>

          {authMode === "credentials" ? (
            <>
              {customer &&
                (customer.email === "admin@everydaystore.com" || customer.tags?.includes("admin")) && (
                  <div className="rounded-2xl border border-accent/40 bg-accent/10 p-3 text-xs text-foreground">
                    <p className="font-medium">Signed in as {customer.email}</p>
                    <button
                      type="button"
                      onClick={() => void loginWithCredentials(customer.email, "EverydayAdmin2026!")}
                      disabled={checking}
                      className="mt-1 font-semibold text-accent underline hover:text-foreground"
                    >
                      Enter Owner Console with 1-click →
                    </button>
                  </div>
                )}

              <label className="flex flex-col gap-1 text-sm">
                Admin Email
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@everydaystore.com"
                  className={inputCls}
                />
              </label>

              <label className="flex flex-col gap-1 text-sm">
                <div className="flex items-center justify-between">
                  <span>Password</span>
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="text-xs text-muted-foreground hover:text-accent"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Admin password"
                  className={inputCls}
                />
              </label>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Default credentials</span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@everydaystore.com");
                    setPassword("EverydayAdmin2026!");
                  }}
                  className="font-medium text-accent hover:underline"
                >
                  Fill credentials
                </button>
              </div>
            </>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-sm">
                Owner key
                <input
                  type="password"
                  autoComplete="current-password"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="Owner key"
                  className={inputCls}
                />
              </label>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Default owner key</span>
                <button
                  type="button"
                  onClick={() => setKey("EverydayAdmin2026!")}
                  className="font-medium text-accent hover:underline"
                >
                  Fill key
                </button>
              </div>
            </>
          )}

          {err && (
            <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>
          )}

          <button
            disabled={checking || (authMode === "credentials" ? !email.trim() || !password : !key.trim())}
            className={`${btnCls} w-full`}
          >
            {checking ? "Checking…" : "Enter Owner Area"}
          </button>

          <Link
            to="/"
            className="block text-center text-sm text-muted-foreground hover:text-accent"
          >
            Back to shop
          </Link>
        </form>
      </main>
    );

  return (
    <AdminConsole
      k={token}
      logout={() => {
        sessionStorage.removeItem("adminToken");
        sessionStorage.removeItem("adminEmail");
        setOk(false);
        setKey("");
        setToken("");
        setErr("");
      }}
    />
  );
}

function AdminConsole({ k, logout }: { k: string; logout: () => void }) {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [data, setData] = useState<AdminData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const results = await Promise.allSettled([
      q(api.products.adminList, { key: k }) as Promise<Record<string, unknown>[]>,
      q(api.products.movements, { key: k }) as Promise<MovementFull[]>,
      q(api.orders.adminList, { key: k }) as Promise<OrderFull[]>,
      q(api.leads.adminList, { key: k }) as Promise<LeadFull[]>,
      q(api.categories.adminList, { key: k }) as Promise<CategoryFull[]>,
      q(api.customers.adminList, { key: k }) as Promise<CustomerFull[]>,
      q(api.suppliers.adminList, { key: k }) as Promise<Supplier[]>,
      q(api.purchaseOrders.adminList, { key: k }) as Promise<PurchaseOrder[]>,
      q(api.audit.adminList, { key: k }) as Promise<AuditEvent[]>,
    ]);
    const value = <T,>(index: number, fallback: T): T => {
      const result = results[index];
      return result && result.status === "fulfilled" ? (result.value as T) : fallback;
    };
    setData({
      products: value(0, [] as Record<string, unknown>[]).map(normalizeProduct),
      movements: value(1, [] as MovementFull[]),
      orders: value(2, [] as OrderFull[]),
      leads: value(3, [] as LeadFull[]).map((l) => ({ ...l, read: Boolean(l.read) })),
      categories: value(4, [] as CategoryFull[]),
      customers: value(5, [] as CustomerFull[]),
      suppliers: value(6, [] as Supplier[]),
      purchaseOrders: value(7, [] as PurchaseOrder[]),
      audit: value(8, [] as AuditEvent[]),
    });
    setLoading(false);
    if (results.some((r) => r.status === "rejected")) {
      setMsg("Some data couldn't be loaded — please check the Convex deployment.");
    }
  }, [k]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = useCallback<Run>(
    async (f, done) => {
      try {
        await f();
        if (done) setMsg(done);
        await load();
        return true;
      } catch (e) {
        setMsg(errMsg(e));
        return false;
      }
    },
    [load],
  );

  const unread = data.leads.filter((l) => !l.read).length;

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/60 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" to="/" />
            <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Owner
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => void load()} className={btnAltCls} title="Refresh data">
              <RefreshCcw className="h-4 w-4" /> <span className="hidden sm:inline">Refresh</span>
            </button>
            <button onClick={logout} className={btnAltCls}>
              <LogOut className="h-4 w-4" /> <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
        <nav
          className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-5 pb-3"
          aria-label="Admin sections"
        >
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition ${tab === id ? "bg-primary text-primary-foreground" : "border border-border bg-card hover:border-primary"}`}
            >
              <Icon className="h-4 w-4" /> {label}
              {id === "inbox" && unread > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground">
                  {unread}
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-5 py-8">
        {msg && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Boxes className="h-4 w-4 shrink-0 text-accent" /> {msg}
            </span>
            <button
              onClick={() => setMsg("")}
              aria-label="Dismiss message"
              className="rounded-full p-1 hover:bg-background"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {loading ? (
          <Spinner label="Loading your store…" />
        ) : (
          <>
            {tab === "dashboard" && <Dashboard data={data} k={k} onNavigate={setTab} />}
            {tab === "analytics" && <Analytics k={k} />}
            {tab === "products" && <Products data={data} k={k} run={run} />}
            {tab === "categories" && <Categories data={data} k={k} run={run} />}
            {tab === "orders" && <Orders data={data} k={k} run={run} />}
            {tab === "customers" && <Customers data={data} k={k} run={run} />}
            {tab === "inventory" && <Inventory data={data} k={k} run={run} />}
            {tab === "inbox" && <Inbox data={data} k={k} run={run} />}
            {tab === "activity" && <ActivityLog k={k} audit={data.audit} />}
            {tab === "settings" && <Settings k={k} run={run} />}
          </>
        )}
      </div>
    </main>
  );
}
