import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Armchair, CalendarPlus, Plus, Trash2 } from "lucide-react";
import { Card, CardTitle } from "../../admin/components/Card";
import { Modal } from "../../admin/components/Modal";
import { GhostButton, inputCls, Pill, PrimaryButton, Select } from "../../admin/components/Controls";
import { ApiError } from "../../lib/api";
import { managerApi, type Reservation, type TableInfo } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { dmy, MTopbar } from "../ui";
import { TableTile } from "./DashboardPage";

export default function TablesPage() {
  const { t } = useTranslation();
  const { day, reload, showToast } = useManager();
  const [sp, setSp] = useSearchParams();
  const [data, setData] = useState<{ tables: TableInfo[]; reservations: Reservation[] } | null>(null);
  const [sel, setSel] = useState<TableInfo | null>(null);
  const [addT, setAddT] = useState<{ number: number; hall: string; seats: number } | null>(null);
  const [res, setRes] = useState({ name: "", phone: "", guests: 2, at: `${day} 19:00`, tableId: null as number | null });
  const k = "manager";
  const load = useCallback(() => managerApi.tables(day).then(setData).catch(() => showToast(t(`${k}.common.error`))), [day, showToast, t]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn: () => Promise<unknown>, after?: () => void) => {
    try { await fn(); after?.(); await Promise.all([load(), reload()]); showToast(t(`${k}.common.saved`)); }
    catch (e) { showToast(e instanceof ApiError && e.code === "TABLE_EXISTS" ? t(`${k}.tables.exists`) : e instanceof ApiError && e.code === "VALIDATION" ? t(`${k}.common.invalid`) : t(`${k}.common.error`)); }
  };
  const halls = [...new Set(data?.tables.map((x) => x.hall) ?? [])];
  const cnt = (s: string) => data?.tables.filter((x) => x.status === s).length ?? 0;
  const RES_TONE = { booked: "purple", seated: "green", cancelled: "red" } as const;

  return (
    <div className="space-y-4">
      <MTopbar icon={<Armchair />} title={t(`${k}.menu.tables`)} subtitle={t(`${k}.tables.subtitle`)} />
      <div className="flex items-center gap-3">
        {(["free", "busy", "reserved"] as const).map((s) => <Pill key={s} tone={s === "free" ? "green" : s === "busy" ? "red" : "purple"} dot>{t(`${k}.table.${s}`)}: {cnt(s)}</Pill>)}
        <div className="ml-auto flex gap-2">
          <GhostButton onClick={() => setAddT({ number: (Math.max(0, ...(data?.tables.map((x) => x.number) ?? [0])) + 1), hall: halls[0] ?? "Asosiy zal", seats: 4 })}><Plus className="h-4 w-4" />{t(`${k}.tables.addTable`)}</GhostButton>
          <PrimaryButton className="h-10" onClick={() => setSp({ res: "1" })}><CalendarPlus className="h-5 w-5" />{t(`${k}.tables.newRes`)}</PrimaryButton>
        </div>
      </div>
      <div className="grid grid-cols-[1.6fr_1fr] gap-4">
        <div className="space-y-4">
          {halls.map((h) => (
            <Card key={h}>
              <CardTitle extra={`(${data?.tables.filter((x) => x.hall === h).length})`}>{h}</CardTitle>
              <div className="grid grid-cols-6 gap-2.5">
                {data?.tables.filter((x) => x.hall === h).map((x) => <div key={x.id} className="h-[76px] [&>button]:h-full [&>button]:w-full"><TableTile t={x} onClick={() => setSel(x)} /></div>)}
              </div>
            </Card>
          ))}
        </div>
        <Card>
          <CardTitle>{t(`${k}.tables.reservations`)}</CardTitle>
          <ul className="space-y-2">
            {data?.reservations.length === 0 && <li className="text-slate-500">{t(`${k}.common.empty`)}</li>}
            {data?.reservations.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl px-3 py-2 ring-1 ring-slate-200">
                <div className="min-w-0 flex-1 text-[14px]">
                  <b>{r.name}</b> · {r.guests} {t(`${k}.people`)}
                  <div className="text-[13px] text-slate-600">{dmy(r.at.slice(0, 10))} {r.at.slice(11)} · {r.table ? `${t(`${k}.col.table`)} ${r.table}` : t(`${k}.tables.noTable`)} {r.phone && `· ${r.phone}`}</div>
                </div>
                <Pill tone={RES_TONE[r.status]}>{t(`${k}.tables.resStatus.${r.status}`)}</Pill>
                {r.status === "booked" && <>
                  <button onClick={() => run(() => managerApi.setReservation(r.id, "seated"))} className="rounded-lg px-2 py-1 text-[13px] font-medium text-brand-700 hover:bg-brand-500/10">{t(`${k}.tables.seat`)}</button>
                  <button onClick={() => run(() => managerApi.setReservation(r.id, "cancelled"))} className="rounded-lg px-2 py-1 text-[13px] text-red-600 hover:bg-red-50">✕</button>
                </>}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {sel && (
        <Modal title={`${t(`${k}.col.table`)} ${sel.number} · ${sel.hall}`} onClose={() => setSel(null)} width="max-w-md">
          <p className="mb-3 text-[14px]">{t(`${k}.tables.seats`)}: {sel.seats} · {t(`${k}.table.${sel.status}`)}</p>
          <div className="grid grid-cols-3 gap-2">
            {(["free", "busy", "reserved"] as const).map((s) => (
              <GhostButton key={s} disabled={sel.status === s} onClick={() => run(() => managerApi.updateTable(sel.id, { status: s }), () => setSel(null))}>
                {t(`${k}.tables.${s === "free" ? "setFree" : s === "busy" ? "setBusy" : "setReserved"}`)}
              </GhostButton>
            ))}
          </div>
          <button onClick={() => run(() => managerApi.deleteTable(sel.id), () => setSel(null))} className="mt-4 flex items-center gap-1.5 text-[14px] text-red-600 hover:underline"><Trash2 className="h-4 w-4" />{t(`${k}.common.delete`)}</button>
        </Modal>
      )}
      {addT && (
        <Modal title={t(`${k}.tables.addTable`)} onClose={() => setAddT(null)} width="max-w-md">
          <div className="space-y-3 text-[14px]">
            <label className="block">{t(`${k}.tables.number`)}<input type="number" value={addT.number} onChange={(e) => setAddT({ ...addT, number: Number(e.target.value) })} className={`${inputCls} mt-1`} /></label>
            <label className="block">{t(`${k}.tables.hallName`)}<input list="halls" value={addT.hall} onChange={(e) => setAddT({ ...addT, hall: e.target.value })} className={`${inputCls} mt-1`} /><datalist id="halls">{halls.map((h) => <option key={h} value={h} />)}</datalist></label>
            <label className="block">{t(`${k}.tables.seats`)}<input type="number" value={addT.seats} onChange={(e) => setAddT({ ...addT, seats: Number(e.target.value) })} className={`${inputCls} mt-1`} /></label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><GhostButton onClick={() => setAddT(null)}>{t(`${k}.common.cancel`)}</GhostButton><PrimaryButton onClick={() => run(() => managerApi.addTable(addT), () => setAddT(null))}>{t(`${k}.common.save`)}</PrimaryButton></div>
        </Modal>
      )}
      {sp.get("res") && (
        <Modal title={t(`${k}.tables.newRes`)} onClose={() => setSp({})} width="max-w-md">
          <div className="space-y-3 text-[14px]">
            <label className="block">{t(`${k}.tables.name`)}<input value={res.name} onChange={(e) => setRes({ ...res, name: e.target.value })} className={`${inputCls} mt-1`} /></label>
            <label className="block">{t(`${k}.tables.phone`)}<input value={res.phone} onChange={(e) => setRes({ ...res, phone: e.target.value })} placeholder="+998" className={`${inputCls} mt-1`} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">{t(`${k}.col.guests`)}<input type="number" min={1} value={res.guests} onChange={(e) => setRes({ ...res, guests: Number(e.target.value) })} className={`${inputCls} mt-1`} /></label>
              <label className="block">{t(`${k}.tables.at`)}<input type="datetime-local" value={res.at.replace(" ", "T")} onChange={(e) => setRes({ ...res, at: e.target.value.replace("T", " ") })} className={`${inputCls} mt-1`} /></label>
            </div>
            <label className="block">{t(`${k}.col.table`)}<Select value={res.tableId ?? ""} onChange={(e) => setRes({ ...res, tableId: e.target.value ? Number(e.target.value) : null })} className="mt-1 w-full"><option value="">—</option>{data?.tables.filter((x) => x.status === "free").map((x) => <option key={x.id} value={x.id}>{x.number} · {x.hall} ({x.seats})</option>)}</Select></label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><GhostButton onClick={() => setSp({})}>{t(`${k}.common.cancel`)}</GhostButton>
            <PrimaryButton onClick={() => run(() => managerApi.addReservation({ ...res, phone: res.phone || undefined }), () => { setSp({}); setRes({ ...res, name: "", phone: "" }); })}>{t(`${k}.common.save`)}</PrimaryButton></div>
        </Modal>
      )}
    </div>
  );
}
