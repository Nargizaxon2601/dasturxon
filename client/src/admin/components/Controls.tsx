import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";

/** Yoqish/o'chirish tugmasi */
export function Switch({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-brand-600" : "bg-slate-300"}`}>
      <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition ${on ? "translate-x-5" : ""}`} />
    </button>
  );
}

/** Ochiladigan ro'yxat (native select, dizaynga moslangan) */
export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <select {...rest} className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pr-9 pl-3 text-[14.5px] outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:bg-slate-50">
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-600" />
    </span>
  );
}

export const inputCls = "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-[14.5px] outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:bg-slate-50";

/** Yorliq + boshqaruv elementi bitta qatorda */
export function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      <span className="flex-1 text-[15px] text-slate-800">{label} {hint && <span className="text-[12px] text-slate-500">{hint}</span>}</span>
      {children}
    </div>
  );
}

export function PrimaryButton({ children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={`flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-[15.5px] font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60 ${className}`}>
      {children}
    </button>
  );
}

export function GhostButton({ children, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} className={`flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[14.5px] font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60 ${className}`}>
      {children}
    </button>
  );
}

/** Kichik holat belgisi */
export function Pill({ tone, children, dot }: { tone: "green" | "red" | "slate" | "orange" | "blue" | "purple"; children: ReactNode; dot?: boolean }) {
  const tones = {
    green: "bg-brand-500/12 text-brand-700", red: "bg-red-500/10 text-red-600", slate: "bg-slate-500/10 text-slate-700",
    orange: "bg-accent-500/15 text-amber-700", blue: "bg-sky-500/12 text-sky-700", purple: "bg-violet-500/12 text-violet-700",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] font-medium whitespace-nowrap ${tones[tone]}`}>
      {dot && <span className="h-2 w-2 rounded-full bg-current" />}{children}
    </span>
  );
}

/** Jadval sarlavhasi katakchasi */
export const th = "px-2 py-2 text-left text-[13.5px] font-semibold text-slate-700";
export const td = "px-2 py-2 text-[14px]";
