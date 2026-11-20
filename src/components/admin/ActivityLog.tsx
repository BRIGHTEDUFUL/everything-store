import { History } from "lucide-react";
import type { AuditEvent } from "@/lib/admin-api";
import { auditTone, dateTimeLabel } from "./types";
import { Badge, cardCls, Empty, Panel } from "./ui";

/**
 * Activity log tab — read-only feed of the `audit` events collected by the
 * backend (`convex/audit.ts` · `adminList`).
 */
export default function ActivityLog({ k, audit }: { k: string; audit: AuditEvent[] }) {
  void k;

  return (
    <Panel
      title="Activity log"
      subtitle={`${audit.length} recorded ${audit.length === 1 ? "event" : "events"}`}
    >
      {audit.length === 0 ? (
        <div className={cardCls}>
          <Empty
            title="No activity yet"
            hint="Owner actions such as saves, status changes and stock movements will show up here."
          />
        </div>
      ) : (
        <div className="space-y-3">
          {audit.map((e) => (
            <div key={e._id} className={`${cardCls} flex flex-wrap items-start gap-4 p-5`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                <History className="h-5 w-5" />
              </span>
              <div className="min-w-52 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{e.summary}</p>
                  <Badge tone={auditTone(e.action)}>{e.action}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {e.actor} · {dateTimeLabel(e.at)}
                </p>
                {e.detail && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {e.detail}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
