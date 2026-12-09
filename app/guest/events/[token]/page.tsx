import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { getGuestEvent } from "@/lib/queries";
import { catOf, fmtDate, moneyFmt } from "@/lib/meta";
import { CategoryTile } from "@/components/ui/CategoryTile";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Shared event",
  description: "View the shared event and its current payment summary.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function GuestEventPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const event = await getGuestEvent(token);
  if (!event) notFound();
  const total = event.participants.reduce((sum, p) => sum + p.share, 0);
  const format = (n: number) => moneyFmt(n, event.currency);
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-12">
    <header className="card overflow-hidden">
      <div className={`h-2 bg-gradient-to-r ${catOf(event.category).gradient}`} />
      <div className="p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <CategoryTile category={event.category} size={48} />
          <span className="chip chip-gray">{event.status === "closed" ? "Closed event" : "Open event"}</span>
        </div>
        <h1 className="large-title mt-5 break-words">{event.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-sub">
          <CalendarDays size={16} /> {fmtDate(event.event_date)} · {event.split_mode === "equal" ? "Equal split" : "Custom split"}
        </p>
        {event.description && <p className="mt-4 whitespace-pre-wrap break-words">{event.description}</p>}
        <dl className="mt-6 grid gap-2 min-[460px]:grid-cols-3">
          {[["Total billed", total], ["Collected", event.collected], ["Outstanding", Math.max(0, total - event.collected)]].map(([label, amount]) =>
            <div key={label} className="rounded-xl bg-fill/10 p-3">
              <dt className="text-sm text-sub">{label}</dt><dd className="break-words text-xl font-bold">{format(Number(amount))}</dd>
            </div>)}
        </dl>
      </div>
    </header>
    <section className="card p-5 sm:p-8">
      <h2 className="section-title">Participants ({event.participants.length})</h2>
      <ul className="divide-list mt-3">
        {event.participants.map((p, index) => <li className="py-3" key={index}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="min-w-0 break-words font-semibold">{p.name}</h3>
            <span className={`chip ${p.share <= p.paid ? "chip-ok" : "chip-warn"}`}>{p.share <= p.paid ? "Settled" : format(p.share - p.paid) + " due"}</span>
          </div>
          <p className="mt-1 text-sm text-sub">Share {format(p.share)} · Paid {format(p.paid)}</p>
        </li>)}
      </ul>
      {!event.participants.length && <p className="text-sm text-sub">No participants yet.</p>}
    </section>
  </main>;
}
