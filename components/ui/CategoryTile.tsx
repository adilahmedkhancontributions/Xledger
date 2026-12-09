import { Utensils, Trophy, Plane, Gift } from "lucide-react";
import { catOf } from "@/lib/meta";

const ICONS = { food: Utensils, sports: Trophy, trip: Plane, other: Gift } as const;

export function CategoryTile({ category, size = 44 }: { category: string; size?: number }) {
  const Icon = ICONS[category as keyof typeof ICONS] ?? Gift;
  return (
    <span
      className={`grid shrink-0 place-items-center bg-gradient-to-br text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35)] ${catOf(category).gradient}`}
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
    >
      <Icon style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2} />
    </span>
  );
}

export function CategoryIcon({ category, className }: { category: string; className?: string }) {
  const Icon = ICONS[category as keyof typeof ICONS] ?? Gift;
  return <Icon className={className} />;
}
