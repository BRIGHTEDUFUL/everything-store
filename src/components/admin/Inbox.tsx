/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { Check, Inbox as InboxIcon, Mail, UserPlus } from "lucide-react";
import { api, m } from "@/lib/admin-api";
import type { AdminData, LeadFull, Run } from "./types";
import { dateTimeLabel } from "./types";
import { Badge, btnAltCls, cardCls, Empty, Panel, Toolbar } from "./ui";

export default function Inbox({ data, k, run }: { data: AdminData; k: string; run: Run }) {
  const [type, setType] = useState<"all" | "newsletter" | "contact">("all");
  const [unreadOnly, setUnreadOnly] = useState(false);

  const shown = useMemo(() => {
    return data.leads.filter((l) => {
      if (type !== "all" && l.type !== type) return false;
      if (unreadOnly && l.read) return false;
      return true;
    });
  }, [data.leads, type, unreadOnly]);

  const unread = data.leads.filter((l) => !l.read).length;

  const toggle = (l: LeadFull) =>
    run(
      () => m(api.leads.markRead, { key: k, id: l._id as any, read: !l.read }),
      l.read ? "Marked as unread" : "Marked as read",
    );

  return (
    <Panel
      title="Inbox"
      subtitle={`${unread} unread · ${data.leads.length} total messages and sign-ups`}
    >
      <div className={`${cardCls} p-4`}>
        <Toolbar>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as typeof type)}
            aria-label="Filter by type"
            className="rounded-xl border border-border bg-background px-3 py-2 text-sm"
          >
            <option value="all">All types</option>
            <option value="contact">Contact messages</option>
            <option value="newsletter">Newsletter sign-ups</option>
          </select>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={unreadOnly}
              onChange={(e) => setUnreadOnly(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            Unread only
          </label>
        </Toolbar>
      </div>

      {shown.length === 0 ? (
        <div className={cardCls}>
          <Empty title="Nothing here" hint="New messages and sign-ups will arrive in this inbox." />
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((l) => (
            <div
              key={l._id}
              className={`${cardCls} flex flex-wrap items-start gap-4 p-5 ${l.read ? "" : "border-l-4 border-l-accent"}`}
            >
              <span
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${l.read ? "bg-muted text-muted-foreground" : "bg-accent/15 text-accent"}`}
              >
                {l.type === "contact" ? (
                  <Mail className="h-5 w-5" />
                ) : (
                  <InboxIcon className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-52 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={`font-medium ${l.read ? "" : "font-semibold"}`}>
                    {l.name || l.email}
                  </p>
                  <Badge tone={l.type === "contact" ? "info" : "neutral"}>{l.type}</Badge>
                  {!l.read && <Badge tone="accent">Unread</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {l.email} · {dateTimeLabel(l.createdAt)}
                </p>
                {l.message && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{l.message}</p>
                )}
              </div>
              <button onClick={() => void toggle(l)} className={btnAltCls}>
                {l.read ? <Mail className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                {l.read ? "Mark unread" : "Mark read"}
              </button>
              <button
                onClick={() =>
                  void run(
                    () => m(api.leads.convertToCustomer, { key: k, id: l._id as any }),
                    "Lead converted to customer",
                  )
                }
                className={btnAltCls}
                title="Create a customer record from this lead"
              >
                <UserPlus className="h-4 w-4" /> Convert to customer
              </button>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
