"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut, RefreshCw } from "lucide-react";
import { changePasswordAction, logoutAction, regenerateInviteAction, updateOrgAction, updateProfileAction } from "@/lib/actions";
import { ActionButton, ActionForm, Submit } from "@/components/ui/ActionForm";
import { useToast } from "@/components/ui/Toast";
import { AVATAR_COLORS, CURRENCIES } from "@/lib/meta";

export function ProfileForm({ name, phone, color }: { name: string; phone: string; color: string }) {
  const [c, setC] = useState(color);
  return (
    <ActionForm action={updateProfileAction}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Name</label>
          <input name="name" required defaultValue={name} className="input" />
        </div>
        <div>
          <label className="label">Phone / WhatsApp</label>
          <input name="phone" type="tel" defaultValue={phone} className="input" />
        </div>
      </div>
      <div>
        <label className="label">Avatar colour</label>
        <input type="hidden" name="color" value={c} />
        <div className="flex flex-wrap gap-2.5 px-1">
          {Object.entries(AVATAR_COLORS).map(([k, g]) => (
            <button
              key={k}
              type="button"
              aria-label={k}
              onClick={() => setC(k)}
              className={`h-9 w-9 rounded-full bg-gradient-to-br transition active:scale-90 ${g} ${c === k ? "ring-[3px] ring-accent ring-offset-2 ring-offset-card" : ""}`}
            />
          ))}
        </div>
      </div>
      <Submit className="btn btn-primary w-full sm:w-auto">Save profile</Submit>
    </ActionForm>
  );
}

export function PasswordForm() {
  return (
    <ActionForm action={changePasswordAction} resetOnSuccess>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Current password</label>
          <input name="current" type="password" required autoComplete="current-password" className="input" />
        </div>
        <div>
          <label className="label">New password</label>
          <input name="next" type="password" required minLength={8} autoComplete="new-password" className="input" />
        </div>
      </div>
      <Submit className="btn btn-gray w-full sm:w-auto">Update password</Submit>
    </ActionForm>
  );
}

export function OrgForm({ org, currency, cc }: { org: string; currency: string; cc: string }) {
  return (
    <ActionForm action={updateOrgAction}>
      <div>
        <label className="label">Organisation name</label>
        <input name="org_name" defaultValue={org} className="input" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Currency</label>
          <select name="currency" defaultValue={currency} className="input">
            {[...new Set([currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="label">WhatsApp country code</label>
          <input name="country_code" defaultValue={cc} inputMode="numeric" className="input" placeholder="92" />
        </div>
      </div>
      <p className="ml-1 text-[12.5px] text-sub">The country code turns local numbers like 0300… into WhatsApp links for reminders.</p>
      <Submit className="btn btn-primary w-full sm:w-auto">Save</Submit>
    </ActionForm>
  );
}

export function InviteCard({ code, org }: { code: string; org: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const msg = `Join ${org} on XLedger: ${typeof window !== "undefined" ? window.location.origin : ""}/signup — invite code ${code}`;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex-1 rounded-2xl bg-fill/10 px-5 py-4 text-center font-mono text-[28px] font-bold tracking-[0.3em]">{code || "—"}</div>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-soft"
          onClick={async () => {
            await navigator.clipboard.writeText(msg);
            setCopied(true);
            toast("Invite message copied");
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} Copy invite
        </button>
        <ActionButton action={regenerateInviteAction} className="btn btn-gray">
          <RefreshCw className="h-4 w-4" /> New code
        </ActionButton>
      </div>
    </div>
  );
}

export function SignOut() {
  const router = useRouter();
  return (
    <button
      className="btn btn-danger btn-lg w-full"
      onClick={async () => {
        await logoutAction();
        router.push("/login");
        router.refresh();
      }}
    >
      <LogOut className="h-4 w-4" /> Sign out
    </button>
  );
}
