import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Coins, Crown, Search, UserCheck, UserRound, Wallet } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { inputCls, Pill, Select } from "../../admin/components/Controls";
import { fmtNum } from "../../lib/format";
import { managerApi, type CustomersData } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { dmy, MTopbar, Pager, Stat } from "../ui";

export default function CrmPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [d, setD] = useState<CustomersData | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("sales");
  const [page, setPage] = useState(1);
  const k = "manager.crm";
  useEffect(() => { managerApi.customers({ q, sort, page }).then(setD).catch(() => showToast(t("manager.common.error"))); }, [q, sort, page, showToast, t]);
  useEffect(() => setPage(1), [q, sort]);
  const cur = t("admin.currency");
  const SEG = { vip: "orange", regular: "green", new: "blue" } as const;

  return (
    <div className="space-y-4">
      <MTopbar icon={<UserRound />} title={t("manager.menu.crm")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="grid grid-cols-4 gap-3">
        <Stat label={t(`${k}.customers`)} value={fmtNum(d?.stats.customers ?? 0)} unit={t("manager.people")} Icon={UserRound} tone="green" />
        <Stat label={t(`${k}.active`)} value={fmtNum(d?.stats.active ?? 0)} unit={t("manager.people")} Icon={UserCheck} tone="blue" />
        <Stat label={t(`${k}.avg`)} value={fmtNum(d?.stats.avg ?? 0)} unit={cur} Icon={Coins} tone="purple" />
        <Stat label={t(`${k}.ltv`)} value={fmtNum(d?.stats.ltv ?? 0)} unit={cur} Icon={Wallet} tone="orange" />
      </div>
      <Card>
        <div className="mb-3 flex gap-2">
          <span className="relative"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("manager.common.search")} className={`${inputCls} w-72 pl-10`} /></span>
          <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-56">{(["sales", "orders", "recent"] as const).map((s) => <option key={s} value={s}>{t(`${k}.sort.${s}`)}</option>)}</Select>
        </div>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">{["#", "customers", "phone", "orders", "spent", "avg", "last", "segment"].map((c) => <th key={c} className="px-2 py-2 font-semibold">{c === "#" ? "#" : c === "phone" ? t("manager.tables.phone") : t(`${k}.${c}`)}</th>)}</tr></thead>
          <tbody>
            {d?.rows.map((r, i) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="px-2 py-2 text-slate-500">{(page - 1) * (d.limit) + i + 1}</td>
                <td className="px-2 py-2 font-semibold">{r.segment === "vip" && <Crown className="mr-1 inline h-4 w-4 fill-accent-500 text-accent-500" />}{r.name}</td>
                <td className="px-2 py-2">{r.phone}</td>
                <td className="px-2 py-2">{r.orders}</td>
                <td className="px-2 py-2 font-semibold">{fmtNum(r.sales)} {cur}</td>
                <td className="px-2 py-2">{fmtNum(r.sales / r.orders)}</td>
                <td className="px-2 py-2">{dmy(r.last)}</td>
                <td className="px-2 py-2"><Pill tone={SEG[r.segment]}>{t(`${k}.seg.${r.segment}`)}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
        {d && <Pager page={page} total={d.total} limit={d.limit} onPage={setPage} />}
      </Card>
    </div>
  );
}
