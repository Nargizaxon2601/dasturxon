import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertOctagon, Bell, CalendarDays, Info, ShoppingBasket, TriangleAlert } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { fmtDateTime, fmtNum } from "../../lib/format";
import { adminApi } from "../../lib/api";
import { managerApi, type MNotification } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { MTopbar } from "../ui";

const KNOWN = ["low_stock", "reservation", "task_overdue", "new_order", "order_cancelled", "license_expiring"];

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { reload, showToast } = useManager();
  const [rows, setRows] = useState<MNotification[]>([]);
  const [lvl, setLvl] = useState("all");
  const k = "manager.notif";
  useEffect(() => {
    managerApi.notifications().then((r) => setRows(r.rows)).catch(() => showToast(t("manager.common.error")));
    adminApi.readNotifications().then(reload).catch(() => {});
  }, [reload, showToast, t]);
  const list = rows.filter((r) => lvl === "all" || r.level === lvl);
  const icon = (n: MNotification) => n.kind === "low_stock" ? <TriangleAlert className="h-5 w-5" /> : n.kind === "reservation" ? <CalendarDays className="h-5 w-5" /> : n.kind.includes("order") ? <ShoppingBasket className="h-5 w-5" /> : n.level === "critical" ? <AlertOctagon className="h-5 w-5" /> : <Info className="h-5 w-5" />;
  const tone = { critical: "bg-red-500/12 text-red-600", warning: "bg-accent-500/15 text-amber-700", info: "bg-sky-500/12 text-sky-700" };

  return (
    <div className="space-y-4">
      <MTopbar icon={<Bell />} title={t("manager.menu.notifications")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="flex gap-2">
        {(["all", "critical", "warning", "info"] as const).map((l) => (
          <button key={l} onClick={() => setLvl(l)} className={`rounded-xl px-4 py-2 text-[14px] font-medium ring-1 ${lvl === l ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200"}`}>
            {t(`${k}.${l}`)} ({l === "all" ? rows.length : rows.filter((r) => r.level === l).length})
          </button>
        ))}
      </div>
      <Card>
        <ul className="divide-y divide-slate-100">
          {list.length === 0 && <li className="py-6 text-center text-slate-500">{t("manager.common.empty")}</li>}
          {list.map((n, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone[n.level]}`}>{icon(n)}</span>
              <span className="flex-1 text-[15px]">{t(`${k}.${KNOWN.includes(n.kind) ? n.kind : "other"}`, { ...n.params, total: typeof n.params.total === "number" ? fmtNum(n.params.total) : n.params.total })}</span>
              <span className="text-[13px] text-slate-500">{fmtDateTime(n.at)}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
