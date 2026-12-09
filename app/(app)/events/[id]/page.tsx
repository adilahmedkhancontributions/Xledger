import { PayFromWallet } from "@/components/PayFromWallet";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, Bell, CalendarDays, Info, Lock, Receipt, Split, User, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getEvent, getEventGuestLink, getParticipants, getPayments, getSettings, getMemberChoices } from "@/lib/queries";
import { catOf, fmtDate, METHODS, moneyFmt, timeAgo } from "@/lib/meta";
import { StatusChip, Empty } from "@/components/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { ProgressBar } from "@/components/ui/Charts";
import { Sheet } from "@/components/ui/Sheet";
import { ReminderButton } from "@/components/ReminderButton";
import { ShareEvent } from "./ShareEvent";
import { EventToolbar, AddPeopleSheet, ParticipantControls, DeletePaymentButton } from "./controls";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = await getEvent(id);
  return { title: e?.title ?? "Event" };
}

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [ev, parts, payments, s, members, guestLink] = await Promise.all([getEvent(id), getParticipants(id), getPayments({ eventId: id }), getSettings(), getMemberChoices(), user.role === "admin" ? getEventGuestLink(id) : null]);
  if (!ev) notFound();
  const f = (n: number) => moneyFmt(n, s.currency);
  const manage = ev.created_by === user.id;
  const cat = catOf(ev.category);
  const pct = ev.target ? ev.collected / ev.target : 0;
  const remaining = Math.max(ev.target - ev.collected, 0);
  const me = parts.find((p) => p.user_id === user.id);
  const unpaid = parts.filter((p) => p.remaining > 0);
  const notIn = members.filter((m) => !parts.some((p) => p.user_id === m.id));

  return (
    <div className="stagger space-y-4">
      <Link href="/events" className="inline-flex items-center gap-1 text-sm font-medium text-accent"><ChevronLeft size={16} /> Events</Link>

      <section className="card overflow-hidden">
        <div className={`h-1.5 bg-gradient-to-r ${cat.gradient}`} />
        <div className="p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <CategoryTile category={ev.category} size={44} />
            <div className="min-w-0 flex-1">
              <h1 className="break-words text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{ev.title}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-sub">
                <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(ev.event_date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                <span className="inline-flex items-center gap-1"><User className="h-3.5 w-3.5 shrink-0" /><span className="break-all">{ev.creator_name}</span></span>
                <span className="inline-flex items-center gap-1"><Split className="h-3.5 w-3.5" />{ev.split_mode === "equal" ? "Equal split" : "Custom amounts"}</span>
                {ev.status === "closed" ? <span className="chip chip-gray"><Lock className="h-3 w-3" />Closed</span> : <span className="chip chip-blue">Open</span>}
              </div>
            </div>
          </div>

          {(ev.tax + ev.delivery + ev.extra > 0 || ev.recipients) && <div className="mt-4 text-sm">
            <p>Tax {f(ev.tax)} &middot; Delivery {f(ev.delivery)} &middot; Extra items {f(ev.extra)}</p>
            {ev.recipients && <p className="text-sub">Free food for {ev.recipients}</p>}
          </div>}
          {ev.description && <p className="mt-4 max-w-2xl break-words text-[15px] leading-relaxed text-sub">{ev.description}</p>}

          <div className="mt-5">
            <dl className="grid gap-1 rounded-2xl bg-fill/8 p-3 min-[480px]:grid-cols-3 min-[480px]:gap-3 sm:p-4">
              {[
                ["Total", f(ev.target), ""],
                ["Collected", f(ev.collected), "text-ok"],
                ["Remaining", f(remaining), remaining > 0 ? "text-bad" : "text-ok"],
              ].map(([l, v, c]) => (
                <div key={l} className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 py-0.5 min-[480px]:block">
                  <dt className="text-xs font-medium text-sub">{l}</dt>
                  <dd className={`break-all text-base font-semibold tracking-tight tabular-nums sm:text-xl ${c}`}>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mb-2 mt-4 flex flex-wrap justify-between gap-x-2 text-xs text-sub">
              <span>{ev.paid_count} of {ev.pcount} fully paid</span>
              <span>{Math.round(pct * 100)}% collected</span>
            </div>
            <ProgressBar value={pct} className="!h-1.5" />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/10 pt-3 empty:hidden">
            {user.role === "admin" && <ShareEvent eventId={id} title={ev.title} token={guestLink?.token ?? null} />}
            <EventToolbar
              ev={{ tax: ev.tax, delivery: ev.delivery, extra: ev.extra, recipients: ev.recipients, id: ev.id, title: ev.title, category: ev.category, event_date: ev.event_date, description: ev.description ?? "", payment_note: ev.payment_note ?? "", total_amount: ev.total_amount, split_mode: ev.split_mode, status: ev.status }}
              manage={manage}
              inEvent={!!me}
              canJoin={ev.status === "open" && ev.split_mode === "equal" && !me}
              canLeave={ev.status === "open" && !!me && me.paid === 0}
            />
            {unpaid.length > 0 && (
              <Sheet trigger={<><Bell className="h-4 w-4" /> Remind unpaid</>} triggerClass="btn btn-gray btn-sm" title="Send reminders" subtitle="Opens WhatsApp with a ready-made message.">
                <ul className="divide-list -mx-1">
                  {unpaid.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-1 py-3">
                      <Avatar name={p.name} color={p.color} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-medium">{p.name}</div>
                        <div className="text-[13px] text-bad">{f(p.remaining)} due</div>
                      </div>
                      <ReminderButton name={p.name} phone={p.phone} lines={[{ title: ev.title, remaining: p.remaining }]} />
                    </li>
                  ))}
                </ul>
              </Sheet>
            )}
          </div>
        </div>
      </section>

      {ev.payment_note && (
        <section className="flex gap-3.5 rounded-[22px] bg-accent/8 p-5 ring-1 ring-accent/15">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0 break-words">
            <div className="text-[13px] font-semibold uppercase tracking-wider text-accent">How to pay</div>
            <p className="mt-0.5 text-[15px]">{ev.payment_note}</p>
          </div>
        </section>
      )}

      {/* Participants */}
      <section className="card p-4 sm:p-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="section-title flex items-center gap-2">
            <Users className="h-5 w-5 text-sub" /> People <span className="text-sub">· {parts.length}</span>
          </h2>
          {manage && <AddPeopleSheet eventId={ev.id} mode={ev.split_mode} people={notIn.map((m) => ({ id: m.id, name: m.name, color: m.color }))} />}
        </div>
        {parts.length === 0 ? (
          <Empty icon={<Users className="h-6 w-6" />} title="Nobody added yet" body="Add the people who are part of this event." />
        ) : (
          <ul className="divide-list">
            {parts.map(({ wallet_balance, ...p }) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={p.name} color={p.color} size={36} />
                  <div className="min-w-0">
                    <p className="break-words text-[15px] font-semibold">{p.name}{p.user_id === user.id ? " (you)" : ""}</p>
                    {(p.note || p.role === "staff") && <p className="break-words text-xs text-sub">{p.note || "Office boy"}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold tabular-nums">{f(p.share)}</div>
                  <div className="text-xs text-sub">{f(p.paid)} paid</div>
                  <StatusChip status={p.status} />
                </div>
                <div className="col-span-2 flex flex-wrap items-center justify-end gap-1.5 empty:hidden">
                  {manage && user.role === "admin" && p.remaining > 0 && <PayFromWallet userId={p.user_id} eventId={id} title={p.name + " \u00b7 " + ev.title} due={p.remaining} balance={wallet_balance} />}
                  {manage && <ParticipantControls eventId={ev.id} eventTitle={ev.title} p={p} mode={ev.split_mode} />}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Payments */}
      <section className="card p-4 sm:p-6">
        <h2 className="section-title mb-2 flex items-center gap-2">
          <Receipt className="h-5 w-5 text-sub" /> Payments <span className="text-sub">· {payments.length}</span>
        </h2>
        {payments.length === 0 ? (
          <Empty icon={<Receipt className="h-6 w-6" />} title="No payments yet" body="Payments you record will show up here with a full audit trail." />
        ) : (
          <ul className="divide-list">
            {payments.map((y) => (
              <li key={y.id} className="flex items-center gap-3 py-3">
                <Avatar name={y.user_name} color={y.user_color} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-medium">{y.user_name}</div>
                  <div className="truncate text-[12.5px] text-sub">
                    {METHODS[y.method] ?? y.method} · {timeAgo(y.created_at)}
                    {y.received_by_name ? ` · received by ${y.received_by_name}` : ""}
                    {y.note ? ` · ${y.note}` : ""}
                  </div>
                </div>
                <div className={`text-[15px] font-semibold ${y.amount < 0 ? "text-bad" : "text-ok"}`}>{y.amount < 0 ? "−" : "+"}{f(Math.abs(y.amount))}</div>
                {manage && y.method !== "wallet" && <DeletePaymentButton id={y.id} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
