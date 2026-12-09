"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Mode = "system" | "light" | "dark";

function apply(mode: Mode) {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    setMode((localStorage.getItem("xl-theme") as Mode) || "system");
  }, []);
  const set = (m: Mode) => {
    setMode(m);
    localStorage.setItem("xl-theme", m);
    apply(m);
  };
  const opts: { m: Mode; label: string; Icon: typeof Sun }[] = [
    { m: "system", label: "Auto", Icon: Monitor },
    { m: "light", label: "Light", Icon: Sun },
    { m: "dark", label: "Dark", Icon: Moon },
  ];
  return (
    <div className="inline-flex rounded-full bg-fill/12 p-1" role="radiogroup" aria-label="Appearance">
      {opts.map(({ m, label, Icon }) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          onClick={() => set(m)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition ${
            mode === m ? "bg-card text-ink shadow-sm" : "text-sub hover:text-ink"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
        </button>
      ))}
    </div>
  );
}
