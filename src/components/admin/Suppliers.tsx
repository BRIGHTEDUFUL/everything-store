/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { api, m, q, type ArgsOf } from "@/lib/admin-api";
import type { AdminData, Run } from "./types";
import type { Supplier } from "@/lib/admin-api";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  Empty,
  Field,
  inputCls,
  Panel,
  Search as SearchBox,
  Toolbar,
} from "./ui";

export default function Suppliers({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<Partial<Supplier>>({ name: "", active: true });

  const shown = data.suppliers.filter(
    (s) =>
      !find.trim() ||
      `${s.name} ${s.contactName ?? ""} ${s.email ?? ""}`
        .toLowerCase()
        .includes(find.trim().toLowerCase()),
  );

  function startCreate() {
    setForm({ name: "", active: true });
    setCreating(true);
    setEditing(null);
  }

  function startEdit(s: Supplier) {
    setForm({ ...s });
    setEditing(s);
    setCreating(false);
  }

  async function save() {
    if (!form.name?.trim()) return;
    const ok = await run(
      () =>
        m(api.suppliers.save, {
          key: k,
          id: (editing?._id as any) ?? undefined,
          name: form.name!.trim(),
          contactName: form.contactName?.trim() || undefined,
          phone: form.phone?.trim() || undefined,
          email: form.email?.trim() || undefined,
          address: form.address?.trim() || undefined,
          notes: form.notes?.trim() || undefined,
          active: form.active ?? true,
        } as ArgsOf<typeof api.suppliers.save>),
      editing ? "Supplier updated" : "Supplier created",
    );
    if (ok) {
      setEditing(null);
      setCreating(false);
    }
  }

  async function remove(s: Supplier) {
    if (!window.confirm(`Delete supplier ${s.name}?`)) return;
    await run(() => m(api.suppliers.remove, { key: k, id: s._id as any }), "Supplier removed");
  }

  const showForm = creating || editing;

  return (
    <Panel
      title="Suppliers"
      subtitle={`${data.suppliers.length} suppliers on record`}
      actions={
        <button onClick={startCreate} className={btnCls}>
          <Plus className="h-4 w-4" /> New supplier
        </button>
      }
    >
      {showForm && (
        <div className={`${cardCls} space-y-4 p-5`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input
                className={inputCls}
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Contact name">
              <input
                className={inputCls}
                value={form.contactName ?? ""}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <input
                className={inputCls}
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                className={inputCls}
                value={form.email ?? ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Address">
                <input
                  className={inputCls}
                  value={form.address ?? ""}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Notes">
                <textarea
                  className={inputCls}
                  rows={2}
                  value={form.notes ?? ""}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.active ?? true}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Active
            </label>
          </div>
          <div className="flex gap-2">
            <button onClick={() => void save()} className={btnCls}>
              {editing ? "Save changes" : "Create supplier"}
            </button>
            <button
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
              className={btnAltCls}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className={`${cardCls} p-4`}>
        <Toolbar>
          <SearchBox value={find} onChange={setFind} placeholder="Search suppliers" />
        </Toolbar>
      </div>

      {shown.length === 0 ? (
        <div className={cardCls}>
          <Empty
            title="No suppliers"
            hint="Add your first supplier to start raising purchase orders."
          />
        </div>
      ) : (
        <div className={`${cardCls} divide-y divide-border`}>
          {shown.map((s) => (
            <div key={s._id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{s.name}</p>
                <p className="text-xs text-muted-foreground">
                  {s.contactName || "—"} · {s.phone || "—"} · {s.email || "—"}
                </p>
                {s.address && <p className="text-xs text-muted-foreground">{s.address}</p>}
              </div>
              <Badge tone={s.active ? "success" : "neutral"}>
                {s.active ? "Active" : "Inactive"}
              </Badge>
              <div className="flex gap-2">
                <button onClick={() => startEdit(s)} className={btnAltCls}>
                  Edit
                </button>
                <button onClick={() => void remove(s)} className={btnAltCls} aria-label={`Delete ${s.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
