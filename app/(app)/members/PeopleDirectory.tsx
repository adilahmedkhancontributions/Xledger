"use client";

import { WalletActionSheet } from "./WalletActionSheet";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Search, Wallet } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { moneyFmt, ROLE_LABEL } from "@/lib/meta";

type Person = { id: string; name: string; color: string; role: string; active: boolean; phone: string | null; due: number; wallet: number | null };

export function PeopleDirectory({ people, currency, canManageWallets }: { people: Person[]; currency: string; canManageWallets: boolean }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("active");
  const q = search.trim().toLowerCase();
  const shown = people.filter(p => (p.name.toLowerCase().includes(q) || p.phone?.includes(q)) &&
    (filter === "inactive" ? !p.active : p.active && (filter !== "due" || p.due > 0)));
  return <>
    <div className="mb-5 flex flex-col gap-2 sm:flex-row">
      <label className="relative flex-1"><Search size={17} className="pointer-events-none absolute left-4 top-3.5 text-sub" />
        <input aria-label="Search people" type="search" className="input bg-card pl-11" placeholder="Search by name or phone" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <select className="input bg-card sm:w-48" aria-label="Filter people" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="active">Active people</option><option value="due">With outstanding dues</option>
        {people.some(p => !p.active) && <option value="inactive">Deactivated people</option>}
      </select>
    </div>
    <p className="eyebrow mb-3" aria-live="polite">{shown.length} {shown.length === 1 ? "person" : "people"}</p>
    {!shown.length && <div className="card p-6"><p>No matching people.</p><button className="btn btn-soft mt-3" onClick={() => {setFilter("active"); setSearch("");}}>Clear filters</button></div>}
    <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
      {shown.map(p => <article key={p.id} className="card min-w-0 overflow-hidden">
        <Link href={`/members/${p.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-fill/8">
          <Avatar name={p.name} color={p.color} size={46} />
          <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-semibold">{p.name}</h2><p className="truncate text-sm text-sub">{ROLE_LABEL[p.role]}{p.phone && ` · ${p.phone}`}</p></div>
          <ArrowUpRight size={17} className="text-sub" />
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/10 px-4 pt-2 pb-2">
          {p.wallet !== null && <Link href={`/members/${p.id}#wallet`} aria-label={`Open wallet for ${p.name}`} className="inline-flex min-h-8 items-center gap-2 text-sm font-semibold text-accent hover:underline"><Wallet size={16} />{moneyFmt(p.wallet,currency)}</Link>}
          <span className={`chip ${p.due > 0 ? "chip-warn" : "chip-ok"}`}>{p.due > 0 ? `${moneyFmt(p.due,currency)} due` : p.due < 0 ? `${moneyFmt(-p.due,currency)} credit` : "No dues"}</span>
        </div>
        {canManageWallets && p.wallet !== null && <div className="flex flex-wrap gap-2 px-4 pb-3.5">
          <WalletActionSheet kind="deposit" userId={p.id} balance={p.wallet} currency={currency} subtitle={p.name} triggerClass="btn btn-soft btn-sm" />
          <WalletActionSheet kind="withdrawal" userId={p.id} balance={p.wallet} currency={currency} subtitle={p.name} triggerClass="btn btn-gray btn-sm" />
        </div>}
      </article>)}
    </div>
  </>;
}
