"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createEventAction } from "@/lib/actions";
import { CATEGORIES, ROLE_LABEL, distribute, type Category } from "@/lib/meta";
import { Avatar } from "@/components/ui/Avatar";
import { CategoryTile } from "@/components/ui/CategoryTile";
import { useMoney } from "@/components/ui/Money";
import { useToast } from "@/components/ui/Toast";

type M = { id: string; name: string; color: string; role: string };

export function NewEventForm({ members, meId }: { members: M[]; meId: string }) {
  const f = useMoney();
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();

  const [category, setCategory] = useState<Category>("food");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");
  const [mode, setMode] = useState<"equal" | "custom">("equal");
  const [costs, setCosts] = useState({ tax: 0, delivery: 0, extra: 0 });
  const [recipients,setRecipients] = useState("");
  const fees = costs.tax + costs.delivery + costs.extra;
  const [total, setTotal] = useState("");
  const [sel, setSel] = useState<Record<string, boolean>>(() => Object.fromEntries(members.map((m) => [m.id, true])));
  const [shares, setShares] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const chosen = members.filter((m) => sel[m.id]);
  const totalNum = Math.round(Number(total.replace(/,/g, "")) || 0);
  const equalShares = useMemo(() => distribute(totalNum, chosen.length), [totalNum, chosen.length]);
  const sharedShares = distribute(fees, chosen.length);
  const customSum = chosen.reduce((s, m) => s + (Math.round(Number(shares[m.id]) || 0)), 0);

  const setAll = (fn: (m: M) => boolean) => setSel(Object.fromEntries(members.map((m) => [m.id, fn(m)])));

  function submit() {
    setError(null);
    start(async () => {
      const r = await createEventAction({
        title,
        category,
        event_date: date,
        description,
        payment_note: note,
        split_mode: mode,
        ...costs, recipients,
        total_amount: totalNum,
        participants: chosen.map((m) => ({ user_id: m.id, share: Math.round(Number(shares[m.id]) || 0), note: notes[m.id] ?? "" })),
      });
      if (!r.ok) {
        setError(r.error ?? "Something went wrong");
        toast(r.error ?? "Something went wrong", "error");
        return;
      }
      toast("Event created");
      router.push(r.redirect ?? "/events");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="space-y-6 lg:col-span-3">
        {/* Category */}
        <section className="card p-5 sm:p-6">
          <h2 className="section-title mb-4">What is it for?</h2>
          <div className="grid grid-cols-4 gap-2.5">
            {(Object.keys(CATEGORIES) as Category[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`flex flex-col items-center gap-2 rounded-2xl border-2 px-2 py-3.5 transition active:scale-95 ${
                  category === c ? "border-accent bg-accent/8" : "border-transparent bg-fill/8 hover:bg-fill/12"
                }`}
              >
                <CategoryTile category={c} size={40} />
                <span className="text-[13px] font-medium">{CATEGORIES[c].label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Details */}
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="section-title">Details</h2>
          <div>
            <label className="label" htmlFor="title">Title</label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={category === "trip" ? "Murree weekend trip" : category === "sports" ? "Cricket kit" : "Friday biryani"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="date">Date</label>
              <input id="date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="label">Split</label>
              <div className="inline-flex w-full rounded-xl bg-fill/10 p-1">
                {(["equal", "custom"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`h-9 flex-1 rounded-[9px] text-[14px] font-medium transition ${mode === m ? "bg-card shadow-sm" : "text-sub"}`}
                  >
                    {m === "equal" ? "Equally" : "By amount"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {mode === "equal" && (
            <div>
              <label className="label" htmlFor="total">Base bill before shared charges</label>
              <input id="total" inputMode="numeric" className="input text-[20px] font-semibold" value={total} onChange={(e) => setTotal(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" />
            </div>
          )}
          <fieldset className="space-y-3">
            <legend className="label">Shared charges</legend>
            <p className="text-sm text-sub">Tax, delivery and extra food are split equally among the selected people.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(["tax","delivery","extra"] as const).map(key => <label className="label" key={key}>
                {{tax:"Tax",delivery:"Delivery",extra:"Extra items"}[key]}
                <input type="number" min="0" step="1" className="input" placeholder="0"
                  onChange={e => setCosts(c => ({...c,[key]:Number(e.target.value)}))} />
              </label>)}
            </div>
            <label className="label">Free food for office boys
              <input className="input" value={recipients} onChange={e => setRecipients(e.target.value)} placeholder="Names and food items (optional)" />
            </label>
          </fieldset>
          <div>
            <label className="label" htmlFor="desc">Description <span className="font-normal opacity-70">(optional)</span></label>
            <textarea id="desc" rows={2} className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Any details people should know" />
          </div>
          <div>
            <label className="label" htmlFor="note">How should people pay? <span className="font-normal opacity-70">(optional)</span></label>
            <input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Cash to Bilal, or JazzCash 03xx-xxxxxxx" />
          </div>
        </section>
      </div>

      {/* Participants */}
      <div className="lg:col-span-2">
        <section className="card p-5 sm:p-6 lg:sticky lg:top-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="section-title">Who&apos;s in?</h2>
            <span className="chip chip-blue">{chosen.length} selected</span>
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-gray btn-sm" onClick={() => setAll(() => true)}>Everyone</button>
            <button type="button" className="btn btn-gray btn-sm" onClick={() => setAll(() => false)}>None</button>
          </div>

          <ul className="-mx-2 max-h-[420px] space-y-0.5 overflow-y-auto px-2">
            {members.map((m, _i) => {
              const on = !!sel[m.id];
              const idx = chosen.findIndex((c) => c.id === m.id);
              return (
                <li key={m.id} className={`rounded-2xl transition ${on ? "bg-accent/6" : ""}`}>
                  <label className="flex cursor-pointer items-center gap-3 px-2 py-2">
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => setSel((s) => ({ ...s, [m.id]: !s[m.id] }))} />
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 border-fill/40 text-white transition peer-checked:border-accent peer-checked:bg-accent peer-focus-visible:ring-4 peer-focus-visible:ring-accent/25">
                      {on && <svg viewBox="0 0 12 12" className="h-3 w-3"><path d="M2 6.5l2.5 2.5L10 3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                    </span>
                    <Avatar name={m.name} color={m.color} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{m.name}{m.id === meId ? " (you)" : ""}</span>
                      {m.role !== "member" && <span className="text-[12px] text-sub">{ROLE_LABEL[m.role]}</span>}
                    </span>
                    {on && <span className="text-[14px] font-semibold text-sub">{f((mode === "equal" ? equalShares[idx] : Number(shares[m.id]) || 0) + sharedShares[idx])}</span>}
                  </label>
                  {on && mode === "custom" && (
                    <div className="flex gap-2 px-2 pb-2.5 pl-[70px]">
                      <input
                        inputMode="numeric"
                        aria-label={`Amount for ${m.name}`}
                        className="input !h-9 w-24 !text-[15px]"
                        placeholder="Amount"
                        value={shares[m.id] ?? ""}
                        onChange={(e) => setShares((s) => ({ ...s, [m.id]: e.target.value.replace(/[^\d]/g, "") }))}
                      />
                      <input
                        aria-label={`Note for ${m.name}`}
                        className="input !h-9 min-w-0 flex-1 !text-[15px]"
                        placeholder="Item (optional)"
                        value={notes[m.id] ?? ""}
                        onChange={(e) => setNotes((s) => ({ ...s, [m.id]: e.target.value }))}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-4 rounded-2xl bg-fill/8 p-4">
            <div className="flex items-center justify-between text-[14px]">
              <span className="text-sub">Total</span>
              <span className="text-[20px] font-bold">{f((mode === "equal" ? totalNum : customSum) + fees)}</span>
            </div>
          </div>

          {error && <p role="alert" className="mt-3 rounded-xl bg-bad/10 px-3.5 py-2.5 text-[14px] font-medium text-bad">{error}</p>}
          <button type="button" disabled={pending} onClick={submit} className="btn btn-primary btn-lg mt-4 w-full">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />} Create event
          </button>
        </section>
      </div>
    </div>
  );
}
