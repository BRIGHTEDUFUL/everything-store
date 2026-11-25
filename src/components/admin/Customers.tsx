/* eslint-disable @typescript-eslint/no-explicit-any */
import { Fragment, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  KeyRound,
  Pencil,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { api, m } from "@/lib/admin-api";
import { money } from "@/lib/products";
import type { AdminData, CustomerFull, CustomerRole, Run } from "./types";
import { dateLabel } from "./types";
import {
  Badge,
  btnAccentCls,
  btnAltCls,
  btnCls,
  btnDangerCls,
  cardCls,
  Empty,
  fulfillmentTone,
  inputCls,
  labelCls,
  Panel,
  Search as SearchBox,
  Stat,
  textareaCls,
} from "./ui";

type AccountFilter = "all" | "staff" | "registered" | "guest" | "suspended";

const ROLE_LABELS: Record<CustomerRole, string> = {
  admin: "Admin",
  manager: "Manager",
  staff: "Staff",
  customer: "Customer",
};

function getRole(c: CustomerFull): CustomerRole {
  if (c.role) return c.role;
  if (c.tags?.includes("admin")) return "admin";
  if (c.tags?.includes("manager")) return "manager";
  if (c.tags?.includes("staff")) return "staff";
  return "customer";
}

function roleTone(role: CustomerRole) {
  switch (role) {
    case "admin":
      return "accent" as const;
    case "manager":
      return "warn" as const;
    case "staff":
      return "success" as const;
    default:
      return "neutral" as const;
  }
}

function generatePassword(len = 12): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
  let out = "";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  for (let i = 0; i < len; i++) {
    out += chars[arr[i]! % chars.length];
  }
  return out;
}

