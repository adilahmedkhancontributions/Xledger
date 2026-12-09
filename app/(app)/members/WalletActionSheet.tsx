"use client";

import { useState } from "react";
import { Banknote, Minus, Plus, RotateCcw } from "lucide-react";
import { createWalletRequestId } from "@/lib/wallet-request";
import { recordWalletAction } from "@/lib/actions";
import { moneyFmt, fmtDate, type WalletKind } from "@/lib/meta";
import type { WalletEntry } from "@/lib/queries";
import { Sheet } from "@/components/ui/Sheet";
import { ActionForm, Submit } from "@/components/ui/ActionForm";

const operations = {
  deposit: { label: "Add money", Icon: Plus },
  deduction: { label: "Deduct", Icon: Minus },
  refund: { label: "Refund", Icon: RotateCcw },
  withdrawal: { label: "Withdraw", Icon: Banknote },
};

type FormProps = { userId: string; balance: number; currency: string; entries?: WalletEntry[]; kind: WalletKind };

function WalletForm({ userId, balance, currency, entries = [], kind }: FormProps) {
  const [requestId] = useState(createWalletRequestId);
  const [raw, setRaw] = useState("");
  const refundable = entries.filter(e => e.refundable > 0);
  const [source, setSource] = useState(refundable[0]?.id ?? "");
  const debit = kind === "deduction" || kind === "withdrawal";
  const limit = debit ? balance : kind === "refund" ? refundable.find(e => e.id === source)?.refundable ?? 0 : Number.MAX_SAFE_INTEGER - balance;
  const amount = Number(raw);
  const valid = Number.isSafeInteger(amount) && amount > 0 && amount <= limit;
  const fmt = (value: number) => moneyFmt(value, currency);
  if (!limit) return <p className="py-3 text-sub">{kind === "refund" ? "There are no deductions available to refund." : debit ? "Add money before recording a debit." : "This wallet has reached its balance limit."}</p>;

  return (
    <ActionForm action={fd => recordWalletAction(userId, requestId, fd)}>
      <input type="hidden" name="kind" value={kind} />
      {kind === "refund" && <label className="block"><span className="label">Original deduction</span>
        <select className="input" name="refundOf" value={source} onChange={e => setSource(e.target.value)}>
          {refundable.map(e => <option key={e.id} value={e.id}>{fmtDate(e.created_at)} · {e.note || fmt(-e.amount)} · {fmt(e.refundable)} refundable</option>)}
        </select>
      </label>}
      <label className="block"><span className="label">Amount ({currency})</span>
        <input autoFocus className="input" name="amount" type="number" inputMode="numeric" required min="1" max={limit} step="1" value={raw} onChange={e => setRaw(e.target.value)} placeholder="0" />
      </label>
      <label className="block"><span className="label">Note (optional)</span>
        <input className="input" name="note" maxLength={200} placeholder="What was this for?" />
      </label>
      <div className="rounded-xl bg-fill/10 p-3 text-sm" aria-live="polite">
        {valid ? <>Balance after transaction <strong>{fmt(balance + (debit ? -amount : amount))}</strong></> : <>Available balance <strong>{fmt(balance)}</strong></>}
      </div>
      <Submit>{operations[kind].label}</Submit>
    </ActionForm>
  );
}

export function WalletActionSheet({ subtitle, triggerClass, ...props }: FormProps & { subtitle?: string; triggerClass: string }) {
  const { label, Icon } = operations[props.kind];
  return <Sheet title={label} subtitle={subtitle} trigger={<><Icon size={16} />{label}</>} triggerClass={triggerClass}>
    <WalletForm {...props} />
  </Sheet>;
}
