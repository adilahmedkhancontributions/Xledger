import type { ReactNode } from "react";
import { Wallet } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-24 top-[-6rem] h-[28rem] w-[28rem] animate-float rounded-full bg-sky-400/30 blur-[90px]" />
        <div className="absolute -right-20 top-1/3 h-[26rem] w-[26rem] animate-float rounded-full bg-fuchsia-500/20 blur-[100px] [animation-delay:-3s]" />
        <div className="absolute bottom-[-8rem] left-1/3 h-[24rem] w-[24rem] animate-float rounded-full bg-emerald-400/20 blur-[90px] [animation-delay:-6s]" />
      </div>
      <div className="w-full max-w-[400px] animate-fade-up">
        <div className="mb-7 flex flex-col items-center text-center">
          <span className="mb-4 grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-white shadow-[0_18px_40px_-10px_rgba(10,132,255,.75)]">
            <Wallet className="h-8 w-8" />
          </span>
          <h1 className="text-[30px] font-bold tracking-tight">XLedger</h1>
          <p className="mt-1 text-[15px] text-sub">Know who paid. Always.</p>
        </div>
        <div className="glass rounded-[28px] p-6 shadow-pop sm:p-7">{children}</div>
        <p className="mt-6 text-center text-[12px] text-sub">Dues, group orders &amp; trips — beautifully organised.</p>
      </div>
    </div>
  );
}
