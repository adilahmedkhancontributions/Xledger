"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { payBillsFromWalletAction } from "@/lib/actions";
import { createWalletRequestId } from "@/lib/wallet-request";
import { ActionForm, Submit } from "./ui/ActionForm";
import { useMoney } from "./ui/Money";
import { Sheet } from "./ui/Sheet";

type Props = { userId: string; eventId?: string; title: string; due: number; balance: number };

function WalletPaymentForm({ userId, eventId, due, balance }: Props) {
  const format = useMoney();
  const max = Math.min(due, balance);
  const [amount, setAmount] = useState(String(max));
  const [requestId] = useState(createWalletRequestId);
  const valid = Number.isSafeInteger(Number(amount)) && Number(amount) > 0 && Number(amount) <= max;
  return <ActionForm action={fd => payBillsFromWalletAction(userId, eventId ?? null, requestId, fd)}>
    <dl className="space-y-2 rounded-xl bg-fill/10 p-4 text-sm">
      <div className="flex justify-between gap-2"><dt>Outstanding</dt><dd>{format(due)}</dd></div>
      <div className="flex justify-between gap-2"><dt>Available in wallet</dt><dd>{format(balance)}</dd></div>
    </dl>
    {max > 0 ? <>
      <label className="block"><span className="label">Payment amount</span>
        <input name="amount" className="input" type="number" inputMode="numeric" min="1" max={max} step="1" required value={amount} onChange={e => setAmount(e.target.value)} />
      </label>
      {valid && <p className="text-sm text-sub" aria-live="polite">Wallet after payment · {format(balance - Number(amount))}</p>}
      <Submit>Confirm wallet payment</Submit>
    </> : <p className="text-sm text-sub">Add money to this wallet to pay the bill.</p>}
  </ActionForm>;
}

export function PayFromWallet(props: Props) {
  return <Sheet title="Pay from wallet" subtitle={props.eventId ? props.title : props.title + " · Oldest unpaid bills first"} trigger={<><Wallet size={16} /> Pay from wallet</>} triggerClass={props.eventId ? "btn btn-soft btn-sm" : "btn btn-soft"}>
    <WalletPaymentForm {...props} />
  </Sheet>;
}
