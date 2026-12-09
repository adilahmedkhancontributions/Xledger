import Link from "next/link";
import { Plus } from "lucide-react";
import { getEvents } from "@/lib/queries";
import { PageHeader } from "@/components/PageHeader";
import { EventsBrowser } from "./EventsBrowser";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const events = await getEvents();
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Events"
        subtitle="Lunch orders, sports gear, trips — every shared expense in one place."
        actions={
          <Link href="/events/new" className="btn btn-primary btn-sm">
            <Plus className="h-4 w-4" /> New event
          </Link>
        }
      />
      <EventsBrowser events={events} />
    </div>
  );
}
