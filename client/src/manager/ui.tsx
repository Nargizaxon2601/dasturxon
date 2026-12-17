import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Topbar, pill } from "../admin/components/Topbar";
import { IconTile } from "../admin/components/Card";
import { Pill } from "../admin/components/Controls";
import { fmtNum } from "../lib/format";
import type { OrderStatus } from "../lib/managerApi";
import { useManager } from "./ManagerLayout";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s: string, n: number) => { const d = new Date(`${s}T12:00:00`); d.setDate(d.getDate() + n); return dayStr(d); };
export const dmy = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}`;

/** O'zgarish belgisi: +12.9% yoki +3.5 p.p. */
export function Delta({ v, pp, note, small }: { v: number; pp?: boolean; note?: string; small?: boolean }) {
  const { t } = useTranslation();
  const up = v >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-bold whitespace-nowrap ${small ? "text-[12.5px]" : "text-[13.5px]"} ${up ? "bg-brand-500/10 text-brand-700" : "bg-red-500/10 text-red-600"}`}>
      <Icon className="h-3.5 w-3.5" strokeWidth={3} />{up ? "+" : ""}{v}{pp ? ` ${t("manager.pp")}` : "%"}
      {note && <span className="text-[11.5px] font-normal text-slate-700">{note}</span>}
    </span>
  );
}

const STATUS_TONE: Record<OrderStatus, "orange" | "green" | "blue" | "slate" | "red" | "purple"> = {
  new: "purple", preparing: "orange", ready: "green", delivering: "blue", completed: "slate", cancelled: "red",
};
export function StatusPill({ s }: { s: OrderStatus }) {
  const { t } = useTranslation();
  return <Pill tone={STATUS_TONE[s]}>{t(`manager.status.${s}`)}</Pill>;
}

/** Menejer sahifalari sarlavhasi: filial (qulflangan) + sana tanlash */
export function MTopbar({ title, subtitle, icon, date = true, clock }: { title: string; subtitle: string; icon: ReactNode; date?: boolean; clock?: boolean }) {
  const { t } = useTranslation();
  const { day, setDay } = useManager();
  const today = dayStr(new Date());
  const extra = date ? (
    <label className={`${pill} relative min-w-[200px] cursor-pointer font-semibold`}>
      <CalendarDays className="h-6 w-6 text-brand-600" />
      <span className="flex-1 text-[16px] whitespace-nowrap">{day === today ? `${t("manager.today")}, ` : ""}{dmy(day)}</span>
      <ChevronDown className="h-5 w-5" />
      <input type="date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={t("manager.today")}
        onClick={(e) => (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.()} />
    </label>
  ) : clock ? <Clock /> : null;
  return <Topbar icon={icon} title={title} subtitle={subtitle} extra={extra} />;
}

/** Kichik statistika kartasi */
export function Stat({ label, value, unit, Icon, tone, delta, pp, note }: { label: string; value: string; unit?: string; Icon: ComponentType<{ className?: string; strokeWidth?: number }>; tone: "green" | "blue" | "orange" | "purple" | "red" | "slate"; delta?: number; pp?: boolean; note?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
      <IconTile tone={tone} size="md"><Icon className="h-7 w-7" strokeWidth={2} /></IconTile>
      <div className="min-w-0">
        <div className="truncate text-[13.5px] text-slate-700">{label}</div>
        <div className="truncate text-[20px] leading-tight font-bold tracking-tight whitespace-nowrap">{value}{unit && <span className="ml-1 text-[14px] font-semibold">{unit}</span>}</div>
        {delta !== undefined && <div className="mt-0.5"><Delta v={delta} pp={pp} note={note} small /></div>}
      </div>
    </div>
  );
}

export function Pager({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (p: number) => void }) {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / limit));
  return (
    <div className="mt-3 flex items-center justify-end gap-2 text-[14px] text-slate-700">
      <span>{t("manager.common.total")}: {fmtNum(total)}</span>
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40" aria-label="prev"><ChevronLeft className="h-5 w-5" /></button>
      <span>{t("manager.common.page", { page, pages })}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40" aria-label="next"><ChevronRight className="h-5 w-5" /></button>
    </div>
  );
}

/** Oddiy ustunli diagramma */
export function Bars({ data, height = 180, color = "#1f8a4c", fmt = fmtNum }: { data: { label: string; value: number; value2?: number }[]; height?: number; color?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.value2 ?? 0)));
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="group relative flex h-full flex-1 flex-col items-center justify-end">
          <div className="pointer-events-none absolute -top-1 z-10 hidden -translate-y-full rounded-lg bg-slate-900 px-2 py-1 text-[12px] whitespace-nowrap text-white group-hover:block">{d.label}: {fmt(d.value)}{d.value2 !== undefined ? ` / ${fmt(d.value2)}` : ""}</div>
          <div className="flex w-full items-end justify-center gap-0.5" style={{ height: height - 22 }}>
            <div className="w-full max-w-[22px] rounded-t-md" style={{ height: `${(Math.max(d.value, 0) / max) * 100}%`, background: color }} />
            {d.value2 !== undefined && <div className="w-full max-w-[22px] rounded-t-md bg-accent-500" style={{ height: `${(Math.max(d.value2, 0) / max) * 100}%` }} />}
          </div>
          <div className="mt-1 h-4 truncate text-[11.5px] text-slate-600">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export const CAT_COLORS = ["#1f9a4c", "#2f80ed", "#f5a623", "#a66cf0", "#f78fb3", "#c7ccd1"];

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = window.setInterval(() => setNow(new Date()), 30000); return () => window.clearInterval(id); }, []);
  return (
    <span className={`${pill} font-semibold`}><CalendarDays className="h-6 w-6 text-brand-600" /><span className="text-[16px] whitespace-nowrap">{dmy(dayStr(now))}, {String(now.getHours()).padStart(2, "0")}:{String(now.getMinutes()).padStart(2, "0")}</span></span>
  );
}
