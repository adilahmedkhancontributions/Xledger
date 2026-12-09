import { PayFromWallet } from "@/components/PayFromWallet";
import Link from "next/link";
import { CheckCircle2, Download, HandCoins, PartyPopper } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getMembers, getSettings } from "@/lib/queries";
import { fmtDate, moneyFmt, ROLE_LABEL } from "@/lib/meta";
import { PageHeader, Segmented, Empty } from "@/components/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressBar } from "@/components/ui/Charts";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { ReminderButton } from "@/components/ReminderButton";

export const metadata = { title: "Dues" };

type Line = { created_by:string; user_id: string; event_id: string; title: string; category: string; event_date: string; remaining: number };

export default async function DuesPage() {
  const user = await requireUser();
  const [members, s, lines] = await Promise.all([
    getMembers(),
    getSettings(),
    query<Line>(
      `SELECT e.created_by, p.user_id, e.id AS event_id, e.title, e.category, e.event_date,
          p.share - COALESCE((SELECT SUM(amount) FROM payments y WHERE y.event_id = e.id AND y.user_id = p.user_id), 0) AS remaining
       FROM event_participants p JOIN events e ON e.id = p.event_id
       ORDER BY e.event_date ASC`
    ),
  ]);
  const f = (n: number) => moneyFmt(n, s.currency);
  const byUser = new Map<string, Line[]>();
  for (const l of lines) if (l.remaining > 0) byUser.set(l.user_id, [...(byUser.get(l.user_id) ?? []), l]);

  const owing = members.filter((m) => m.balance > 0).sort((a, b) => b.balance - a.balance);
  const clear = members.filter((m) => m.balance <= 0 && m.owed > 0);
  const total = owing.reduce((a, m) => a + m.balance, 0);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dues"
        subtitle="The honest answer to “who hasn't paid?”"
        actions={
          <a href="/api/export?type=dues" className="btn btn-gray">
            <Download className="h-4 w-4" /> Export CSV
          </a>
        }
      />
      <Segmented items={[{ href: "/dues", label: "Outstanding" }, { href: "/history", label: "History" }]} current="/dues" />

      <div className="stagger space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card p-5">
            <div className="eyebrow">Total outstanding</div>
            <div className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight text-bad">{f(total)}</div>
          </div>
          <div className="card p-5">
            <div className="eyebrow">People with dues</div>
            <div className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight">{owing.length}</div>
          </div>
          <div className="card p-5">
            <div className="eyebrow">All clear</div>
            <div className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight text-ok">{clear.length}</div>
          </div>
        </div>

        <section className="card p-2 sm:p-3">
          {owing.length === 0 ? (
            <Empty icon={<PartyPopper className="h-6 w-6" />} title="Everyone is settled up" body="No pending dues anywhere. Enjoy the peace." />
          ) : (
            <ul className="divide-list">
              {owing.map((m) => {
                const ls = byUser.get(m.id) ?? [];
                const collectible = ls.filter(l => l.created_by === user.id).reduce((sum,l) => sum+l.remaining,0);
                return (
                  <li key={m.id} className="p-3 sm:p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <Avatar name={m.name} color={m.color} size={46} />
                      <Link href={`/members/${m.id}`} className="min-w-0 flex-1 basis-44">
                        <div className="truncate text-[16px] font-semibold">{m.name}</div>
                        <div className="text-[13px] text-sub">{ROLE_LABEL[m.role]} · {m.open_events} open {m.open_events === 1 ? "event" : "events"}</div>
                      </Link>
                      <div className="text-right">
                        <div className="text-[18px] font-bold text-bad">{f(m.balance)}</div>
                        <div className="text-[12px] text-sub">of {f(m.owed)}</div>
                      </div>
                      {user.role === "admin" && collectible > 0 && <PayFromWallet userId={m.id} title={m.name} due={collectible} balance={m.wallet_balance} />}
                      <ReminderButton name={m.name} phone={m.phone} lines={ls.map((l) => ({ title: l.title, remaining: l.remaining }))} />
                    </div>
                    <ProgressBar value={m.owed ? m.paid / m.owed : 0} className="mt-3 !h-1.5" tone="warn" />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {ls.map((l) => (
                        <Link key={l.event_id} href={`/events/${l.event_id}`} className="inline-flex items-center gap-2 rounded-full bg-fill/8 py-1 pl-1 pr-3 text-[13px] transition hover:bg-fill/14">
                          <CategoryTile category={l.category} size={22} />
                          <span className="max-w-[160px] truncate font-medium">{l.title}</span>
                          <span className="font-semibold text-bad">{f(l.remaining)}</span>
                        </Link>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {clear.length > 0 && (
          <section>
            <h2 className="section-title mb-3 flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-ok" /> Paid up</h2>
            <div className="flex flex-wrap gap-2.5">
              {clear.map((m) => (
                <Link key={m.id} href={`/members/${m.id}`} className="card flex items-center gap-2.5 py-2 pl-2 pr-4 transition hover:-translate-y-0.5">
                  <Avatar name={m.name} color={m.color} size={30} />
                  <span className="text-[14px] font-medium">{m.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
