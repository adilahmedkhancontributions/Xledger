"use client";

import { WalletActionSheet } from "./WalletActionSheet";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { moneyFmt, fmtDate, walletLabels } from "@/lib/meta";
import type { WalletEntry } from "@/lib/queries";

type Props = { userId: string; balance: number; currency: string; entries: WalletEntry[]; canManage: boolean };

export function MemberWallet(props: Props) {
  const { entries, balance, currency, canManage } = props;
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(8);
  const shown = entries.filter(e => filter === "all" || e.kind === filter);
  return <section id="wallet" className="card scroll-mt-4 overflow-hidden">
    <header className="wallet-header p-5 text-white sm:p-7">
      <div className="flex items-center gap-2 text-sm font-semibold"><Wallet size={19} /> Personal wallet</div>
      <h2 className="mt-5 text-sm text-white/80">Available balance</h2>
      <p className="break-words text-3xl font-bold tracking-tight sm:text-4xl">{moneyFmt(balance, currency)}</p>
      {canManage && <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {(["deposit", "deduction", "refund", "withdrawal"] as const).map(kind => (
          <WalletActionSheet key={kind} userId={props.userId} balance={balance} currency={currency} entries={entries} kind={kind}
            triggerClass={`btn h-11 ${kind === "deposit" ? "bg-white text-slate-900" : "bg-white/15 text-white hover:bg-white/25"}`} />
        ))}
      </div>}
    </header>
    <div className="p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="section-title">Wallet activity</h3>
        {entries.length > 0 && <select aria-label="Filter wallet activity" className="input w-auto text-sm" value={filter} onChange={e => { setFilter(e.target.value); setLimit(8); }}>
          <option value="all">All transactions</option>
          {Object.entries(walletLabels).map(([k,v]) => <option key={k} value={k}>{v}</option>)}
        </select>}
      </div>
      {shown.length === 0 && <p className="mt-4 text-sm text-sub">{entries.length ? "No matching transactions." : "Wallet transactions will appear here."}</p>}
      <ul className="divide-list mt-2">
        {shown.slice(0,limit).map(e => {
          const Icon = e.amount > 0 ? ArrowDownLeft : ArrowUpRight;
          return <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${e.amount > 0 ? "bg-ok/12 text-ok" : "bg-fill/10 text-sub"}`}><Icon size={18} /></span>
            <div className="min-w-0 flex-1"><p className="font-semibold">{e.event_id ? (e.kind === "refund" ? "Bill refund" : "Bill payment") : walletLabels[e.kind]}</p>
              <p className="break-words text-xs text-sub">{fmtDate(e.created_at)} · {e.actor}</p>
              {e.event_id && <Link className="text-sm text-accent hover:underline" href={`/events/${e.event_id}`}>{e.event_title}</Link>}
              {e.note && (!e.event_id || e.kind === "refund") && <p className="mt-1 break-words text-sm">{e.note}</p>}
            </div>
            <strong className={`break-all text-sm tabular-nums ${e.amount > 0 ? "text-ok" : ""}`}>{e.amount > 0 ? "+" : "−"}{moneyFmt(Math.abs(e.amount), currency)}</strong>
          </li>;
        })}
      </ul>
      {shown.length > limit && <button className="btn btn-gray mt-2 w-full" onClick={() => setLimit(limit + 8)}>Show more transactions</button>}
    </div>
  </section>;
}
