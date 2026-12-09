"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Receipt, Search } from "lucide-react";
import type { PaymentRow } from "@/lib/queries";
import { METHODS, fmtDate } from "@/lib/meta";
import { useMoney } from "@/components/ui/Money";
import { Avatar } from "@/components/ui/Avatar";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { Empty } from "@/components/PageHeader";

export function PaymentsTable({ rows }: { rows: PaymentRow[] }) {
  const f = useMoney();
  const [q, setQ] = useState("");
  const [method, setMethod] = useState("all");
  const list = useMemo(
    () =>
      rows.filter(
        (r) =>
          (method === "all" || r.method === method) &&
          (!q || `${r.user_name} ${r.event_title} ${r.note ?? ""}`.toLowerCase().includes(q.toLowerCase()))
      ),
    [rows, q, method]
  );
  const sum = list.reduce((s, r) => s + r.amount, 0);

  // group by day
  const groups = useMemo(() => {
    const m = new Map<string, PaymentRow[]>();
    for (const r of list) {
      const k = r.created_at.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), r]);
    }
    return [...m.entries()];
  }, [list]);

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
          <input className="input pl-10" placeholder="Search by person, event or note" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-48" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="all">All methods</option>
          {Object.entries(METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      {list.length === 0 ? (
        <div className="card"><Empty icon={<Receipt className="h-6 w-6" />} title="No payments found" body="Recorded payments will appear here." /></div>
      ) : (
        <>
          <p className="mb-3 ml-1 text-[13px] text-sub">{list.length} {list.length === 1 ? "payment" : "payments"} · net <span className="font-semibold text-ink">{f(sum)}</span></p>
          <div className="space-y-5">
            {groups.map(([day, items]) => (
              <section key={day}>
                <h3 className="eyebrow mb-2 ml-1">{fmtDate(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
                <ul className="card divide-list px-1.5">
                  {items.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 px-2.5 py-3">
                      <Avatar name={r.user_name} color={r.user_color} size={40} />
                      <div className="min-w-0 flex-1">
                        <Link href={`/members/${r.user_id}`} className="block truncate text-[15px] font-semibold hover:underline">{r.user_name}</Link>
                        <Link href={`/events/${r.event_id}`} className="flex items-center gap-1.5 text-[13px] text-sub hover:text-ink">
                          <CategoryTile category={r.event_category} size={16} />
                          <span className="truncate">{r.event_title}</span>
                          <span>· {METHODS[r.method] ?? r.method}</span>
                        </Link>
                      </div>
                      <div className="text-right">
                        <div className={`text-[16px] font-semibold ${r.amount < 0 ? "text-bad" : "text-ok"}`}>{r.amount < 0 ? "−" : "+"}{f(Math.abs(r.amount))}</div>
                        <div className="text-[12px] text-sub">{new Date(r.created_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
