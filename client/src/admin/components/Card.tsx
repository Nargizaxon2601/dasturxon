import type { ReactNode } from "react";

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <section className={`rounded-2xl bg-white p-4 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04] ${className}`}>{children}</section>;
}

export function CardTitle({ children, extra, right }: { children: ReactNode; extra?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <h2 className="text-[19px] font-bold tracking-tight">
        {children} {extra && <span className="text-[14px] font-normal whitespace-nowrap text-slate-600">{extra}</span>}
      </h2>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  );
}

/** Rangli kvadrat ichidagi ikonka */
export function IconTile({ children, tone, size = "md" }: { children: ReactNode; tone: "green" | "blue" | "orange" | "purple" | "red" | "slate"; size?: "sm" | "md" | "lg" }) {
  const tones = {
    green: "bg-brand-500/12 text-brand-600",
    blue: "bg-sky-500/12 text-sky-600",
    orange: "bg-accent-500/15 text-accent-500",
    purple: "bg-violet-500/12 text-violet-600",
    red: "bg-red-500/12 text-red-600",
    slate: "bg-slate-500/10 text-slate-700",
  };
  const sizes = { sm: "h-10 w-10 rounded-xl", md: "h-12 w-12 rounded-xl", lg: "h-[66px] w-[66px] rounded-2xl" };
  return <span className={`flex shrink-0 items-center justify-center ${tones[tone]} ${sizes[size]}`}>{children}</span>;
}
