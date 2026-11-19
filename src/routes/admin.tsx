import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { q, m, uploadPhoto, type AdminProduct, type Lead, type Movement, type Order, type Settings } from "@/lib/admin-api";
import { methodLabel } from "@/lib/payment-info";
import { money } from "@/lib/products";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [
    { title: "Owner area · Everyday" }, { name: "description", content: "Manage products, stock and store settings." },
    { property: "og:title", content: "Owner area · Everyday" }, { property: "og:description", content: "Private store management." },
    { name: "robots", content: "noindex" },
  ] }),
  component: Admin,
});

const blank: AdminProduct = { slug: "", name: "", category: "", price: 0, image: "", blurb: "", stock: 0, active: true };
const input = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm";
const btn = "rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-40";

function Admin() {
  const [key, setKey] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { const k = sessionStorage.getItem("ownerKey"); if (k) { setKey(k); check(k); } }, []);
  async function check(k: string) {
    try { const v = await q("admin:verify", { key: k }); if (v) { sessionStorage.setItem("ownerKey", k); setOk(true); setErr(""); } else setErr("Wrong owner key"); }
    catch { setErr("Can't reach Convex. Have you run npx convex deploy?"); }
  }
  if (!ok) return (
    <main className="grid min-h-screen place-items-center bg-background p-5">
      <form onSubmit={(e) => { e.preventDefault(); check(key); }} className="w-full max-w-sm space-y-4 rounded-3xl bg-card p-8 shadow-xl">
        <h1 className="font-display text-4xl italic">Owner area</h1>
        <input type="password" autoComplete="current-password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Owner key" className={input} />
        {err && <p className="text-sm text-destructive">{err}</p>}
        <button className={`${btn} w-full`}>Enter</button>
        <Link to="/" className="block text-center text-sm text-muted-foreground">Back to shop</Link>
      </form>
    </main>
  );
  return <Dashboard k={key} logout={() => { sessionStorage.removeItem("ownerKey"); setOk(false); setKey(""); }} />;
}

