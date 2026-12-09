import { Plus, UserPlus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMembers, getSettings } from "@/lib/queries";
import { PageHeader, Empty } from "@/components/PageHeader";
import { Sheet } from "@/components/ui/Sheet";
import { AddMemberForm } from "./forms";
import { PeopleDirectory } from "./PeopleDirectory";

export const metadata = { title: "People" };

export default async function MembersPage() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const [all, s] = await Promise.all([getMembers({ includeInactive: isAdmin }), getSettings()]);
  const people = all.map(m => ({
    id: m.id, name: m.name, color: m.color, role: m.role, active: !!m.active,
    phone: m.phone, due: m.balance, wallet: isAdmin || m.id === user.id ? m.wallet_balance : null,
  }));
  return <div className="animate-fade-up">
    <PageHeader title="People" subtitle={s.org_name} actions={isAdmin && (
      <Sheet trigger={<><UserPlus size={15} /> Add person</>} triggerClass="btn btn-primary btn-sm" title="Add person" subtitle="Add a colleague or staff member, with or without a login."><AddMemberForm /></Sheet>
    )} />
    {people.length ? <PeopleDirectory canManageWallets={isAdmin} people={people} currency={s.currency} /> : <div className="card"><Empty icon={<Plus />} title="No people yet" /></div>}
  </div>;
}
