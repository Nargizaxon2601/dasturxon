import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart3, Coins, PieChart, Receipt, Wallet, Landmark, TrendingUp } from "lucide-react";
import { Card, CardTitle } from "../../admin/components/Card";
import { Donut } from "../../admin/components/Donut";
import { fmtMln, fmtMonth, fmtNum } from "../../lib/format";
import { managerApi, type FinanceData } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { Bars, CAT_COLORS, MTopbar, Stat } from "../ui";

export default function FinancePage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [d, setD] = useState<FinanceData | null>(null);
  const k = "manager.finance";
  const cur = t("admin.currency");
  useEffect(() => { managerApi.finance().then(setD).catch(() => showToast(t("manager.common.error"))); }, [showToast, t]);
  const c = d?.current;
  const exTotal = d?.expenses.reduce((a, e) => a + e.value, 0) || 1;
  const prev = d && d.months.length > 1 ? d.months[d.months.length - 2] : null;
  const ch = (a: number, b?: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : undefined);

  return (
    <div className="space-y-4">
      <MTopbar icon={<Wallet />} title={t("manager.menu.finance")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="grid grid-cols-5 gap-3">
        {c && ([["revenue", "sales", Coins, "green"], ["food", "cost", Receipt, "orange"], ["gross", "gross", TrendingUp, "blue"], ["opex", "opex", Landmark, "purple"], ["net", "net", Wallet, "green"]] as const).map(([label, key, Icon, tone]) => (
          <Stat key={key} label={label === "net" ? t(`${k}.net`) : t(`${k}.${label}`)} value={fmtNum(c[key])} unit={cur} Icon={Icon} tone={tone} delta={ch(c[key], prev?.[key])} />
        ))}
      </div>
      <div className="grid grid-cols-[1.8fr_1fr] gap-4">
        <Card>
          <CardTitle right={<span className="flex gap-4 text-[13px]"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-brand-600" />{t(`${k}.revenue`)}</span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-accent-500" />{t(`${k}.net`)}</span></span>}>
            <BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.monthly`)}
          </CardTitle>
          <Bars height={240} fmt={fmtMln} data={(d?.months ?? []).map((m) => ({ label: fmtMonth(m.month), value: m.sales, value2: m.net }))} />
        </Card>
        <Card>
          <CardTitle><PieChart className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.expenses`)}</CardTitle>
          <div className="flex items-center gap-4">
            <Donut size={150} thickness={30} segments={(d?.expenses ?? []).map((e, i) => ({ value: e.value, color: CAT_COLORS[i % 6] }))}><b className="text-[14px]">{fmtMln(exTotal)}</b></Donut>
            <ul className="flex-1 space-y-2 text-[13.5px]">
              {d?.expenses.map((e, i) => <li key={e.key} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLORS[i % 6] }} /><span className="flex-1">{t(`${k}.exp.${e.key}`)}</span><b>{fmtNum(e.value)}</b></li>)}
            </ul>
          </div>
        </Card>
      </div>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">{["month", "revenue", "food", "gross", "opex", "net", "margin"].map((x) => <th key={x} className="px-3 py-2 font-semibold">{t(`${k}.${x}`)}</th>)}</tr></thead>
          <tbody>
            {[...(d?.months ?? [])].reverse().map((m) => (
              <tr key={m.month} className="border-b border-slate-100">
                <td className="px-3 py-2 font-medium">{fmtMonth(m.month)}</td><td className="px-3 py-2">{fmtNum(m.sales)}</td><td className="px-3 py-2">{fmtNum(m.cost)}</td>
                <td className="px-3 py-2">{fmtNum(m.gross)}</td><td className="px-3 py-2">{fmtNum(m.opex)}</td>
                <td className={`px-3 py-2 font-semibold ${m.net >= 0 ? "text-brand-700" : "text-red-600"}`}>{fmtNum(m.net)}</td>
                <td className="px-3 py-2">{m.sales ? Math.round((m.net / m.sales) * 1000) / 10 : 0}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
