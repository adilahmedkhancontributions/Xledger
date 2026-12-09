"use client";

import { useRef, useTransition } from "react";
import { Copy, MessageCircle, Share2 } from "lucide-react";
import { setEventGuestSharing } from "@/lib/actions";
import { Sheet } from "@/components/ui/Sheet";
import { useToast } from "@/components/ui/Toast";

type Props = { eventId: string; title: string; token: string | null };

function LinkControls({ eventId, title, token }: Props) {
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const url = token ? new URL(`/guest/events/${token}`, window.location.origin).href : "";
  function update(enabled: boolean) {
    start(async () => {
      try {
        const result = await setEventGuestSharing(eventId, enabled);
        if (!result.ok) toast(result.error || "Unable to change sharing.", "error");
        else toast(enabled ? "Guest link created" : "Guest link disabled");
      } catch {
        toast("Could not update the guest link. Please try again.", "error");
      }
    });
  }
  async function copy() {
    const field = input.current;
    if (!field) return;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(field.value);
        toast("Link copied");
        return;
      } catch {
        // Some browsers block the async clipboard but allow copying a selection.
      }
    }
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);
    try {
      if (document.execCommand("copy")) {
        toast("Link copied");
        return;
      }
    } catch {
      // Keep the full link selected for the device's native Copy command.
    }
    toast("Automatic copy was blocked. Use your device’s Copy command on the selected link.", "error");
  }
  return <div className="space-y-4">
    <p className="text-sm text-sub">Anyone with the link can read the event description, totals, participant names, and each person’s share, paid amount, and balance due.</p>
    {url ? <>
      <label className="block"><span className="label">Guest link</span>
        <input className="input" ref={input} value={url} readOnly onFocus={e => e.target.select()} />
      </label>
      <div className="flex flex-wrap gap-2">
        <a className="btn btn-primary" href={`https://wa.me/?text=${encodeURIComponent(title + "\n" + url)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> Share on WhatsApp</a>
        <button type="button" className="btn btn-gray" onClick={copy}><Copy size={16} /> Copy link</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/10 pt-3">
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent">Preview guest view</a>
        <button type="button" disabled={pending} className="btn btn-danger btn-sm" onClick={() => update(false)}>Disable link</button>
      </div>
    </> : <button type="button" disabled={pending} className="btn btn-primary w-full" onClick={() => update(true)}>{pending ? "Creating link…" : "Create guest link"}</button>}
  </div>;
}

export function ShareEvent(props: Props) {
  return <Sheet title="Share event" trigger={<><Share2 size={16} /> Share event</>} triggerClass="btn btn-soft btn-sm">
    <LinkControls {...props} />
  </Sheet>;
}
