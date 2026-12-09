"use client";

import { useState } from "react";
import { Check, Lock, LogIn, LogOut, MoreHorizontal, Pencil, Plus, Trash2, Unlock, X } from "lucide-react";
import {
  addParticipantsAction,
  deleteEventAction,
  deletePaymentAction,
  joinEventAction,
  leaveEventAction,
  markPaidAction,
  recordPaymentAction,
  removeParticipantAction,
  setEventStatusAction,
  updateEventAction,
  updateParticipantAction,
} from "@/lib/actions";
import { CATEGORIES } from "@/lib/meta";
import type { Participant } from "@/lib/queries";
import { ActionButton, ActionForm, ConfirmButton, Submit } from "@/components/ui/ActionForm";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar } from "@/components/ui/Avatar";
import { useMoney } from "@/components/ui/Money";
import { ReminderButton } from "@/components/ReminderButton";

type Ev = {
  tax: number; delivery: number; extra: number; recipients: string;
  id: string; title: string; category: string; event_date: string; description: string;
  payment_note: string; total_amount: number; split_mode: "equal" | "custom"; status: "open" | "closed";
};

export function EventToolbar({ ev, manage, canJoin, canLeave }: { ev: Ev; manage: boolean; inEvent: boolean; canJoin: boolean; canLeave: boolean }) {
  return (
    <>
      {canJoin && (
        <ActionButton action={() => joinEventAction(ev.id)} className="btn btn-primary btn-sm">
          <LogIn className="h-4 w-4" /> I&apos;m in
        </ActionButton>
      )}
      {canLeave && (
        <ConfirmButton
          action={() => leaveEventAction(ev.id)}
          className="btn btn-gray btn-sm"
          title="Leave this event?"
          message="Your share will be removed and the others' shares will be recalculated."
          confirmLabel="Leave"
        >
          <LogOut className="h-4 w-4" /> Leave
        </ConfirmButton>
      )}
      {manage && (
        <>
          <Sheet trigger={<><Pencil className="h-4 w-4" /> Edit</>} triggerClass="btn btn-gray btn-sm" title="Edit event">
            <ActionForm action={(fd) => updateEventAction(ev.id, fd)}>
              <div>
                <label className="label">Title</label>
                <input name="title" required defaultValue={ev.title} className="input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Category</label>
                  <select name="category" defaultValue={ev.category} className="input">
                    {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Date</label>
                  <input type="date" name="event_date" defaultValue={ev.event_date} className="input" />
                </div>
              </div>
              {ev.split_mode === "equal" && (
                <div>
                  <label className="label">Base bill before shared charges</label>
                  <input name="total_amount" inputMode="numeric" defaultValue={ev.total_amount - ev.tax - ev.delivery - ev.extra} className="input" />
                  <p className="mt-1.5 ml-1 text-[12px] text-sub">Changing this re-splits everyone&apos;s share equally.</p>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-3">
                {(["tax","delivery","extra"] as const).map(key => <label key={key} className="label">
                  {{tax:"Tax",delivery:"Delivery",extra:"Extra items"}[key]}
                  <input type="number" name={key} min="0" step="1" defaultValue={ev[key]} className="input" />
                </label>)}
              </div>
              <label className="label">Free food for office boys
                <input name="recipients" defaultValue={ev.recipients} className="input" placeholder="Names and food items" />
              </label>
              <div>
                <label className="label">Description</label>
                <textarea name="description" rows={2} defaultValue={ev.description} className="input" />
              </div>
              <div>
                <label className="label">How to pay</label>
                <input name="payment_note" defaultValue={ev.payment_note} className="input" />
              </div>
              <Submit>Save changes</Submit>
            </ActionForm>
          </Sheet>

          {ev.status === "open" ? (
            <ConfirmButton
              action={() => setEventStatusAction(ev.id, "closed")}
              className="btn btn-gray btn-sm"
              title="Close this event?"
              message="Closed events stop accepting new joiners. You can still record late payments, and reopen it anytime."
              confirmLabel="Close event"
              destructive={false}
            >
              <Lock className="h-4 w-4" /> Close
            </ConfirmButton>
          ) : (
            <ActionButton action={() => setEventStatusAction(ev.id, "open")} className="btn btn-gray btn-sm">
              <Unlock className="h-4 w-4" /> Reopen
            </ActionButton>
          )}

          <ConfirmButton
            action={() => deleteEventAction(ev.id)}
            className="btn btn-danger btn-sm"
            title="Delete this event?"
            message="This permanently removes the event, its participants and every payment recorded against it."
            confirmLabel="Delete"
          >
            <Trash2 className="h-4 w-4" /> Delete
          </ConfirmButton>
        </>
      )}
    </>
  );
}

export function AddPeopleSheet({
  eventId,
  mode,
  people,
}: {
  eventId: string;
  mode: "equal" | "custom";
  people: { id: string; name: string; color: string }[];
}) {
  return (
    <Sheet trigger={<><Plus className="h-4 w-4" /> Add</>} triggerClass="btn btn-soft btn-sm" title="Add people" subtitle={mode === "equal" ? "Everyone's share is recalculated automatically." : "Set the amount they owe."}>
      {people.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-sub">Everyone is already in this event.</p>
      ) : (
        <ActionForm action={(fd) => addParticipantsAction(eventId, fd)}>
          <ul className="-mx-1 max-h-[44dvh] overflow-y-auto">
            {people.map((m) => (
              <li key={m.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-fill/8">
                  <input type="checkbox" name="user_id" value={m.id} className="h-5 w-5 accent-[rgb(var(--accent))]" />
                  <Avatar name={m.name} color={m.color} size={34} />
                  <span className="text-[15px] font-medium">{m.name}</span>
                </label>
              </li>
            ))}
          </ul>
          {mode === "custom" && (
            <div>
              <label className="label">Amount each</label>
              <input name="share" inputMode="numeric" className="input" placeholder="0" />
            </div>
          )}
          <Submit>Add to event</Submit>
        </ActionForm>
      )}
    </Sheet>
  );
}

export function ParticipantControls({
  eventId,
  eventTitle,
  p,
  mode,
}: {
  eventId: string;
  eventTitle: string;
  p: Omit<Participant, "wallet_balance">;
  mode: "equal" | "custom";
}) {
  const f = useMoney();
  const [refund, setRefund] = useState(false);
  return (
    <div className="contents">
      {p.remaining > 0 && (
        <ActionButton action={() => markPaidAction(eventId, p.user_id)} className="btn btn-ok btn-sm" title="Mark the full remaining amount as paid in cash">
          <Check className="h-3.5 w-3.5" /> Mark paid
        </ActionButton>
      )}
      <Sheet trigger={<><MoreHorizontal className="h-4 w-4" /><span className="sr-only">Manage {p.name}</span></>} triggerClass="btn btn-gray btn-sm !px-2.5" title={p.name} subtitle={`${eventTitle}`}>
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[["Share", f(p.share), ""], ["Paid", f(p.paid), "text-ok"], ["Left", f(p.remaining), p.remaining ? "text-bad" : "text-ok"]].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl bg-fill/8 p-3">
                <div className="text-[12px] text-sub">{l}</div>
                <div className={`text-[17px] font-bold ${c}`}>{v}</div>
              </div>
            ))}
          </div>

          <ActionForm
            action={(fd) => {
              if (refund) fd.set("amount", String(-Math.abs(Number(String(fd.get("amount")).replace(/,/g, "")) || 0)));
              return recordPaymentAction(eventId, p.user_id, fd);
            }}
            className="space-y-3"
          >
            <h3 className="text-[15px] font-semibold">{refund ? "Record a refund" : "Record a payment"}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Amount</label>
                <input name="amount" inputMode="numeric" required defaultValue={refund ? "" : p.remaining || ""} key={String(refund)} className="input" />
              </div>
              <div>
                <label className="label">Method</label>
                <select name="method" className="input" defaultValue="cash">
                  <option value="cash">Cash</option>
                  <option value="bank">Bank transfer</option>
                  <option value="mobile">Mobile wallet</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <input name="note" className="input" placeholder="Note (optional)" />
            <label className="flex cursor-pointer items-center gap-2 text-[14px] text-sub">
              <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--accent))]" />
              This is a refund
            </label>
            <Submit>{refund ? "Record refund" : "Record payment"}</Submit>
          </ActionForm>

          <ActionForm action={(fd) => updateParticipantAction(p.id, fd)} className="space-y-3 border-t border-line/10 pt-5">
            <h3 className="text-[15px] font-semibold">Details</h3>
            <div className={mode === "custom" ? "grid grid-cols-2 gap-3" : ""}>
              {mode === "custom" && (
                <div>
                  <label className="label">Amount owed</label>
                  <input name="share" inputMode="numeric" defaultValue={p.base} className="input" />
                </div>
              )}
              <div>
                <label className="label">What they ordered / note</label>
                <input name="note" defaultValue={p.note ?? ""} className="input" placeholder="e.g. Zinger burger" />
              </div>
            </div>
            <Submit className="btn btn-gray w-full">Save details</Submit>
          </ActionForm>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/10 pt-5">
            <ReminderButton name={p.name} phone={p.phone} lines={[{ title: eventTitle, remaining: p.remaining }]} className="btn btn-soft" label="Send reminder" />
            <ConfirmButton
              action={() => removeParticipantAction(p.id)}
              className="btn btn-danger"
              title={`Remove ${p.name}?`}
              message="They'll be taken off this event and the remaining shares will be recalculated."
              confirmLabel="Remove"
            >
              <X className="h-4 w-4" /> Remove from event
            </ConfirmButton>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

export function DeletePaymentButton({ id }: { id: string }) {
  return (
    <ConfirmButton
      action={() => deletePaymentAction(id)}
      className="grid h-8 w-8 place-items-center rounded-full text-sub transition hover:bg-bad/10 hover:text-bad"
      title="Delete this payment?"
      message="The person's balance will go back up by this amount."
      confirmLabel="Delete"
    >
      <Trash2 className="h-4 w-4" />
    </ConfirmButton>
  );
}
