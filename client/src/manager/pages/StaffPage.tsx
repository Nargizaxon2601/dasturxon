import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clock, Coins, Search, Star, Trophy, Users } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { inputCls, Pill, Select } from "../../admin/components/Controls";
import { fmtNum } from "../../lib/format";
import { managerApi, type StaffRow } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { MTopbar, Stat } from "../ui";

export default function StaffPage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const k = "manager.staff";
  useEffect(() => { managerApi.staff().then((r) => setRows(r.rows)).catch(() => showToast(t("manager.common.error"))); }, [day, showToast, t]);
  const list = rows.filter((r) => (role === "all" || r.role === role) && r.name.toLowerCase().includes(q.toLowerCase()));
  const top = [...rows].sort((a, b) => b.today.sales - a.today.sales)[0];
  const roles = [...new Map(rows.map((r) => [r.role, r.position])).entries()];
  const cur = t("admin.currency");

  return (
    <div className="space-y-4">
      <MTopbar icon={<Users />} title={t("manager.menu.staff")} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-4 gap-3">
        <Stat label={t(`${k}.count`)} value={String(rows.length)} unit={t("manager.people")} Icon={Users} tone="green" />
        <Stat label={t(`${k}.onShift`)} value={String(rows.filter((r) => r.shift).length)} unit={t("manager.people")} Icon={Clock} tone="blue" />
        <Stat label={t("manager.cards.sales")} value={fmtNum(rows.reduce((a, r) => a + r.today.sales, 0))} unit={cur} Icon={Coins} tone="purple" />
        <Stat label={t(`${k}.topSeller`)} value={top?.today.sales ? top.name : "—"} Icon={Trophy} tone="orange" />
      </div>
      <Card>
        <div className="mb-3 flex gap-2">
          <span className="relative"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("manager.common.search")} className={`${inputCls} w-64 pl-10`} /></span>
          <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-48"><option value="all">{t("manager.common.all")}</option>{roles.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select>
        </div>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">
            <th className="px-2 py-2">{t("manager.col.staff")}</th><th className="px-2 py-2">{t("manager.col.position")}</th><th className="px-2 py-2">{t(`${k}.shift`)}</th>
            <th className="px-2 py-2">{t(`${k}.today`)}</th><th className="px-2 py-2">{t(`${k}.month`)}</th><th className="px-2 py-2">{t(`${k}.rating`)}</th><th className="px-2 py-2">{t("manager.col.status")}</th>
          </tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="px-2 py-2"><span className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-500/15 text-[12px] font-bold text-brand-800">{r.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span><span><b className="block">{r.name}</b><span className="text-[12.5px] text-slate-500">{r.phone}</span></span></span></td>
                <td className="px-2 py-2">{r.position}</td>
                <td className="px-2 py-2">{r.shift ?? <span className="text-slate-400">{t(`${k}.off`)}</span>}</td>
                <td className="px-2 py-2">{r.today.orders ? <>{r.today.orders} {t("manager.pcs")} · <b>{fmtNum(r.today.sales)}</b></> : "—"}</td>
                <td className="px-2 py-2">{r.month.orders ? <>{fmtNum(r.month.orders)} {t("manager.pcs")} · <b>{fmtNum(r.month.sales)}</b></> : "—"}</td>
                <td className="px-2 py-2">{r.rating ? <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-accent-500 text-accent-500" />{r.rating}</span> : "—"}</td>
                <td className="px-2 py-2"><Pill tone={r.status === "active" ? "green" : r.status === "blocked" ? "red" : "slate"} dot>{t(`${k}.${r.status}`)}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
