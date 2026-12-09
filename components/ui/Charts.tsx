import type { ReactNode } from "react";

export function ProgressBar({ value, className = "", tone = "accent" }: { value: number; className?: string; tone?: "accent" | "ok" | "warn" }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const color = tone === "ok" ? "bg-ok" : tone === "warn" ? "bg-warn" : "bg-accent";
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-fill/15 ${className}`}>
      <div className={`bar-grow h-full rounded-full ${pct >= 100 ? "bg-ok" : color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function ProgressRing({
  value,
  size = 120,
  stroke = 12,
  children,
  light,
}: {
  value: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  light?: boolean;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={light ? "rgba(255,255,255,.25)" : "rgb(var(--fill) / .18)"} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={light ? "#fff" : v >= 1 ? "rgb(var(--ok))" : "rgb(var(--accent))"}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(.2,.8,.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Donut({ data, size = 150, centerLabel, centerValue }: { data: { label: string; value: number; color: string }[]; size?: number; centerLabel?: string; centerValue?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(var(--fill) / .12)" strokeWidth={stroke} />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * c;
            const gap = data.filter((x) => x.value > 0).length > 1 ? 3 : 0;
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${Math.max(len - gap, 0)} ${c}`}
                strokeDashoffset={-acc}
              />
            );
            acc += len;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-[18px] font-bold leading-none">{centerValue}</div>
          <div className="mt-1 text-[11px] font-medium text-sub">{centerLabel}</div>
        </div>
      </div>
    </div>
  );
}

export function Bars({ data, format }: { data: { label: string; total: number }[]; format: (n: number) => string }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  return (
    <div className="flex h-40 items-end gap-3">
      {data.map((d, i) => {
        const h = Math.max((d.total / max) * 100, d.total > 0 ? 6 : 2);
        const last = i === data.length - 1;
        return (
          <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end gap-2" title={`${d.label}: ${format(d.total)}`}>
            <span className="text-[11px] font-semibold text-sub opacity-0 transition group-hover:opacity-100">{d.total ? format(d.total) : ""}</span>
            <div
              className={`w-full rounded-[10px] transition-all duration-700 ${last ? "bg-gradient-to-t from-accent to-sky-400" : "bg-accent/25 group-hover:bg-accent/40"}`}
              style={{ height: `${h}%` }}
            />
            <span className={`text-[12px] font-medium ${last ? "text-ink" : "text-sub"}`}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
}
