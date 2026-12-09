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
  const [m, lines, payments, s, entries] = await Promise.all([getMember(id), getMemberLines(id), getPayments({ userId: id, limit: 100 }), getSettings(), canViewWallet ? getWalletEntries(id) : []]);
  if (!m) notFound();
  const f = (n: number) => moneyFmt(n, s.currency);
  const isAdmin = me.role === "admin";
  const pct = m.owed ? Math.min(m.paid / m.owed, 1) : 1;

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
          {isAdmin && m.balance > 0 && <PayFromWallet userId={id} title={m.name} due={m.balance} balance={m.wallet_balance} />}
          {m.balance > 0 && <CollectPayment userId={m.id} due={m.balance} />}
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
