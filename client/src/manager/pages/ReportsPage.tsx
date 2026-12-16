import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Boxes, ClipboardList, Download, FileSpreadsheet, ReceiptText, Users, Utensils } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { inputCls, PrimaryButton } from "../../admin/components/Controls";
import { ApiError } from "../../lib/api";
import { managerApi } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { addDays, MTopbar } from "../ui";

const KINDS = [["sales", FileSpreadsheet], ["orders", ClipboardList], ["dishes", Utensils], ["stock", Boxes], ["staff", Users]] as const;

export default function ReportsPage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const [from, setFrom] = useState(addDays(day, -29));
  const [to, setTo] = useState(day);
  const [busy, setBusy] = useState<string | null>(null);
  const k = "manager.reports";
  const get = async (kind: string) => {
    setBusy(kind);
    try { await managerApi.report(kind, from, to); } catch (e) { showToast(e instanceof ApiError && e.code === "DEMO" ? t("manager.common.demo") : e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("manager.common.error")); }
    setBusy(null);
  };
  return (
    <div className="space-y-4">
      <MTopbar icon={<ReceiptText />} title={t("manager.menu.reports")} subtitle={t(`${k}.subtitle`)} date={false} />
      <Card className="flex items-center gap-3">
        <span className="font-semibold">{t("manager.common.period")}:</span>
        <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} w-44`} aria-label={t("manager.common.from")} />
        <span>—</span>
        <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={`${inputCls} w-44`} aria-label={t("manager.common.to")} />
      </Card>
      <div className="grid grid-cols-3 gap-4">
        {KINDS.map(([kind, Icon]) => (
          <Card key={kind} className="flex flex-col">
            <div className="flex items-start gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-500/12 text-brand-600"><Icon className="h-7 w-7" /></span>
              <div><h3 className="text-[17px] font-bold">{t(`${k}.k.${kind}`)}</h3><p className="mt-1 text-[14px] text-slate-600">{t(`${k}.d.${kind}`)}</p></div>
            </div>
            <PrimaryButton className="mt-4 self-end" disabled={busy === kind} onClick={() => get(kind)}><Download className="h-5 w-5" />{t(`${k}.download`)} (CSV)</PrimaryButton>
          </Card>
        ))}
      </div>
    </div>
  );
}
