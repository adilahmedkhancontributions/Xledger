"use client";

import { ActionForm, Submit } from "@/components/ui/ActionForm";
import { signupAction } from "@/lib/actions";

export function SignupForm({ first }: { first: boolean }) {
  return (
    <ActionForm action={signupAction} className="space-y-3.5">
      {first && (
        <div>
          <label className="label" htmlFor="org">Organisation name</label>
          <input id="org" name="org" className="input" placeholder="e.g. Acme Studio" />
        </div>
      )}
      <div>
        <label className="label" htmlFor="name">Full name</label>
        <input id="name" name="name" required autoComplete="name" className="input" placeholder="Adil Khan" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@company.com" />
      </div>
      <div>
        <label className="label" htmlFor="phone">WhatsApp / phone <span className="font-normal opacity-70">(optional)</span></label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" className="input" placeholder="03xx xxxxxxx" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" placeholder="At least 8 characters" />
      </div>
      {!first && (
        <div>
          <label className="label" htmlFor="invite">Invite code</label>
          <input id="invite" name="invite" required className="input font-mono uppercase tracking-[0.25em]" placeholder="ABC123" autoCapitalize="characters" />
        </div>
      )}
      <div className="pt-1">
        <Submit>{first ? "Create office" : "Create account"}</Submit>
      </div>
    </ActionForm>
  );
}
