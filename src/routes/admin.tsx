import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Boxes,
  CircleUserRound,
  ClipboardList,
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
import { q } from "@/lib/admin-api";
import {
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
      { title: "Owner area · Everyday" },
      { name: "description", content: "Manage products, stock and store settings." },
      { property: "og:title", content: "Owner area · Everyday" },
      { property: "og:description", content: "Private store management." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const TABS: { id: Tab; label: string; icon: LucideIcon }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "products", label: "Products", icon: Package },
  { id: "categories", label: "Categories", icon: Tags },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "customers", label: "Customers", icon: CircleUserRound },
  { id: "inventory", label: "Inventory", icon: Warehouse },
  { id: "inbox", label: "Inbox", icon: Bell },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

function Admin() {
  const [key, setKey] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem("ownerKey");
    if (stored) {
      setKey(stored);
      setChecking(true);
      void verify(stored);
    }
  }, []);

  async function verify(k: string) {
    try {
      const valid = await q("admin:verify", { key: k });
      if (valid) {
        sessionStorage.setItem("ownerKey", k);
        setOk(true);
        setErr("");
      } else {
        setErr("Wrong owner key");
      }
    } catch {
      setErr("Can't reach Convex. Have you run npx convex deploy?");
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
            if (key.trim()) {
              setChecking(true);
              void verify(key.trim());
            }
          }}
          className="w-full max-w-sm space-y-5 rounded-3xl bg-card p-8 shadow-xl"
        >
          <div>
            <h1 className="font-display text-5xl italic leading-none">
              Everyday<span className="text-accent">.</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">Owner area · store management</p>
          </div>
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
          {err && (
            <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{err}</p>
          )}
          <button disabled={checking || !key.trim()} className={`${btnCls} w-full`}>
            {checking ? "Checking…" : "Enter"}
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
      k={key}
      logout={() => {
        sessionStorage.removeItem("ownerKey");
        setOk(false);
        setKey("");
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
      q("products:adminList", { key: k }) as Promise<Record<string, unknown>[]>,
      q("products:movements", { key: k }) as Promise<MovementFull[]>,
      q("orders:adminList", { key: k }) as Promise<OrderFull[]>,
      q("leads:adminList", { key: k }) as Promise<LeadFull[]>,
      q("categories:adminList", { key: k }) as Promise<CategoryFull[]>,
      q("customers:adminList", { key: k }) as Promise<CustomerFull[]>,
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
            <Link to="/" className="font-display text-3xl italic leading-none">
              Everyday<span className="text-accent">.</span>
            </Link>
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
            {tab === "dashboard" && <Dashboard data={data} onNavigate={setTab} />}
            {tab === "products" && <Products data={data} k={k} run={run} />}
            {tab === "categories" && <Categories data={data} k={k} run={run} />}
            {tab === "orders" && <Orders data={data} k={k} run={run} />}
            {tab === "customers" && <Customers data={data} k={k} run={run} />}
            {tab === "inventory" && <Inventory data={data} k={k} run={run} />}
            {tab === "inbox" && <Inbox data={data} k={k} run={run} />}
            {tab === "settings" && <Settings k={k} run={run} />}
          </>
        )}
      </div>
    </main>
  );
}
