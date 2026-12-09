"use client";

import { Lock, Mail } from "lucide-react";
import { ActionForm, Submit } from "@/components/ui/ActionForm";
import { loginAction } from "@/lib/actions";

export function LoginForm() {
  return (
    <ActionForm action={loginAction}>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
          <input id="email" name="email" type="email" autoComplete="email" required className="input pl-10" placeholder="you@company.com" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sub" />
          <input id="password" name="password" type="password" autoComplete="current-password" required className="input pl-10" placeholder="••••••••" />
        </div>
      </div>
      <Submit>Sign in</Submit>
    </ActionForm>
  );
}
