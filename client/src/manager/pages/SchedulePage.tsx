import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { Modal } from "../../admin/components/Modal";
import { GhostButton, inputCls, PrimaryButton } from "../../admin/components/Controls";
import { fmtDayShort } from "../../lib/format";
import { managerApi, type ShiftsData } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { addDays, dayStr, MTopbar } from "../ui";

const hrs = (s: string) => { const [a, b] = s.split("–").map((x) => Number(x.slice(0, 2)) + Number(x.slice(3)) / 60); return b > a ? b - a : 0; };

export default function SchedulePage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const [base, setBase] = useState(day);
  const [d, setD] = useState<ShiftsData | null>(null);
  const [edit, setEdit] = useState<{ userId: number; name: string; day: string; start: string; end: string } | null>(null);
  const k = "manager.schedule";
  const load = useCallback(() => managerApi.shifts(base).then(setD).catch(() => showToast(t("manager.common.error"))), [base, showToast, t]);
  useEffect(() => { load(); }, [load]);
  const save = async (off: boolean) => {
    if (!edit) return;
    try { await managerApi.setShift({ userId: edit.userId, day: edit.day, start: off ? null : edit.start, end: off ? null : edit.end }); setEdit(null); await load(); showToast(t("manager.common.saved")); } catch { showToast(t("manager.common.invalid")); }
  };
  const today = dayStr(new Date());
  const week = t(`${k}.week`, { returnObjects: true }) as string[];

  return (
    <div className="space-y-4">
      <MTopbar icon={<CalendarClock />} title={t("manager.menu.schedule")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="flex items-center gap-2">
        <GhostButton onClick={() => setBase(addDays(base, -7))}><ChevronLeft className="h-4 w-4" />{t(`${k}.prev`)}</GhostButton>
        <b className="px-3 text-[16px]">{d && `${fmtDayShort(d.days[0])} — ${fmtDayShort(d.days[6])}`}</b>
        <GhostButton onClick={() => setBase(addDays(base, 7))}>{t(`${k}.next`)}<ChevronRight className="h-4 w-4" /></GhostButton>
      </div>
      <Card>
        <table className="w-full table-fixed text-[13.5px]">
          <thead><tr className="bg-slate-50">
            <th className="w-[230px] px-2 py-2 text-left">{t("manager.col.staff")}</th>
            {d?.days.map((x, i) => <th key={x} className={`px-1 py-2 ${x === today ? "text-brand-700" : ""}`}>{week[i]}<div className="text-[12px] font-normal">{fmtDayShort(x)}</div></th>)}
            <th className="w-16 px-1 py-2">{t(`${k}.hours`)}</th>
          </tr></thead>
          <tbody>
            {d?.rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="px-2 py-1.5"><b className="block truncate">{r.name}</b><span className="text-[12px] text-slate-500">{r.position}</span></td>
                {d.days.map((x) => {
                  const s = r.shifts[x];
                  return (
                    <td key={x} className="p-1">
                      <button onClick={() => setEdit({ userId: r.id, name: r.name, day: x, start: s?.slice(0, 5) ?? "09:00", end: s?.slice(6) ?? "18:00" })}
                        className={`h-9 w-full rounded-lg text-[12.5px] ${s ? "bg-brand-500/12 font-medium text-brand-800 hover:bg-brand-500/20" : "bg-slate-50 text-slate-400 hover:bg-slate-100"}`}>
                        {s ?? t("manager.staff.off")}
                      </button>
                    </td>
                  );
                })}
                <td className="text-center font-semibold">{Math.round(Object.values(r.shifts).reduce((a, s) => a + hrs(s), 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {edit && (
        <Modal title={`${t(`${k}.edit`)}: ${edit.name}, ${fmtDayShort(edit.day)}`} onClose={() => setEdit(null)} width="max-w-md">
          <div className="grid grid-cols-2 gap-3 text-[14px]">
            <label>{t(`${k}.start`)}<input type="time" value={edit.start} onChange={(e) => setEdit({ ...edit, start: e.target.value })} className={`${inputCls} mt-1`} /></label>
            <label>{t(`${k}.end`)}<input type="time" value={edit.end} onChange={(e) => setEdit({ ...edit, end: e.target.value })} className={`${inputCls} mt-1`} /></label>
          </div>
          <div className="mt-4 flex justify-between gap-2"><GhostButton onClick={() => save(true)}>{t(`${k}.dayOff`)}</GhostButton><PrimaryButton onClick={() => save(false)}>{t("manager.common.save")}</PrimaryButton></div>
        </Modal>
      )}
    </div>
  );
}
