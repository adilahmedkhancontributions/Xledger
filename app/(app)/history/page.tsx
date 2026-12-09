import Link from "next/link";
import { Download } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getActivity, getPayments } from "@/lib/queries";
import { PageHeader, Segmented } from "@/components/PageHeader";
import { PaymentsTable } from "./PaymentsTable";
import { Timeline } from "./Timeline";

export const metadata = { title: "History" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireUser();
  const { tab } = await searchParams;
  const isActivity = tab === "activity";
  const [payments, activity] = await Promise.all([isActivity ? Promise.resolve([]) : getPayments({ limit: 1000 }), isActivity ? getActivity(200) : Promise.resolve([])]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="History"
        subtitle="Every payment and every change, permanently on record."
        actions={
          <a href="/api/export?type=payments" className="btn btn-gray">
            <Download className="h-4 w-4" /> Export CSV
          </a>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented items={[{ href: "/dues", label: "Outstanding" }, { href: "/history", label: "History" }]} current="/history" />
        <div className="mb-6 inline-flex rounded-full bg-fill/12 p-1">
          {[
            ["/history", "Payments"],
            ["/history?tab=activity", "Activity"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition ${(href === "/history") !== isActivity ? "bg-card shadow-sm" : "text-sub"}`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>
      {isActivity ? <Timeline items={activity} /> : <PaymentsTable rows={payments} />}
    </div>
  );
}
