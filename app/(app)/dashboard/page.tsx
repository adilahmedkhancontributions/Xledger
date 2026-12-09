import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Plus, TrendingUp, Users, Clock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDashboard, getSettings } from "@/lib/queries";
import { CATEGORIES, catOf, fmtDate, moneyFmt, timeAgo } from "@/lib/meta";
import { Greeting } from "@/components/Greeting";
import { Avatar, AvatarStack } from "@/components/ui/Avatar";
import { Bars, Donut, ProgressBar, ProgressRing } from "@/components/ui/Charts";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { Empty } from "@/components/PageHeader";

export const metadata = { title: "Overview" };

export default async function DashboardPage() {
  const user = await requireUser();
  const [d, s] = await Promise.all([getDashboard(user.id), getSettings()]);
  const f = (n: number) => moneyFmt(n, s.currency);
  const pct = d.owed > 0 ? d.paid / d.owed : 1;
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  const cats = Object.entries(CATEGORIES).map(([k, v]) => ({
    label: v.label,
    color: v.hex[0],
    value: d.byCategory.find((c) => c.category === k)?.total ?? 0,
  }));
  const catTotal = cats.reduce((a, b) => a + b.value, 0);
  const isAdmin = user.role === "admin";

  return (
    <div className="stagger space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow mb-1.5">{today}</div>
          <Greeting name={user.name} />
          <p className="mt-1.5 text-[16px] text-sub">Here&apos;s where {s.org_name} stands today.</p>
        </div>
        <Link href="/events/new" className="btn btn-primary btn-lg">
          <Plus className="h-5 w-5" /> New event
        </Link>
      </div>

      {/* Hero */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0a84ff] via-[#5e5ce6] to-[#bf5af2] p-6 text-white shadow-[0_24px_50px_-20px_rgba(10,132,255,.75)] sm:p-8 lg:col-span-3">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-sky-300/20 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="min-w-0">
              <div className="text-[13px] font-semibold uppercase tracking-[0.1em] text-white/75">Outstanding across the office</div>
              <div className="mt-2 text-[44px] font-bold leading-none tracking-tight sm:text-[56px]">{f(d.outstanding)}</div>
              <div className="mt-3 text-[15px] text-white/80">
                {d.debtors.length > 0 ? `${d.debtors.length} ${d.debtors.length === 1 ? "person has" : "people have"} dues pending` : "Everyone is settled — lovely."}
              </div>
              <div className="mt-6 flex flex-wrap gap-6 text-[14px]">
                <div>
                  <div className="text-white/70">Collected</div>
                  <div className="text-[20px] font-semibold">{f(d.paid)}</div>
                </div>
                <div>
                  <div className="text-white/70">Total billed</div>
                  <div className="text-[20px] font-semibold">{f(d.owed)}</div>
                </div>
                <div>
                  <div className="text-white/70">This month</div>
                  <div className="text-[20px] font-semibold">{f(d.thisMonth)}</div>
                </div>
              </div>
            </div>
            <ProgressRing value={pct} size={132} stroke={13} light>
              <div>
                <div className="text-[28px] font-bold leading-none">{Math.round(pct * 100)}%</div>
                <div className="mt-1 text-[11px] font-medium text-white/75">collected</div>
              </div>
            </ProgressRing>
          </div>
        </div>

        <div className="card flex flex-col justify-between p-6 lg:col-span-2">
          <div>
            <div className="eyebrow">Your balance</div>
            {d.myBalance > 0 ? (
              <>
                <div className="mt-2 text-[36px] font-bold leading-none tracking-tight text-bad">{f(d.myBalance)}</div>
                <p className="mt-1.5 text-[14px] text-sub">you still owe across {d.myLines.length} {d.myLines.length === 1 ? "event" : "events"}</p>
              </>
            ) : (
              <>
                <div className="mt-2 flex items-center gap-2 text-[26px] font-bold tracking-tight text-ok">
                  <CheckCircle2 className="h-8 w-8" /> All settled
                </div>
                <p className="mt-1.5 text-[14px] text-sub">You don&apos;t owe anything right now.</p>
              </>
            )}
          </div>
          {d.myLines.length > 0 && (
            <ul className="mt-4 space-y-1">
              {d.myLines.slice(0, 3).map((l) => (
                <li key={l.event_id}>
                  <Link href={`/events/${l.event_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-fill/10">
                    <CategoryTile category={l.category} size={34} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{l.title}</span>
                    <span className="text-[14px] font-semibold">{f(l.remaining)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href={`/members/${user.id}`} className="mt-4 inline-flex items-center gap-1 text-[14px] font-semibold text-accent">
            My statement <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Quick stats */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "Open events", value: d.openEvents, Icon: CalendarDays, tone: "text-accent bg-accent/12", href: "/events" },
          { label: "People with dues", value: d.debtors.length, Icon: Clock, tone: "text-warn bg-warn/15", href: "/dues" },
          { label: "Collected this month", value: f(d.thisMonth), Icon: TrendingUp, tone: "text-ok bg-ok/12", href: "/history" },
          { label: "People in the office", value: d.memberCount, Icon: Users, tone: "text-purple-500 bg-purple-500/12", href: "/members" },
        ].map((x, i) => (
          <Link key={i} href={x.href} className="card group p-4 transition hover:-translate-y-0.5 sm:p-5">
            <span className={`mb-3 grid h-9 w-9 place-items-center rounded-xl ${x.tone}`}>
              <x.Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="text-[22px] font-bold leading-tight tracking-tight">{x.value}</div>
            <div className="text-[13px] text-sub">{x.label}</div>
          </Link>
        ))}
      </section>

      {/* Who owes + categories */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="card p-5 sm:p-6 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="section-title">Who still owes</h2>
            <Link href="/dues" className="text-[14px] font-semibold text-accent">See all</Link>
          </div>
          {d.debtors.length === 0 ? (
            <Empty icon={<CheckCircle2 className="h-6 w-6" />} title="Nobody owes anything" body="Every share has been paid. Nice work." />
          ) : (
            <ul className="divide-list">
              {d.debtors.slice(0, 6).map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-3">
                  <Avatar name={m.name} color={m.color} size={40} />
                  <Link href={`/members/${m.id}`} className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{m.name}</div>
                    <ProgressBar value={m.owed ? m.paid / m.owed : 0} className="mt-1.5 !h-1.5" tone="warn" />
                  </Link>
                  <div className="text-right">
                    <div className="text-[15px] font-semibold text-bad">{f(m.balance)}</div>
                    <div className="text-[12px] text-sub">{m.open_events} open</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className="section-title mb-4">Where the money goes</h2>
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
            <Donut data={cats} centerValue={f(catTotal)} centerLabel="all time" />
            <ul className="w-full flex-1 space-y-2.5">
              {cats.map((c) => (
                <li key={c.label} className="flex items-center gap-2.5 text-[14px]">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                  <span className="flex-1 text-sub">{c.label}</span>
                  <span className="font-semibold">{f(c.value)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Monthly + recent events */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="card p-5 sm:p-6 lg:col-span-2">
          <h2 className="section-title">Collected by month</h2>
          <p className="mb-4 text-[13px] text-sub">Last 6 months</p>
          <Bars data={d.monthly} format={f} />
        </div>
        <div className="card p-5 sm:p-6 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Recent events</h2>
            <Link href="/events" className="text-[14px] font-semibold text-accent">All events</Link>
          </div>
          {d.recentEvents.length === 0 ? (
            <Empty
              icon={<CalendarDays className="h-6 w-6" />}
              title="No events yet"
              body="Create your first lunch order, sports kit or trip."
              action={<Link href="/events/new" className="btn btn-primary">Create event</Link>}
            />
          ) : (
            <ul className="divide-list">
              {d.recentEvents.map((e) => (
                <li key={e.id}>
                  <Link href={`/events/${e.id}`} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-fill/8">
                    <CategoryTile category={e.category} size={42} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-semibold">{e.title}</div>
                      <div className="text-[13px] text-sub">{fmtDate(e.event_date, { day: "numeric", month: "short" })} · {f(e.target)}</div>
                      <ProgressBar value={e.target ? e.collected / e.target : 0} className="mt-1.5 !h-1.5" />
                    </div>
                    <AvatarStack raw={e.avatars} total={e.pcount} size={26} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Activity */}
      <section className="card p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="section-title">Latest activity</h2>
          <Link href="/history?tab=activity" className="text-[14px] font-semibold text-accent">Full history</Link>
        </div>
        {d.activity.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-sub">Nothing yet — activity will show up here.</p>
        ) : (
          <ul className="divide-list">
            {d.activity.map((a) => (
              <li key={a.id} className="flex items-center gap-3 py-3">
                {a.actor_name ? <Avatar name={a.actor_name} color={a.actor_color ?? "blue"} size={32} /> : <span className="h-8 w-8 rounded-full bg-fill/15" />}
                <p className="min-w-0 flex-1 text-[14px] leading-snug">{a.message}</p>
                <span className="shrink-0 text-[12px] text-sub">{timeAgo(a.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
