"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, Search } from "lucide-react";
import type { EventRow } from "@/lib/queries";
import { CATEGORIES, fmtDate } from "@/lib/meta";
import { useMoney } from "@/components/ui/Money";
import { AvatarStack } from "@/components/ui/Avatar";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { ProgressBar } from "@/components/ui/Charts";
import { Empty } from "@/components/PageHeader";

export function EventsBrowser({ events }: { events: EventRow[] }) {
  const f = useMoney();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "open" | "closed">("all");
  const [cat, setCat] = useState<string>("all");

  const list = useMemo(
    () =>
      events.filter(
        (e) =>
          (status === "all" || e.status === status) &&
          (cat === "all" || e.category === cat) &&
          (!q || e.title.toLowerCase().includes(q.toLowerCase()))
      ),
    [events, q, status, cat]
  );

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
          <input className="input pl-10" placeholder="Search events" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="inline-flex self-start rounded-full bg-fill/12 p-1">
          {(["all", "open", "closed"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`rounded-full px-3 py-1.5 text-[13px] font-medium capitalize transition ${status === s ? "bg-card shadow-sm" : "text-sub"}`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-1.5">
        {[["all", "All"], ...Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setCat(k)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-medium transition ${
              cat === k ? "bg-ink text-app" : "bg-fill/10 text-sub hover:bg-fill/15"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card">
          <Empty
            icon={<CalendarDays className="h-6 w-6" />}
            title={events.length ? "No matching events" : "No events yet"}
            body={events.length ? "Try a different search or filter." : "Create your first group order or trip to start tracking dues."}
            action={!events.length ? <Link href="/events/new" className="btn btn-primary">Create event</Link> : undefined}
          />
        </div>
      ) : (
        <div className="stagger grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((e) => {
            const pct = e.target ? e.collected / e.target : 0;
            const done = e.target > 0 && e.collected >= e.target;
            return (
              <Link key={e.id} href={`/events/${e.id}`} className="card group flex min-w-0 flex-col p-4 transition duration-200 hover:-translate-y-1">
                <div className="flex items-start gap-3.5">
                  <CategoryTile category={e.category} size={48} />
                  <div className="min-w-0 flex-1">
                    <h3 className="line-clamp-2 break-words text-[17px] font-semibold leading-tight">{e.title}</h3>
                    <p className="mt-0.5 text-[13px] text-sub">{fmtDate(e.event_date)}</p>
                  </div>
                  {e.status === "closed" ? (
                    <span className="chip chip-gray">Closed</span>
                  ) : done ? (
                    <span className="chip chip-ok">Settled</span>
                  ) : (
                    <span className="chip chip-blue">Open</span>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-4">
                  <div>
                    <div className="break-all text-[22px] font-bold leading-none tracking-tight">{f(e.target)}</div>
                    <div className="mt-1 text-[12px] text-sub">{f(e.collected)} collected</div>
                  </div>
                  <div className="text-right text-[13px] font-semibold text-sub">{Math.round(pct * 100)}%</div>
                </div>
                <ProgressBar value={pct} className="mt-2.5" tone={done ? "ok" : "accent"} />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <AvatarStack raw={e.avatars} total={e.pcount} />
                  <span className="text-[12px] text-sub">
                    {e.paid_count}/{e.pcount} paid
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
