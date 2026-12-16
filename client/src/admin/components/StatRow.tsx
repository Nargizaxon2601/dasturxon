import type { LucideIcon } from "lucide-react";
import { IconTile } from "./Card";

export interface StatItem { label: string; value: string; Icon: LucideIcon; tone: "green" | "blue" | "orange" | "purple" | "red" | "slate" }

/** Sahifa tepasidagi oddiy statistika kartalari qatori */
export function StatRow({ items }: { items: StatItem[] }) {
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((c) => (
        <div key={c.label} className="flex items-center gap-4 rounded-2xl bg-white px-4 py-4 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
          <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" strokeWidth={2} /></IconTile>
          <div className="min-w-0">
            <div className="text-[13.5px] leading-tight text-slate-700">{c.label}</div>
            <div className="text-[26px] leading-tight font-bold tracking-tight whitespace-nowrap">{c.value}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
