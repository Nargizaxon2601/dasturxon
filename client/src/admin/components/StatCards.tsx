import { useTranslation } from "react-i18next";
import { ArrowUp, ArrowDown, BarChart3, Coins, ShoppingBag, Store, Users } from "lucide-react";
import { useAdmin } from "../AdminContext";
import { fmtNum } from "../../lib/format";
import { IconTile } from "./Card";

function Change({ v }: { v: number }) {
  const up = v >= 0;
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span className={`flex items-center gap-0.5 text-[15px] font-bold ${up ? "text-brand-600" : "text-red-600"}`}>
      <Icon className="h-4 w-4" strokeWidth={3} />
      {up ? "+" : ""}{v}%
    </span>
  );
}

/** Admin sahifalari tepasidagi 5 ta statistika kartasi (bazadan) */
export function StatCards({ branchesLabel = "branches" }: { branchesLabel?: "branches" | "branchesTotal" }) {
  const { t } = useTranslation();
  const { data } = useAdmin();
  const s = data?.stats;
  const cur = t("admin.currency");
  const pcs = t("admin.stats.pcs");

  const cards = [
    { label: t(`admin.stats.${branchesLabel}`), value: s ? `${s.branches} ${pcs}` : "—", Icon: Store, tone: "green" as const, bg: "" },
    { label: t("admin.stats.staff"), value: s ? `${s.staff} ${pcs}` : "—", Icon: Users, tone: "blue" as const, bg: "" },
    { label: t("admin.stats.ordersToday"), value: s ? `${fmtNum(s.ordersToday.value)} ${pcs}` : "—", change: s?.ordersToday.change, Icon: ShoppingBag, tone: "orange" as const, bg: "bg-[linear-gradient(135deg,#fff_60%,#fff4e3)]" },
    { label: t("admin.stats.revenueToday"), value: s ? fmtNum(s.revenueToday.value) : "—", unit: cur, change: s?.revenueToday.change, Icon: Coins, tone: "green" as const, bg: "" },
    { label: t("admin.stats.revenueMonth"), value: s ? fmtNum(s.revenueMonth.value) : "—", unit: cur, change: s?.revenueMonth.change, Icon: BarChart3, tone: "purple" as const, bg: "" },
  ];

  return (
    <div className="grid grid-cols-[1fr_1fr_1.2fr_1.3fr_1.3fr] gap-4">
      {cards.map((c) => (
        <div key={c.label} className={`flex items-center gap-4 rounded-2xl bg-white px-4 py-4 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04] ${c.bg}`}>
          <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" strokeWidth={2} /></IconTile>
          <div className="min-w-0">
            <div className="text-[14px] text-slate-700">{c.label}</div>
            <div className="text-[26px] leading-tight font-bold tracking-tight whitespace-nowrap">
              {c.value} {c.unit && <span className="text-[19px] font-semibold">{c.unit}</span>}
            </div>
            {c.change !== undefined && <Change v={c.change} />}
          </div>
        </div>
      ))}
    </div>
  );
}
