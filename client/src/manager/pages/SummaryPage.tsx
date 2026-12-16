import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, Clock, Coins, FileBarChart, PieChart, ShoppingBasket, Target, Users, Wallet, Utensils } from "lucide-react";
import { Card, CardTitle } from "../../admin/components/Card";
import { Donut } from "../../admin/components/Donut";
import { LineChart } from "../../admin/components/LineChart";
import { fmtDayShort, fmtNum } from "../../lib/format";
import { managerApi, type Summary } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { addDays, Bars, CAT_COLORS, MTopbar, Stat } from "../ui";

export default function SummaryPage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const [len, setLen] = useState(30);
  const [d, setD] = useState<Summary | null>(null);
  const k = "manager";
  const cur = t("admin.currency");
  useEffect(() => { managerApi.summary(addDays(day, -(len - 1)), day).then(setD).catch(() => showToast(t(`${k}.common.error`))); }, [day, len, showToast, t]);
  const total = d?.categories.reduce((a, c) => a + c.value, 0) || 1;
  const typeTotal = d?.types.reduce((a, c) => a + c.sales, 0) || 1;

  return (
    <div className="space-y-4">
      <MTopbar icon={<FileBarChart />} title={t(`${k}.menu.summary`)} subtitle={t(`${k}.summary.subtitle`)} />
      <div className="flex items-center gap-2">
        {[7, 30, 90].map((n) => <button key={n} onClick={() => setLen(n)} className={`rounded-xl px-4 py-2 text-[14px] font-medium ring-1 ${len === n ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200"}`}>{t(`${k}.summary.d${n}`)}</button>)}
        {d && <span className="ml-3 text-[14px] text-slate-600">{fmtDayShort(d.from)} — {fmtDayShort(d.to)}</span>}
      </div>
      <div className="grid grid-cols-6 gap-3">
        {d && ([["sales", Coins, "green", cur], ["orders", ShoppingBasket, "purple", t(`${k}.pcs`)], ["guests", Users, "blue", t(`${k}.people`)], ["avg", BarChart3, "purple", cur], ["profit", Wallet, "green", cur], ["margin", Target, "orange", ""]] as const).map(([key, Icon, tone, unit]) => (
          <Stat key={key} label={t(`${k}.cards.${key}`).replace("Bugungi s", "S")} value={key === "margin" ? `${d.cards.margin.value}%` : fmtNum(d.cards[key].value)} unit={unit} Icon={Icon} tone={tone} delta={d.cards[key].change} pp={key === "margin"} />
        ))}
      </div>
      <div className="grid grid-cols-[1.8fr_1fr] gap-4">
        <Card>
          <CardTitle><BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.summary.daily`)}</CardTitle>
          <LineChart height={220} points={(d?.daily ?? []).map((x) => ({ label: fmtDayShort(x.day), value: x.sales }))} />
        </Card>
        <Card>
          <CardTitle extra={t(`${k}.byCategory`)}><PieChart className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.composition`)}</CardTitle>
          <div className="flex items-center gap-4">
            <Donut size={150} thickness={30} segments={(d?.categories ?? []).map((c, i) => ({ value: c.value, color: CAT_COLORS[i % 6] }))}><b className="text-[15px]">{fmtNum(total)}</b><span className="text-[12px]">{cur}</span></Donut>
            <ul className="flex-1 space-y-1.5 text-[13.5px]">
              {d?.categories.slice(0, 7).map((c, i) => <li key={c.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLORS[i % 6] }} /><span className="flex-1 truncate">{c.name}</span><b>{Math.round((c.value / total) * 1000) / 10}%</b></li>)}
            </ul>
          </div>
        </Card>
      </div>
      <div className="grid grid-cols-[1.3fr_1fr_1fr] gap-4">
        <Card>
          <CardTitle><Utensils className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.summary.topDishes`)}</CardTitle>
          <table className="w-full text-[13.5px]">
            <thead><tr className="bg-slate-50 text-left"><th className="px-2 py-1.5">#</th><th className="px-2 py-1.5">{t(`${k}.orders.dish`)}</th><th className="px-2 py-1.5">{t(`${k}.summary.qty`)}</th><th className="px-2 py-1.5">{t(`${k}.col.sales`)}</th><th className="px-2 py-1.5">{t(`${k}.summary.profit`)}</th></tr></thead>
            <tbody>{d?.dishes.slice(0, 7).map((x, i) => <tr key={x.name} className="border-b border-slate-100"><td className="px-2 py-1.5">{i + 1}</td><td className="px-2 py-1.5 font-medium">{x.name}</td><td className="px-2 py-1.5">{fmtNum(x.qty)}</td><td className="px-2 py-1.5">{fmtNum(x.sales)}</td><td className="px-2 py-1.5 text-brand-700">{fmtNum(x.profit)}</td></tr>)}</tbody>
          </table>
        </Card>
        <Card>
          <CardTitle><ShoppingBasket className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.summary.types`)}</CardTitle>
          <div className="space-y-4">
            {d?.types.map((x, i) => (
              <div key={x.type}>
                <div className="mb-1 flex justify-between text-[14px]"><span>{t(`${k}.type.${x.type}`)} · {fmtNum(x.orders)} {t(`${k}.pcs`)}</span><b>{fmtNum(x.sales)} {cur}</b></div>
                <div className="h-2.5 rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${(x.sales / typeTotal) * 100}%`, background: CAT_COLORS[i] }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle><Clock className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.summary.hours`)}</CardTitle>
          <Bars height={190} data={(d?.hours ?? []).filter((h) => Number(h.hour) >= 9).map((h) => ({ label: h.hour, value: h.orders }))} />
        </Card>
      </div>
    </div>
  );
}
