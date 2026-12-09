import { AVATAR_COLORS, initials } from "@/lib/meta";

export function Avatar({ name, color = "blue", size = 40, ring }: { name: string; color?: string; size?: number; ring?: boolean }) {
  return (
    <span
      className={`inline-grid shrink-0 select-none place-items-center rounded-full bg-gradient-to-br font-semibold text-white ${
        AVATAR_COLORS[color] ?? AVATAR_COLORS.blue
      } ${ring ? "ring-2 ring-card" : ""}`}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.38) }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ raw, total, size = 28 }: { raw: string | null; total: number; size?: number }) {
  const items = (raw ?? "").split(",").filter(Boolean).map((s) => s.split("|"));
  const extra = total - items.length;
  return (
    <div className="flex items-center">
      {items.map(([n, c], i) => (
        <span key={i} style={{ marginLeft: i ? -size * 0.3 : 0 }}>
          <Avatar name={n} color={c} size={size} ring />
        </span>
      ))}
      {extra > 0 && (
        <span
          className="grid place-items-center rounded-full bg-fill/20 text-[11px] font-semibold text-sub ring-2 ring-card"
          style={{ width: size, height: size, marginLeft: -size * 0.3 }}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
