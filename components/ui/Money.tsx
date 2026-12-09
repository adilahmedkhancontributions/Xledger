"use client";

import { createContext, useContext, type ReactNode } from "react";
import { moneyFmt } from "@/lib/meta";

type Cfg = { currency: string; countryCode: string; org: string };
const Ctx = createContext<Cfg>({ currency: "PKR", countryCode: "92", org: "Our Office" });

export function SettingsProvider({ value, children }: { value: Cfg; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useSettings = () => useContext(Ctx);
export function useMoney() {
  const { currency } = useContext(Ctx);
  return (n: number) => moneyFmt(n, currency);
}
export function Money({ n, className }: { n: number; className?: string }) {
  const f = useMoney();
  return <span className={className}>{f(n)}</span>;
}
