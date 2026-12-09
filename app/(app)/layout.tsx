import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, s] = await Promise.all([requireUser(), getSettings()]);
  return (
    <AppShell user={{ name: user.name, color: user.color, role: user.role }} org={s.org_name} currency={s.currency} countryCode={s.country_code}>
      {children}
    </AppShell>
  );
}
