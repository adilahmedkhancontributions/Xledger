import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { ROLE_LABEL } from "@/lib/meta";
import { InviteCard, OrgForm, PasswordForm, ProfileForm, SignOut } from "./forms";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const s = await getSettings();
  return (
    <div className="animate-fade-up">
      <PageHeader title="Settings" subtitle="Your profile, appearance and the office." />
      <div className="stagger mx-auto max-w-2xl space-y-6">
        <section className="card p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-4">
            <Avatar name={user.name} color={user.color} size={60} />
            <div>
              <div className="text-[18px] font-semibold">{user.name}</div>
              <div className="text-[14px] text-sub">{user.email} · {ROLE_LABEL[user.role]}</div>
            </div>
          </div>
          <ProfileForm name={user.name} phone={user.phone ?? ""} color={user.color} />
        </section>

        <section className="card flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6">
          <div>
            <h2 className="text-[17px] font-semibold">Appearance</h2>
            <p className="text-[13px] text-sub">Match your device, or pick a side.</p>
          </div>
          <ThemeToggle />
        </section>

        {user.role === "admin" && (
          <>
            <section className="card p-5 sm:p-6">
              <h2 className="section-title mb-4">Organisation</h2>
              <OrgForm org={s.org_name} currency={s.currency} cc={s.country_code} />
            </section>
            <section className="card p-5 sm:p-6">
              <h2 className="section-title">Invite code</h2>
              <p className="mb-4 mt-1 text-[14px] text-sub">Colleagues need this code to create their own account. Regenerate it any time to lock the door.</p>
              <InviteCard code={s.invite_code} org={s.org_name} />
            </section>
          </>
        )}

        <section className="card p-5 sm:p-6">
          <h2 className="section-title mb-4">Change password</h2>
          <PasswordForm />
        </section>

        <SignOut />
      </div>
    </div>
  );
}
