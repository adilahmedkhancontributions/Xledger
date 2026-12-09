import { PayFromWallet } from "@/components/PayFromWallet";
import { notFound } from "next/navigation";
import { Mail, Phone, Receipt } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMember, getWalletEntries, getMemberLines, getPayments, getSettings } from "@/lib/queries";
import { METHODS, ROLE_LABEL, fmtDate, moneyFmt, timeAgo } from "@/lib/meta";
import { PageHeader, StatusChip, Empty } from "@/components/PageHeader";
import { Avatar } from "@/components/ui/Avatar";
import { ProgressRing } from "@/components/ui/Charts";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { ReminderButton } from "@/components/ReminderButton";
import { CollectPayment, EditMember } from "../forms";
import { MemberWallet } from "../MemberWallet";
import Link from "next/link";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMember(id);
  return { title: m?.name ?? "Person" };
}

export default async function MemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();

  const canViewWallet = me.role === "admin" || me.id === id;
  const [m, lines, payments, s, entries] = await Promise.all([getMember(id), getMemberLines(id), getPayments({ userId: id, limit: 100 }), getSettings(), canViewWallet ? getWalletEntries(id, me.id) : []]);
  if (!m) notFound();
  const f = (n: number) => moneyFmt(n, s.currency);
  const isAdmin = me.role === "admin";
  const collectible = lines.filter(l => l.created_by === me.id).reduce((sum,l) => sum + l.remaining,0);
  const months = new Map<string, {tax:number; delivery:number; extra:number; billed:number; paid:number}>();
  for (const l of lines) {
    const month = l.event_date.slice(0,7);
    const row = months.get(month) ?? {tax:0, delivery:0, extra:0, billed:0, paid:0};
    row.tax += l.tax; row.delivery += l.delivery; row.extra += l.extra;
    row.billed += l.share; row.paid += l.paid;
    months.set(month,row);
  }
  const pct = m.owed ? Math.min(m.paid / m.owed, 1) : 1;
  const monthRows = Array.from(months, ([month, row]) => ({ month, ...row }));
  const totals = monthRows.reduce(
    (a, r) => ({ tax: a.tax + r.tax, delivery: a.delivery + r.delivery, extra: a.extra + r.extra, billed: a.billed + r.billed, paid: a.paid + r.paid }),
    { tax: 0, delivery: 0, extra: 0, billed: 0, paid: 0 }
  );

  return (
    <div className="stagger space-y-6">
      <PageHeader back={{ href: "/members", label: "People" }} title={<span />} />

      <section className="card p-5 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex min-w-0 items-center gap-5">
            <Avatar name={m.name} color={m.color} size={84} />
            <div className="min-w-0">
              <h1 className="truncate text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">{m.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-sub">
                <span className={`chip ${m.role === "admin" ? "chip-blue" : m.role === "staff" ? "chip-warn" : "chip-gray"}`}>{ROLE_LABEL[m.role]}</span>
                {!m.active && <span className="chip chip-bad">Deactivated</span>}
                {m.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{m.phone}</span>}
                {m.email && <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{m.email}</span>}
              </div>
              <div className="mt-1 text-[13px] text-sub">Member since {fmtDate(m.created_at, { month: "long", year: "numeric" })}</div>
            </div>
          </div>
          <ProgressRing value={pct} size={110} stroke={11}>
            <div>
              <div className="text-[22px] font-bold leading-none">{Math.round(pct * 100)}%</div>
              <div className="mt-1 text-[11px] text-sub">paid</div>
            </div>
          </ProgressRing>
        </div>

        <div className="mt-7 grid gap-2 min-[480px]:grid-cols-3 sm:gap-3">
          {[
            ["Total billed", f(m.owed), ""],
            ["Paid", f(m.paid), "text-ok"],
            [m.balance < 0 ? "Credit" : "Outstanding", f(Math.abs(m.balance)), m.balance > 0 ? "text-bad" : "text-ok"],
          ].map(([l, v, c]) => (
            <div key={l} className="rounded-2xl bg-fill/8 p-3.5 sm:p-4">
              <div className="text-[12px] font-medium text-sub">{l}</div>
              <div className={`mt-1 break-words text-[17px] font-bold tracking-tight sm:text-[24px] ${c}`}>{v}</div>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          {isAdmin && collectible > 0 && <PayFromWallet userId={id} title={m.name} due={collectible} balance={m.wallet_balance} />}
          {collectible > 0 && <CollectPayment userId={m.id} due={collectible} />}
          {m.balance > 0 && (
            <ReminderButton
              name={m.name}
              phone={m.phone}
              lines={lines.map((l) => ({ title: l.title, remaining: l.remaining }))}
              className="btn btn-soft"
              label="Send reminder"
            />
          )}
          {isAdmin && <EditMember m={m} isSelf={m.id === me.id} />}
        </div>
      </section>

      {monthRows.length > 0 && <section className="card p-5 sm:p-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="section-title">Monthly event charges</h2>
            <p className="mt-1 text-[13px] text-sub">Your share of tax, delivery, and extra items for each event month.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line/15 text-[12px] uppercase tracking-[0.08em] text-sub">
                {["Month","Tax","Delivery","Extra items","Without extras","Total billed","Paid to date","Left"].map((h, i) => <th key={h} className={`px-3 py-2.5 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/10">
              {monthRows.map((row) => {
                const left = Math.max(row.billed - row.paid, 0);
                const noExtra = row.billed - row.extra;
                return (
                  <tr key={row.month} className="align-middle">
                    <th className="px-3 py-3 text-left font-semibold text-ink">{fmtDate(`${row.month}-01`, { month: "long", year: "numeric" })}</th>
                    <td className="px-3 py-3 text-right tabular-nums">{f(row.tax)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{f(row.delivery)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{f(row.extra)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{f(noExtra)}</td>
                    <td className="px-3 py-3 text-right font-medium tabular-nums">{f(row.billed)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-ok">{f(row.paid)}</td>
                    <td className={`px-3 py-3 text-right font-medium tabular-nums ${left ? "text-bad" : "text-sub"}`}>{f(left)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-line/15 bg-fill/6 font-semibold">
                <th className="px-3 py-3 text-left">Total</th>
                <td className="px-3 py-3 text-right tabular-nums">{f(totals.tax)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{f(totals.delivery)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{f(totals.extra)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{f(totals.billed - totals.extra)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{f(totals.billed)}</td>
                <td className="px-3 py-3 text-right tabular-nums text-ok">{f(totals.paid)}</td>
                <td className={`px-3 py-3 text-right tabular-nums ${Math.max(totals.billed - totals.paid, 0) ? "text-bad" : "text-sub"}`}>{f(Math.max(totals.billed - totals.paid, 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>}
      {canViewWallet && <MemberWallet userId={id} balance={m.wallet_balance} currency={s.currency} entries={entries} canManage={isAdmin} />}

      <section className="card p-5 sm:p-6">
        <h2 className="section-title mb-2">Events <span className="text-sub">· {lines.length}</span></h2>
        {lines.length === 0 ? (
          <Empty icon={<Receipt className="h-6 w-6" />} title="Not part of any event yet" />
        ) : (
          <ul className="divide-list">
            {lines.map((l) => (
              <li key={l.event_id}>
                <Link href={`/events/${l.event_id}`} className="-mx-2 flex items-center gap-3 rounded-2xl px-2 py-3 transition hover:bg-fill/8">
                  <CategoryTile category={l.category} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{l.title}</div>
                    {(l.tax+l.delivery+l.extra)>0 && <div className="text-xs text-sub">Base {f(l.base)} &middot; Tax {f(l.tax)} &middot; Delivery {f(l.delivery)} &middot; Extras {f(l.extra)}</div>}
                    <div className="truncate text-[13px] text-sub">{fmtDate(l.event_date)}{l.note ? ` · ${l.note}` : ""}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[15px] font-semibold">{f(l.share)}</div>
                    <div className="text-[12px] text-sub">{l.remaining > 0 ? `${f(l.remaining)} left` : "settled"}</div>
                  </div>
                  <StatusChip status={l.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="section-title mb-2">Payment history</h2>
        {payments.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-sub">No payments recorded yet.</p>
        ) : (
          <ul className="divide-list">
            {payments.map((y) => (
              <li key={y.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/events/${y.event_id}`} className="block truncate text-[15px] font-medium hover:underline">{y.event_title}</Link>
                  <div className="truncate text-[12.5px] text-sub">{METHODS[y.method] ?? y.method} · {timeAgo(y.created_at)}{y.received_by_name ? ` · received by ${y.received_by_name}` : ""}</div>
                </div>
                <div className={`text-[15px] font-semibold ${y.amount < 0 ? "text-bad" : "text-ok"}`}>{y.amount < 0 ? "−" : "+"}{f(Math.abs(y.amount))}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
