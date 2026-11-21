/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, useMemo, useState } from "react";
import { ChevronDown, Pencil, Users } from "lucide-react";
import { api, m } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, CustomerFull, Run } from "./types";
import { dateLabel } from "./types";
import {
  Badge,
  btnAltCls,
  btnCls,
  cardCls,
  Empty,
  fulfillmentTone,
  inputCls,
  Panel,
  Search as SearchBox,
  textareaCls,
} from "./ui";

export default function Customers({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    tags: "",
  });

  const shown = useMemo(() => {
    const needle = find.trim().toLowerCase();
    return data.customers.filter(
      (c) => !needle || `${c.name} ${c.email} ${c.phone} ${c.city}`.toLowerCase().includes(needle),
    );
  }, [data.customers, find]);

  const historyFor = (c: CustomerFull) =>
    data.orders
      .filter(
        (o) => o.customerId === c._id || o.customer.email.toLowerCase() === c.email.toLowerCase(),
      )
      .sort((a, b) => b.createdAt - a.createdAt);

  const saveNote = (c: CustomerFull) =>
    run(async () => {
      await m(api.customers.setNote, { key: k, id: c._id as any, note: draft });
    }, "Note saved").then((ok) => {
      if (ok) setNoteFor(null);
    });

  return (
    <Panel title="Customers" subtitle={`${data.customers.length} people have ordered from you`}>
      <div className={`${cardCls} p-4`}>
        <SearchBox
          value={find}
          onChange={setFind}
          placeholder="Search name, email, phone or city"
        />
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        {shown.length === 0 ? (
          <Empty
            title="No customers yet"
            hint="Customers appear here automatically after their first order."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3" />
                  <th className="px-2 py-3">Customer</th>
                  <th className="px-2 py-3">Contact</th>
                  <th className="px-2 py-3">Orders</th>
                  <th className="px-2 py-3">Total spent</th>
                  <th className="px-2 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((c) => {
                  const isOpen = expanded === c._id;
                  const history = historyFor(c);
                  return (
                    <Fragment key={c._id}>
                      <tr className={isOpen ? "bg-muted/40" : undefined}>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setExpanded(isOpen ? null : c._id)}
                            aria-label={isOpen ? "Collapse order history" : "Expand order history"}
                            aria-expanded={isOpen}
                            className="grid h-7 w-7 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-primary"
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                            />
                          </button>
                        </td>
                        <td className="px-2 py-3">
                          <p className="font-medium">{c.name || "Unnamed customer"}</p>
                          <p className="text-xs text-muted-foreground">{c.city || "—"}</p>
                        </td>
                        <td className="px-2 py-3 text-muted-foreground">
                          <p>{c.email}</p>
                          <p className="text-xs">{c.phone || "—"}</p>
                        </td>
                        <td className="tabular px-2 py-3 font-semibold">{c.ordersCount}</td>
                        <td className="tabular px-2 py-3 font-semibold">{money(c.totalSpent)}</td>
                        <td className="whitespace-nowrap px-2 py-3 text-xs text-muted-foreground">
                          {dateLabel(c.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <button
                              onClick={() => {
                                setNoteFor(noteFor === c._id ? null : c._id);
                                setDraft(c.note ?? "");
                              }}
                              className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                            >
                              <Pencil className="h-3.5 w-3.5" /> {c.note ? "Edit note" : "Add note"}
                            </button>
                            <button
                              onClick={() => {
                                setEditing(c._id);
                                setEditForm({
                                  name: c.name,
                                  phone: c.phone,
                                  address: c.address,
                                  city: c.city,
                                  tags: (c.tags ?? []).join(", "),
                                });
                              }}
                              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-accent"
                            >
                              Edit profile
                            </button>
                            <button
                              onClick={() => {
                                const targetEmail = window.prompt(
                                  "Merge this customer into another customer. Enter the target customer's email:",
                                );
                                if (!targetEmail) return;
                                const target = data.customers.find(
                                  (x) =>
                                    x.email.toLowerCase() === targetEmail.trim().toLowerCase() &&
                                    x._id !== c._id,
                                );
                                if (!target) {
                                  alert("No matching customer found.");
                                  return;
                                }
                                if (
                                  !window.confirm(
                                    `Merge ${c.email} into ${target.email}? This cannot be undone.`,
                                  )
                                )
                                  return;
                                void run(
                                  () =>
                                    m(api.customers.merge, {
                                      key: k,
                                      targetId: target._id as any,
                                      sourceId: c._id as any,
                                    }),
                                  "Customers merged",
                                );
                              }}
                              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-accent"
                            >
                              Merge into…
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="bg-muted/20 px-6 py-4">
                            {editing === c._id && (
                              <div className="mb-4 max-w-xl space-y-2 rounded-2xl bg-card p-4">
                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                  Edit profile
                                </p>
                                <input
                                  className={inputCls}
                                  placeholder="Name"
                                  value={editForm.name}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, name: e.target.value })
                                  }
                                />
                                <input
                                  className={inputCls}
                                  placeholder="Phone"
                                  value={editForm.phone}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, phone: e.target.value })
                                  }
                                />
                                <input
                                  className={inputCls}
                                  placeholder="Address"
                                  value={editForm.address}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, address: e.target.value })
                                  }
                                />
                                <input
                                  className={inputCls}
                                  placeholder="City"
                                  value={editForm.city}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, city: e.target.value })
                                  }
                                />
                                <input
                                  className={inputCls}
                                  placeholder="Tags (comma separated)"
                                  value={editForm.tags}
                                  onChange={(e) =>
                                    setEditForm({ ...editForm, tags: e.target.value })
                                  }
                                />
                                <div className="flex gap-2">
                                  <button
                                    onClick={() =>
                                      void run(
                                        () =>
                                          m(api.customers.update, {
                                            key: k,
                                            id: c._id as any,
                                            name: editForm.name,
                                            phone: editForm.phone,
                                            address: editForm.address,
                                            city: editForm.city,
                                            tags: editForm.tags
                                              .split(",")
                                              .map((t) => t.trim())
                                              .filter(Boolean),
                                          }),
                                        "Customer updated",
                                      ).then((ok) => {
                                        if (ok) setEditing(null);
                                      })
                                    }
                                    className={btnCls}
                                  >
                                    Save
                                  </button>
                                  <button onClick={() => setEditing(null)} className={btnAltCls}>
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                            {noteFor === c._id && (
                              <div className="mb-4 max-w-xl space-y-2 rounded-2xl bg-card p-4">
                                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                  Private note
                                </p>
                                <textarea
                                  value={draft}
                                  onChange={(e) => setDraft(e.target.value)}
                                  className={textareaCls}
                                  placeholder="Delivery instructions, preferences…"
                                />
                                <div className="flex gap-2">
                                  <button onClick={() => void saveNote(c)} className={btnCls}>
                                    Save note
                                  </button>
                                  <button onClick={() => setNoteFor(null)} className={btnAltCls}>
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            )}
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                              Order history
                            </p>
                            {history.length === 0 ? (
                              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Users className="h-4 w-4" /> No orders found for this customer.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                {history.map((o) => (
                                  <div
                                    key={o._id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                                  >
                                    <div>
                                      <p className="font-medium">{o.reference}</p>
                                      <p className="text-xs text-muted-foreground">
                                        {dateLabel(o.createdAt)} ·{" "}
                                        {o.items.reduce((n, i) => n + i.qty, 0)} item(s)
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge
                                        tone={
                                          o.paymentStatus === "paid"
                                            ? "success"
                                            : o.paymentStatus === "pending"
                                              ? "warn"
                                              : "danger"
                                        }
                                      >
                                        {o.paymentStatus}
                                      </Badge>
                                      <Badge tone={fulfillmentTone(o.fulfillmentStatus)}>
                                        {o.fulfillmentStatus}
                                      </Badge>
                                      <span className="tabular font-semibold">
                                        {money(o.total)}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Panel>
  );
}
