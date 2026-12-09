import Link from "next/link";
import { Activity } from "lucide-react";
import type { ActivityRow } from "@/lib/queries";
import { fmtDate } from "@/lib/meta";
import { Avatar } from "@/components/ui/Avatar";
import { Empty } from "@/components/PageHeader";

export function Timeline({ items }: { items: ActivityRow[] }) {
  if (!items.length)
    return <div className="card"><Empty icon={<Activity className="h-6 w-6" />} title="No activity yet" body="Everything that happens in the ledger is logged here." /></div>;
  const groups = new Map<string, ActivityRow[]>();
  for (const a of items) {
    const k = a.created_at.slice(0, 10);
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  return (
    <div className="space-y-5">
      {[...groups.entries()].map(([day, list]) => (
        <section key={day}>
          <h3 className="eyebrow mb-2 ml-1">{fmtDate(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
          <ul className="card divide-list px-1.5">
            {list.map((a) => {
              const body = (
                <>
                  {a.actor_name ? <Avatar name={a.actor_name} color={a.actor_color ?? "blue"} size={34} /> : <span className="h-[34px] w-[34px] rounded-full bg-fill/15" />}
                  <p className="min-w-0 flex-1 text-[14.5px] leading-snug">{a.message}</p>
                  <span className="shrink-0 text-[12px] text-sub">{new Date(a.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                </>
              );
              return (
                <li key={a.id}>
                  {a.event_id ? (
                    <Link href={`/events/${a.event_id}`} className="flex items-center gap-3 rounded-2xl px-2.5 py-3 transition hover:bg-fill/8">{body}</Link>
                  ) : (
                    <div className="flex items-center gap-3 px-2.5 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
