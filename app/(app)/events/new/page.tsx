import { requireUser } from "@/lib/auth";
import { getMemberChoices } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { NewEventForm } from "./NewEventForm";

export const metadata = { title: "New event" };

export default async function NewEventPage() {
  const user = await requireUser();
  const members = await getMemberChoices();
  return (
    <div className="animate-fade-up">
      <PageHeader back={{ href: "/events", label: "Events" }} title="New event" subtitle="Split a bill, plan a trip, or collect money for anything." />
      <NewEventForm
        meId={user.id}
        members={members.map((m) => ({ id: m.id, name: m.name, color: m.color, role: m.role }))}
      />
    </div>
  );
}
