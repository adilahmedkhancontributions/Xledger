"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { CalendarDays, HandCoins, History, LayoutGrid, LogOut, Settings, Users, Wallet } from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { SettingsProvider } from "./ui/Money";
import { logoutAction } from "@/lib/actions";
import { ROLE_LABEL } from "@/lib/meta";

const NAV = [
  { href: "/dashboard", label: "Overview", Icon: LayoutGrid, tab: "Home", match: ["/dashboard"] },
  { href: "/events", label: "Events", Icon: CalendarDays, tab: "Events", match: ["/events"] },
  { href: "/dues", label: "Dues", Icon: HandCoins, tab: "Dues", match: ["/dues", "/history"] },
  { href: "/history", label: "History", Icon: History, tab: null, match: ["/history"] },
  { href: "/members", label: "People", Icon: Users, tab: "People", match: ["/members"] },
  { href: "/settings", label: "Settings", Icon: Settings, tab: "Settings", match: ["/settings"] },
] as const;

export function AppShell({
  user,
  org,
  currency,
  countryCode,
  children,
}: {
  user: { name: string; color: string; role: string };
  org: string;
  currency: string;
  countryCode: string;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const active = (m: readonly string[]) => m.some((p) => path === p || path.startsWith(p + "/"));

  return (
    <SettingsProvider value={{ currency, countryCode, org }}>
      {/* Sidebar (desktop) */}
      <aside className="glass fixed inset-y-3 left-3 z-30 hidden w-[256px] flex-col rounded-[28px] p-4 shadow-card lg:flex">
        <Link href="/dashboard" className="flex items-center gap-3 px-2 pb-5 pt-2">
          <span className="grid h-10 w-10 place-items-center rounded-[13px] bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-[0_8px_20px_-6px_rgba(10,132,255,.7)]">
            <Wallet className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-[17px] font-bold leading-tight tracking-tight">XLedger</span>
            <span className="block truncate text-[12px] text-sub">{org}</span>
          </span>
        </Link>

        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, Icon, match }) => {
            const on = active([href]) || (href === "/dues" && path === "/dues");
            return (
              <Link
                key={href}
                href={href}
                className={`flex h-11 items-center gap-3 rounded-[14px] px-3 text-[15px] font-medium transition ${
                  on ? "bg-accent text-white shadow-[0_6px_16px_-8px_rgb(var(--accent)/0.9)]" : "text-ink/80 hover:bg-fill/12"
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={2.1} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-3 flex items-center gap-3 rounded-2xl bg-fill/10 p-2.5">
          <Avatar name={user.name} color={user.color} size={38} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold leading-tight">{user.name}</div>
            <div className="text-[12px] text-sub">{ROLE_LABEL[user.role]}</div>
          </div>
          <button
            title="Sign out"
            aria-label="Sign out"
            onClick={async () => {
              await logoutAction();
              router.push("/login");
              router.refresh();
            }}
            className="grid h-8 w-8 place-items-center rounded-full text-sub transition hover:bg-fill/20 hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-[1120px] px-4 pb-32 pt-6 sm:px-6 sm:pt-10 lg:ml-[284px] lg:w-auto lg:max-w-none lg:px-10 lg:pb-16 xl:pr-16">
        <div className="mx-auto max-w-[1040px]">{children}</div>
      </main>

      {/* Tab bar (mobile) */}
      <nav className="glass pb-safe fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-[26px] px-1 py-1.5 shadow-pop lg:hidden">
        {NAV.filter((n) => n.tab).map(({ href, tab, Icon, match }) => {
          const on = active(match);
          return (
            <Link
              key={href}
              href={href}
              className={`flex w-16 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10.5px] font-medium transition ${on ? "text-accent" : "text-sub"}`}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={on ? 2.4 : 1.9} />
              {tab}
            </Link>
          );
        })}
      </nav>
    </SettingsProvider>
  );
}
