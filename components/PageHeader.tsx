import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  actions,
  back,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: string;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-7">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-0.5 text-[15px] font-medium text-accent">
          <ChevronLeft className="-ml-1.5 h-5 w-5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
          {typeof title === "string" ? <h1 className="large-title">{title}</h1> : title}
          {subtitle && <p className="mt-1.5 max-w-xl text-[16px] text-sub">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

export function Segmented({ items, current }: { items: { href: string; label: string }[]; current: string }) {
  return (
    <div className="mb-6 inline-flex rounded-full bg-fill/12 p-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          className={`rounded-full px-5 py-1.5 text-[14px] font-medium transition ${
            current === i.href ? "bg-card text-ink shadow-sm" : "text-sub hover:text-ink"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-fill/12 text-sub">{icon}</div>
      <h3 className="text-[17px] font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-xs text-[14px] text-sub">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function StatusChip({ status }: { status: "paid" | "partial" | "unpaid" }) {
  const map = {
    paid: ["chip chip-ok", "Paid"],
    partial: ["chip chip-warn", "Partial"],
    unpaid: ["chip chip-bad", "Unpaid"],
  } as const;
  const [cls, label] = map[status];
  return <span className={cls}>{label}</span>;
}