function Dashboard({ k, logout }: { k: string; logout: () => void }) {
  const [tab, setTab] = useState<"products" | "orders" | "inbox" | "history" | "settings">("products");
  const [items, setItems] = useState<AdminProduct[]>([]);
  const [moves, setMoves] = useState<Movement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [edit, setEdit] = useState<AdminProduct | null>(null);
  const [msg, setMsg] = useState("");
  const [find, setFind] = useState("");
  const load = async () => {
    setItems(await q("products:adminList", { key: k }));
    setMoves(await q("products:movements", { key: k }));
    setOrders(await q("orders:adminList", { key: k }));
    setLeads(await q("leads:adminList", { key: k }));
  };
  useEffect(() => { load().catch((e) => setMsg(String(e.message ?? e))); }, []);
  const run = async (f: () => Promise<unknown>, done: string) => { try { await f(); setMsg(done); await load(); } catch (e) { setMsg((e as Error).message); } };

  const low = items.filter((p) => p.stock <= (p.lowStock ?? 5));
  const value = items.reduce((a, p) => a + p.stock * p.price, 0);
  const shown = items.filter((p) => `${p.name} ${p.sku ?? ""} ${p.category}`.toLowerCase().includes(find.toLowerCase()));

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="font-display text-3xl italic">Everyday<span className="text-accent">.</span> <span className="text-base not-italic text-muted-foreground">owner</span></Link>
          <button onClick={logout} className="text-sm text-muted-foreground">Log out</button>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-8">
        <div className="grid gap-4 sm:grid-cols-4">
          {[["Products", items.length], ["Units in stock", items.reduce((a, p) => a + p.stock, 0)], ["Stock value", money(value)], ["Low stock", low.length]].map(([l, v]) => (
            <div key={l} className="rounded-3xl bg-card p-5"><p className="text-sm text-muted-foreground">{l}</p><p className="font-display text-4xl">{v}</p></div>
          ))}
        </div>
        <div className="flex gap-2">{(["products", "orders", "inbox", "history", "settings"] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-sm capitalize ${tab === t ? "bg-primary text-primary-foreground" : "border border-border"}`}>{t}</button>)}</div>
        {msg && <p className="rounded-xl bg-muted p-3 text-sm">{msg}</p>}

        {tab === "products" && (<>
          <div className="flex gap-2"><input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search name, code, category" className={input} /><button className={btn} onClick={() => setEdit({ ...blank })}>Add product</button></div>
          <div className="overflow-x-auto rounded-3xl bg-card">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground"><tr><th className="p-3">Product</th><th>Price</th><th>Stock</th><th>Shown</th><th /></tr></thead>
              <tbody>{shown.map((p) => (
                <tr key={p._id} className="border-t border-border">
                  <td className="flex items-center gap-3 p-3">{p.image && <img src={p.image} alt="" className="h-10 w-10 rounded-lg object-cover" />}<div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.category}{p.sku ? ` · ${p.sku}` : ""}</p></div></td>
                  <td>{money(p.price)}</td>
                  <td><span className={p.stock <= (p.lowStock ?? 5) ? "font-semibold text-destructive" : ""}>{p.stock}</span>
                    <span className="ml-2 inline-flex gap-1">{[-1, 1, 10].map((c) => <button key={c} onClick={() => run(() => m("products:adjust", { key: k, id: p._id, change: c, reason: c < 0 ? "Sold / removed" : "Restocked" }), "Stock updated")} className="rounded-full border border-border px-2 text-xs">{c > 0 ? `+${c}` : c}</button>)}</span></td>
                  <td>{p.active ? "Yes" : "Hidden"}</td>
                  <td className="space-x-3 pr-3 text-right"><button onClick={() => setEdit(p)} className="underline">Edit</button><button onClick={() => confirm(`Delete ${p.name}?`) && run(() => m("products:remove", { key: k, id: p._id }), "Deleted")} className="text-destructive underline">Delete</button></td>
                </tr>))}
                {!shown.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No products yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>)}

        {tab === "orders" && (
          <div className="space-y-3">
            {orders.map((o) => (
              <div key={o._id} className="rounded-3xl bg-card p-5 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-2xl">{money(o.total)} · {o.customer.name}</p>
                    <p className="text-xs text-muted-foreground">{o.reference} · {new Date(o.createdAt).toLocaleString()} · {methodLabel[o.paymentMethod]}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${o.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-800" : o.paymentStatus === "pending" ? "bg-amber-100 text-amber-800" : "bg-destructive/15 text-destructive"}`}>{o.paymentStatus}</span>
                    <span className="rounded-full bg-muted px-3 py-1 text-xs uppercase">{o.fulfillmentStatus}</span>
                  </div>
                </div>
                <p className="mt-3 text-muted-foreground">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{o.customer.email} · {o.customer.phone} · {o.customer.address}, {o.customer.city}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {o.paymentStatus === "pending" && (
                    <>
                      <button className={btn} onClick={() => run(() => m("orders:settle", { key: k, reference: o.reference, paymentStatus: "paid" }), "Marked as paid")}>Mark paid</button>
                      <button className="rounded-full border border-border px-4 py-2 text-sm" onClick={() => run(() => m("orders:settle", { key: k, reference: o.reference, fulfillmentStatus: "cancelled" }), "Order cancelled")}>Cancel</button>
                    </>
                  )}
                  {o.paymentStatus === "paid" && o.fulfillmentStatus === "processing" && (
                    <button className={btn} onClick={() => run(() => m("orders:settle", { key: k, reference: o.reference, fulfillmentStatus: "shipped" }), "Marked as shipped")}>Mark shipped</button>
                  )}
                  {o.fulfillmentStatus === "shipped" && (
                    <button className={btn} onClick={() => run(() => m("orders:settle", { key: k, reference: o.reference, fulfillmentStatus: "delivered" }), "Marked as delivered")}>Mark delivered</button>
                  )}
                </div>
              </div>
            ))}
            {!orders.length && <p className="rounded-3xl bg-card p-6 text-center text-muted-foreground">No orders yet.</p>}
          </div>
        )}

        {tab === "inbox" && (
          <div className="space-y-3">
            {leads.map((l) => (
              <div key={l._id} className="rounded-3xl bg-card p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{l.name || l.email}</p>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs uppercase">{l.type}</span>
                </div>
                <p className="text-xs text-muted-foreground">{l.email} · {new Date(l.createdAt).toLocaleString()}</p>
                {l.message && <p className="mt-3 whitespace-pre-wrap">{l.message}</p>}
              </div>
            ))}
            {!leads.length && <p className="rounded-3xl bg-card p-6 text-center text-muted-foreground">No messages or sign-ups yet.</p>}
          </div>
        )}

        {tab === "history" && (
          <div className="rounded-3xl bg-card p-2 text-sm">{moves.map((x) => (
            <div key={x._id} className="flex justify-between border-b border-border p-3 last:border-0"><span>{x.name} · {x.reason}</span><span><b className={x.change < 0 ? "text-destructive" : "text-accent"}>{x.change > 0 ? "+" : ""}{x.change}</b> → {x.after} · {new Date(x.at).toLocaleString()}</span></div>
          ))}{!moves.length && <p className="p-6 text-center text-muted-foreground">No stock changes yet.</p>}</div>
        )}

        {tab === "settings" && <SettingsForm k={k} run={run} />}
      </div>
      {edit && <Editor k={k} p={edit} close={() => setEdit(null)} save={(p) => run(async () => { const { _id, ...rest } = p as AdminProduct & { _creationTime?: number }; delete (rest as { _creationTime?: number })._creationTime; await m("products:save", { key: k, ...(_id ? { id: _id } : {}), ...rest }); setEdit(null); }, "Saved")} />}
    </main>
  );
}