export default function Customers({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [find, setFind] = useState("");
  const [filter, setFilter] = useState<AccountFilter>("all");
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

  // Create account modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    address: "",
    role: "staff" as CustomerRole,
    password: "",
    tags: "",
    note: "",
  });

  // Promote / Role modal
  const [roleTarget, setRoleTarget] = useState<CustomerFull | null>(null);
  const [roleDraft, setRoleDraft] = useState<CustomerRole>("staff");
  const [rolePassword, setRolePassword] = useState("");

  // Reset Password modal
  const [pwTarget, setPwTarget] = useState<CustomerFull | null>(null);
  const [pwDraft, setPwDraft] = useState("");

  const counts = useMemo(() => {
    let staff = 0;
    let registered = 0;
    let guest = 0;
    let suspended = 0;
    for (const c of data.customers) {
      const role = getRole(c);
      if (role !== "customer") staff++;
      if (c.hasPassword) registered++;
      else guest++;
      if (c.status === "suspended") suspended++;
    }
    return { total: data.customers.length, staff, registered, guest, suspended };
  }, [data.customers]);

  const shown = useMemo(() => {
    const needle = find.trim().toLowerCase();
    return data.customers.filter((c) => {
      const role = getRole(c);
      if (filter === "staff" && role === "customer") return false;
      if (filter === "registered" && !c.hasPassword) return false;
      if (filter === "guest" && c.hasPassword) return false;
      if (filter === "suspended" && c.status !== "suspended") return false;
      if (
        needle &&
        !`${c.name} ${c.email} ${c.phone} ${c.city} ${role} ${(c.tags ?? []).join(" ")}`
          .toLowerCase()
          .includes(needle)
      ) {
        return false;
      }
      return true;
    });
  }, [data.customers, find, filter]);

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

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(async () => {
      await m(api.customers.createAccount, {
        key: k,
        email: createForm.email,
        name: createForm.name,
        phone: createForm.phone || undefined,
        city: createForm.city || undefined,
        address: createForm.address || undefined,
        role: createForm.role,
        password: createForm.password || undefined,
        tags: createForm.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        note: createForm.note || undefined,
      });
    }, `Account created for ${createForm.email}`);
    if (ok) {
      setCreateOpen(false);
      setCreateForm({
        name: "",
        email: "",
        phone: "",
        city: "",
        address: "",
        role: "staff",
        password: "",
        tags: "",
        note: "",
      });
    }
  };

  const handleSetRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleTarget) return;
    const ok = await run(async () => {
      await m(api.customers.setRole, {
        key: k,
        id: roleTarget._id as any,
        role: roleDraft,
        ...(rolePassword.trim() ? { initialPassword: rolePassword.trim() } : {}),
      });
    }, `${roleTarget.name || roleTarget.email} is now ${ROLE_LABELS[roleDraft]}`);
    if (ok) {
      setRoleTarget(null);
      setRolePassword("");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwTarget) return;
    const ok = await run(async () => {
      await m(api.customers.resetPassword, {
        key: k,
        id: pwTarget._id as any,
        newPassword: pwDraft,
      });
    }, `Password updated for ${pwTarget.email}`);
    if (ok) {
      setPwTarget(null);
      setPwDraft("");
    }
  };

  const handleToggleStatus = (c: CustomerFull) => {
    const next = c.status === "suspended" ? "active" : "suspended";
    const verb = next === "suspended" ? "Suspend" : "Activate";
    if (
      !window.confirm(
        `${verb} account for ${c.email}? ${
          next === "suspended"
            ? "They will be logged out immediately and blocked from signing in."
            : "They will be able to sign in again."
        }`,
      )
    ) {
      return;
    }
    void run(
      () => m(api.customers.setStatus, { key: k, id: c._id as any, status: next }),
      `Account ${next === "suspended" ? "suspended" : "activated"}`,
    );
  };

  const handleDeleteAccount = (c: CustomerFull) => {
    if (
      !window.confirm(
        `Permanently delete account ${c.email}? Past order records will be kept for accounting, but the account and login credentials will be removed.`,
      )
    ) {
      return;
    }
    void run(
      () => m(api.customers.deleteAccount, { key: k, id: c._id as any }),
      `Deleted ${c.email}`,
    );
  };

  const filterTabs: { id: AccountFilter; label: string; count: number }[] = [
    { id: "all", label: "All accounts", count: counts.total },
    { id: "staff", label: "Admins & Staff", count: counts.staff },
    { id: "registered", label: "Registered", count: counts.registered },
    { id: "guest", label: "Guests", count: counts.guest },
    { id: "suspended", label: "Suspended", count: counts.suspended },
  ];

  return (
    <Panel
      title="Accounts & Customers"
      subtitle="Promote team members to Admin/Staff, manage roles, reset passwords, and view customer history"
      actions={
        <button onClick={() => setCreateOpen(true)} className={btnAccentCls}>
          <UserPlus className="h-4 w-4" /> New Account
        </button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Accounts" value={counts.total} sub="Shoppers & team" />
        <Stat label="Admins & Staff" value={counts.staff} sub="Elevated access" tone="accent" />
        <Stat label="Registered Logins" value={counts.registered} sub="Password configured" />
        <Stat
          label="Suspended"
          value={counts.suspended}
          sub="Blocked from sign-in"
          tone={counts.suspended > 0 ? "destructive" : undefined}
        />
      </div>

      <div className={`${cardCls} space-y-4 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setFilter(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  filter === t.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label} <span className="ml-1 opacity-70">{t.count}</span>
              </button>
            ))}
          </div>
          <div className="w-full sm:w-72">
            <SearchBox
              value={find}
              onChange={setFind}
              placeholder="Search name, email, role or city"
            />
          </div>
        </div>
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        {shown.length === 0 ? (
          <Empty
            title="No matching accounts"
            hint={
              filter === "all" && !find
                ? "Create a new account or wait for customers to order."
                : "Try clearing your search or switching account filters."
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3" />
                  <th className="px-2 py-3">Account</th>
                  <th className="px-2 py-3">Role & Status</th>
                  <th className="px-2 py-3">Contact</th>
                  <th className="px-2 py-3">Orders</th>
                  <th className="px-2 py-3">Total spent</th>
                  <th className="px-2 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((c) => {
                  const isOpen = expanded === c._id;
                  const history = historyFor(c);
                  const role = getRole(c);
                  const isSuspended = c.status === "suspended";
                  return (
                    <Fragment key={c._id}>
                      <tr className={`${isOpen ? "bg-muted/40" : ""} ${isSuspended ? "opacity-65" : ""}`}>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setExpanded(isOpen ? null : c._id)}
                            aria-label={isOpen ? "Collapse details" : "Expand details"}
                            aria-expanded={isOpen}
                            className="grid h-7 w-7 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-primary"
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                            />
                          </button>
                        </td>
                        <td className="px-2 py-3">
                          <p className="font-medium">{c.name || "Unnamed account"}</p>
                          <p className="text-xs text-muted-foreground">{c.city || "—"}</p>
                          {(c.tags ?? []).filter((t) => !["admin", "staff", "manager"].includes(t)).length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {(c.tags ?? [])
                                .filter((t) => !["admin", "staff", "manager"].includes(t))
                                .map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                                  >
                                    {tag}
                                  </span>
                                ))}
                            </div>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={roleTone(role)}>
                              {role === "admin" && <ShieldCheck className="mr-1 inline h-3 w-3" />}
                              {ROLE_LABELS[role]}
                            </Badge>
                            {isSuspended ? (
                              <Badge tone="danger">Suspended</Badge>
                            ) : c.hasPassword ? (
                              <Badge tone="neutral">
                                <KeyRound className="mr-1 inline h-3 w-3" /> Login
                              </Badge>
                            ) : (
                              <span className="text-[11px] text-muted-foreground">Guest</span>
                            )}
                          </div>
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
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setRoleTarget(c);
                                setRoleDraft(role);
                                setRolePassword("");
                              }}
                              title="Promote or change role"
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium transition hover:border-accent hover:text-accent"
                            >
                              <UserCog className="h-3.5 w-3.5" />
                              {role === "customer" ? "Promote" : "Role"}
                            </button>
                            <button
                              onClick={() => {
                                setPwTarget(c);
                                setPwDraft("");
                              }}
                              title="Set or reset password"
                              className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium transition hover:border-primary"
                            >
                              <KeyRound className="h-3.5 w-3.5" /> Password
                            </button>
                            <button
                              onClick={() => handleToggleStatus(c)}
                              title={isSuspended ? "Activate account" : "Suspend account"}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                                isSuspended
                                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20"
                                  : "border-border bg-background text-muted-foreground hover:border-destructive hover:text-destructive"
                              }`}
                            >
                              {isSuspended ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Activate
                                </>
                              ) : (
                                <>
                                  <Ban className="h-3.5 w-3.5" /> Suspend
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr>
                          <td colSpan={8} className="bg-muted/20 px-6 py-4">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  onClick={() => {
                                    setEditing(editing === c._id ? null : c._id);
                                    setNoteFor(null);
                                    setEditForm({
                                      name: c.name,
                                      phone: c.phone,
                                      address: c.address,
                                      city: c.city,
                                      tags: (c.tags ?? []).join(", "),
                                    });
                                  }}
                                  className={btnAltCls}
                                >
                                  <Pencil className="h-3.5 w-3.5" /> Edit profile
                                </button>
                                <button
                                  onClick={() => {
                                    setNoteFor(noteFor === c._id ? null : c._id);
                                    setEditing(null);
                                    setDraft(c.note ?? "");
                                  }}
                                  className={btnAltCls}
                                >
                                  {c.note ? "Edit note" : "Add note"}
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
                                  className={btnAltCls}
                                >
                                  Merge into…
                                </button>
                              </div>
                              <button
                                onClick={() => handleDeleteAccount(c)}
                                className={btnDangerCls}
                              >
                                <Trash2 className="h-3.5 w-3.5" /> Delete account
                              </button>
                            </div>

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
                                  placeholder="Tags (comma separated, e.g. vip, wholesale)"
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
                                        "Account updated",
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
                                  placeholder="Delivery instructions, account permissions notes…"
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
                                <Users className="h-4 w-4" /> No orders found for this account.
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

      {/* Create Account Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-display text-2xl">Create Account</h3>
                <p className="text-xs text-muted-foreground">
                  Add a new Admin, Staff, Manager, or Customer account
                </p>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelCls}>
                  Full name *
                  <input
                    required
                    className={inputCls}
                    placeholder="Kwame Mensah"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  />
                </label>
                <label className={labelCls}>
                  Email *
                  <input
                    required
                    type="email"
                    className={inputCls}
                    placeholder="kwame@akomamarket.com"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  />
                </label>
                <label className={labelCls}>
                  Role *
                  <select
                    className={inputCls}
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, role: e.target.value as CustomerRole })
                    }
                  >
                    <option value="customer">Customer (Shopper)</option>
                    <option value="staff">Staff (Admin Console)</option>
                    <option value="manager">Manager (Admin Console)</option>
                    <option value="admin">Administrator (Full Access)</option>
                  </select>
                </label>
                <label className={labelCls}>
                  Phone
                  <input
                    className={inputCls}
                    placeholder="055 000 0000"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  />
                </label>
              </div>
              <label className={labelCls}>
                Initial Password {createForm.role !== "customer" ? "(recommended, min 8 chars)" : "(optional, min 8 chars)"}
                <div className="flex gap-2">
                  <input
                    type="text"
                    minLength={createForm.password ? 8 : undefined}
                    className={inputCls}
                    placeholder="Min 8 characters"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setCreateForm({ ...createForm, password: generatePassword() })}
                    className={btnAltCls}
                  >
                    Generate
                  </button>
                </div>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className={labelCls}>
                  City
                  <input
                    className={inputCls}
                    placeholder="Accra"
                    value={createForm.city}
                    onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                  />
                </label>
                <label className={labelCls}>
                  Tags (comma separated)
                  <input
                    className={inputCls}
                    placeholder="vip, wholesale"
                    value={createForm.tags}
                    onChange={(e) => setCreateForm({ ...createForm, tags: e.target.value })}
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setCreateOpen(false)} className={btnAltCls}>
                  Cancel
                </button>
                <button type="submit" className={btnAccentCls}>
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Promote / Change Role Modal */}
      {roleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-accent" />
                <h3 className="font-display text-2xl">Promote / Change Role</h3>
              </div>
              <button
                onClick={() => setRoleTarget(null)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Update permissions for <span className="font-medium text-foreground">{roleTarget.name || roleTarget.email}</span> ({roleTarget.email}).
            </p>
            <form onSubmit={handleSetRole} className="space-y-4">
              <label className={labelCls}>
                Account Role
                <select
                  className={inputCls}
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value as CustomerRole)}
                >
                  <option value="customer">Customer — Storefront shopping only</option>
                  <option value="staff">Staff — Can sign in to Admin Console</option>
                  <option value="manager">Manager — Can sign in to Admin Console</option>
                  <option value="admin">Administrator — Full Admin Console access</option>
                </select>
              </label>

              {roleDraft !== "customer" && !roleTarget.hasPassword && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                  This account was created from a guest order and does not have a password yet. Set an initial password below so they can log in at <code>/admin</code>.
                </div>
              )}

              {roleDraft !== "customer" && (
                <label className={labelCls}>
                  {roleTarget.hasPassword ? "New Password (optional)" : "Set Initial Password (min 8 chars)"}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      required={!roleTarget.hasPassword}
                      minLength={rolePassword ? 8 : undefined}
                      className={inputCls}
                      placeholder={roleTarget.hasPassword ? "Leave blank to keep existing" : "Min 8 characters"}
                      value={rolePassword}
                      onChange={(e) => setRolePassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setRolePassword(generatePassword())}
                      className={btnAltCls}
                    >
                      Generate
                    </button>
                  </div>
                </label>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRoleTarget(null)} className={btnAltCls}>
                  Cancel
                </button>
                <button type="submit" className={btnAccentCls}>
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {pwTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-5 w-5 text-accent" />
                <h3 className="font-display text-2xl">Set / Reset Password</h3>
              </div>
              <button
                onClick={() => setPwTarget(null)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-muted-foreground">
              Set a new login password for <span className="font-medium text-foreground">{pwTarget.email}</span>. All existing sessions will be logged out.
            </p>
            <form onSubmit={handleResetPassword} className="space-y-4">
              <label className={labelCls}>
                New Password (min 8 characters)
                <div className="flex gap-2">
                  <input
                    required
                    type="text"
                    minLength={8}
                    className={inputCls}
                    placeholder="Enter new password"
                    value={pwDraft}
                    onChange={(e) => setPwDraft(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setPwDraft(generatePassword())}
                    className={btnAltCls}
                  >
                    Generate
                  </button>
                </div>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPwTarget(null)} className={btnAltCls}>
                  Cancel
                </button>
                <button type="submit" className={btnAccentCls}>
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Panel>
  );
}
