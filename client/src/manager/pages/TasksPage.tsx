import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ListChecks, Plus, Square, CheckSquare2, Trash2 } from "lucide-react";
import { Card, CardTitle } from "../../admin/components/Card";
import { Modal } from "../../admin/components/Modal";
import { GhostButton, inputCls, Pill, PrimaryButton, Select } from "../../admin/components/Controls";
import { managerApi, type Task } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { dayStr, dmy, MTopbar } from "../ui";

export default function TasksPage() {
  const { t } = useTranslation();
  const { reload, showToast } = useManager();
  const [d, setD] = useState<{ rows: Task[]; staff: { id: number; name: string }[] } | null>(null);
  const [form, setForm] = useState<{ title: string; due: string; priority: Task["priority"]; assigneeId: number | null } | null>(null);
  const k = "manager.tasks";
  const today = dayStr(new Date());
  const load = useCallback(() => managerApi.tasks().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn: () => Promise<unknown>) => { try { await fn(); setForm(null); await Promise.all([load(), reload()]); } catch { showToast(t("manager.common.invalid")); } };
  const P = { low: "slate", normal: "blue", high: "red" } as const;
  const col = (title: string, rows: Task[]) => (
    <Card>
      <CardTitle extra={`(${rows.length})`}>{title}</CardTitle>
      <ul className="space-y-2">
        {rows.length === 0 && <li className="text-[14px] text-slate-500">{t("manager.common.empty")}</li>}
        {rows.map((x) => (
          <li key={x.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-slate-200">
            <button onClick={() => run(() => managerApi.updateTask(x.id, { done: !x.done }))} aria-label="done">{x.done ? <CheckSquare2 className="h-5 w-5 fill-brand-600 text-white" /> : <Square className="h-5 w-5 text-slate-400" />}</button>
            <div className="min-w-0 flex-1 text-[14px]">
              <div className={x.done ? "text-slate-500 line-through" : "font-medium"}>{x.title}</div>
              <div className="text-[12.5px] text-slate-600">{dmy(x.due)} · {x.assignee ?? t(`${k}.nobody`)}</div>
            </div>
            {!x.done && x.due < today && <Pill tone="red">{t(`${k}.overdue`)}</Pill>}
            <Pill tone={P[x.priority]}>{t(`${k}.p.${x.priority}`)}</Pill>
            <button onClick={() => run(() => managerApi.deleteTask(x.id))} className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="delete"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
    </Card>
  );
  return (
    <div className="space-y-4">
      <MTopbar icon={<ListChecks />} title={t("manager.menu.tasks")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="flex justify-end"><PrimaryButton onClick={() => setForm({ title: "", due: today, priority: "normal", assigneeId: null })}><Plus className="h-5 w-5" />{t(`${k}.newTask`)}</PrimaryButton></div>
      <div className="grid grid-cols-2 gap-4">
        {col(t(`${k}.open`), d?.rows.filter((x) => !x.done) ?? [])}
        {col(t(`${k}.done`), d?.rows.filter((x) => x.done) ?? [])}
      </div>
      {form && (
        <Modal title={t(`${k}.newTask`)} onClose={() => setForm(null)} width="max-w-md">
          <div className="space-y-3 text-[14px]">
            <label className="block">{t(`${k}.title`)}<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={`${inputCls} mt-1`} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">{t(`${k}.due`)}<input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className={`${inputCls} mt-1`} /></label>
              <label className="block">{t(`${k}.priority`)}<Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task["priority"] })} className="mt-1 w-full">{(["low", "normal", "high"] as const).map((p) => <option key={p} value={p}>{t(`${k}.p.${p}`)}</option>)}</Select></label>
            </div>
            <label className="block">{t(`${k}.assignee`)}<Select value={form.assigneeId ?? ""} onChange={(e) => setForm({ ...form, assigneeId: e.target.value ? Number(e.target.value) : null })} className="mt-1 w-full"><option value="">{t(`${k}.nobody`)}</option>{d?.staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><GhostButton onClick={() => setForm(null)}>{t("manager.common.cancel")}</GhostButton><PrimaryButton onClick={() => run(() => managerApi.addTask(form))}>{t("manager.common.save")}</PrimaryButton></div>
        </Modal>
      )}
    </div>
  );
}