function Editor({ k, p, close, save }: { k: string; p: AdminProduct; close: () => void; save: (p: AdminProduct) => void }) {
  const [f, setF] = useState(p);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof AdminProduct>(n: K, v: AdminProduct[K]) => setF((o) => ({ ...o, [n]: v }));
  const num = (n: keyof AdminProduct, label: string) => <label className="text-sm">{label}<input type="number" step="any" value={(f[n] as number | undefined) ?? ""} onChange={(e) => set(n, (e.target.value === "" ? undefined : Number(e.target.value)) as never)} className={input} /></label>;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4" onClick={close}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); save({ ...f, slug: f.slug || f.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") }); }} className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-3xl bg-card p-6">
        <h2 className="font-display text-3xl">{p._id ? "Edit product" : "New product"}</h2>
        <label className="text-sm">Name<input required value={f.name} onChange={(e) => set("name", e.target.value)} className={input} /></label>
        <label className="text-sm">Web name (leave empty to auto-fill)<input value={f.slug} onChange={(e) => set("slug", e.target.value)} className={input} /></label>
        <label className="text-sm">Category<input required value={f.category} onChange={(e) => set("category", e.target.value)} className={input} /></label>
        <label className="text-sm">Description<textarea value={f.blurb} onChange={(e) => set("blurb", e.target.value)} className={input} /></label>
        <div className="grid grid-cols-2 gap-3">{num("price", "Price")}{num("cost", "Cost (private)")}{num("stock", "Stock")}{num("lowStock", "Low-stock warning")}</div>
        <label className="text-sm">Product code<input value={f.sku ?? ""} onChange={(e) => set("sku", e.target.value || undefined)} className={input} /></label>
        <label className="text-sm">Photo<input type="file" accept="image/*" onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setBusy(true); try { set("image", await uploadPhoto(k, file)); } finally { setBusy(false); } }} className={input} /></label>
        {f.image && <img src={f.image} alt="" className="h-32 rounded-xl object-cover" />}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Show in shop</label>
        <div className="flex justify-end gap-2"><button type="button" onClick={close} className="rounded-full border border-border px-4 py-2 text-sm">Cancel</button><button disabled={busy} className={btn}>{busy ? "Uploading…" : "Save"}</button></div>
      </form>
    </div>
  );
}

function SettingsForm({ k, run }: { k: string; run: (f: () => Promise<unknown>, d: string) => void }) {
  const [s, setS] = useState<Settings>({
    storeName: "Everyday",
    banner: "Free shipping over GH₵500 · 30-day returns",
    freeShipping: 500,
    shippingFee: 50,
    lowStockDefault: 5,
    open: true,
    momoMtn: "",
    momoTelecel: "",
    momoAirteltigo: "",
    bankDetails: "",
    codNote: "",
  });
  useEffect(() => {
    q("settings:get", {})
      .then((r: Settings | null) => r && setS((prev) => ({ ...prev, ...r })))
      .catch(() => {});
  }, []);
  return (
    <form onSubmit={(e) => { e.preventDefault(); run(() => m("settings:update", { key: k, ...s }), "Settings saved"); }} className="max-w-2xl space-y-3 rounded-3xl bg-card p-6">
      <label className="text-sm">Store name<input value={s.storeName} onChange={(e) => setS({ ...s, storeName: e.target.value })} className={input} /></label>
      <label className="text-sm">Top banner<input value={s.banner} onChange={(e) => setS({ ...s, banner: e.target.value })} className={input} /></label>
      <label className="text-sm">Free shipping from (GHS)<input type="number" value={s.freeShipping} onChange={(e) => setS({ ...s, freeShipping: Number(e.target.value) })} className={input} /></label>
      <label className="text-sm">Flat shipping fee (GHS)<input type="number" value={s.shippingFee ?? 50} onChange={(e) => setS({ ...s, shippingFee: Number(e.target.value) })} className={input} /></label>
      <label className="text-sm">Default low-stock warning<input type="number" value={s.lowStockDefault} onChange={(e) => setS({ ...s, lowStockDefault: Number(e.target.value) })} className={input} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={s.open} onChange={(e) => setS({ ...s, open: e.target.checked })} /> Shop is open</label>
      <h3 className="pt-4 font-display text-2xl">Manual payment details</h3>
      <label className="text-sm">MTN MoMo number<input value={s.momoMtn ?? ""} onChange={(e) => setS({ ...s, momoMtn: e.target.value })} className={input} /></label>
      <label className="text-sm">Telecel Cash number<input value={s.momoTelecel ?? ""} onChange={(e) => setS({ ...s, momoTelecel: e.target.value })} className={input} /></label>
      <label className="text-sm">AirtelTigo Money number<input value={s.momoAirteltigo ?? ""} onChange={(e) => setS({ ...s, momoAirteltigo: e.target.value })} className={input} /></label>
      <label className="text-sm">Bank details (account name, number, bank)<textarea value={s.bankDetails ?? ""} onChange={(e) => setS({ ...s, bankDetails: e.target.value })} className={input} /></label>
      <label className="text-sm">Cash on Delivery note<textarea value={s.codNote ?? ""} onChange={(e) => setS({ ...s, codNote: e.target.value })} className={input} /></label>
      <button className={btn}>Save settings</button>
    </form>
  );
}
