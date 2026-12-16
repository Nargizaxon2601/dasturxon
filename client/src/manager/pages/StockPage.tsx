import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, ArrowDownToLine, Boxes, Coins, PackageX, Search, ArrowUpFromLine } from "lucide-react";
import { Card, CardTitle } from "../../admin/components/Card";
import { Modal } from "../../admin/components/Modal";
import { GhostButton, inputCls, Pill, PrimaryButton, Select } from "../../admin/components/Controls";
import { fmtDateTime, fmtNum } from "../../lib/format";
import { managerApi, type StockData, type StockItem } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { MTopbar, Stat } from "../ui";

export default function StockPage() {
  const { t } = useTranslation();
  const { reload, showToast } = useManager();
  const [d, setD] = useState<StockData | null>(null);
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [move, setMove] = useState<{ type: "in" | "writeoff"; productId: number; qty: number; note: string } | null>(null);
  const [minFor, setMinFor] = useState<StockItem | null>(null);
  const k = "manager.stock";
  const load = useCallback(() => managerApi.stock().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); setMove(null); setMinFor(null); await Promise.all([load(), reload()]); showToast(t("manager.common.saved")); } catch { showToast(t("manager.common.invalid")); }
  };
  const rows = (d?.items ?? []).filter((i) => (!onlyLow || i.qty < i.min) && i.name.toLowerCase().includes(q.toLowerCase()));
  const cur = t("admin.currency");

  return (
    <div className="space-y-4">
      <MTopbar icon={<Boxes />} title={t("manager.menu.stock")} subtitle={t(`${k}.subtitle`)} date={false} />
      <div className="grid grid-cols-4 gap-3">
        <Stat label={t(`${k}.products`)} value={fmtNum(d?.stats.products ?? 0)} unit={t("manager.pcs")} Icon={Boxes} tone="green" />
        <Stat label={t(`${k}.low`)} value={fmtNum(d?.stats.low ?? 0)} unit={t("manager.pcs")} Icon={AlertTriangle} tone="orange" />
        <Stat label={t(`${k}.out`)} value={fmtNum(d?.stats.out ?? 0)} unit={t("manager.pcs")} Icon={PackageX} tone="red" />
        <Stat label={t(`${k}.value`)} value={fmtNum(d?.stats.value ?? 0)} unit={cur} Icon={Coins} tone="blue" />
      </div>
      <div className="grid grid-cols-[1.7fr_1fr] gap-4">
        <Card>
          <div className="mb-3 flex items-center gap-2">
            <span className="relative"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("manager.common.search")} className={`${inputCls} w-60 pl-10`} /></span>
            <label className="flex items-center gap-2 text-[14px]"><input type="checkbox" checked={onlyLow} onChange={(e) => setOnlyLow(e.target.checked)} className="h-4 w-4 accent-brand-600" />{t(`${k}.onlyLow`)}</label>
            <div className="ml-auto flex gap-2">
              <GhostButton onClick={() => setMove({ type: "writeoff", productId: d?.items[0]?.id ?? 0, qty: 1, note: "" })}><ArrowUpFromLine className="h-4 w-4" />{t(`${k}.writeoff`)}</GhostButton>
              <PrimaryButton className="h-10" onClick={() => setMove({ type: "in", productId: d?.items[0]?.id ?? 0, qty: 1, note: "" })}><ArrowDownToLine className="h-5 w-5" />{t(`${k}.in`)}</PrimaryButton>
            </div>
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            <table className="w-full text-[14px]">
              <thead className="sticky top-0 bg-slate-50"><tr className="text-left">{["product", "qty", "min", "perDay", "daysLeft", "value"].map((c) => <th key={c} className="px-2 py-2 font-semibold">{t(`${k}.${c}`)}</th>)}<th className="px-2 py-2 font-semibold">{t("manager.col.status")}</th></tr></thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="border-b border-slate-100">
                    <td className="px-2 py-2 font-medium">{i.name}</td>
                    <td className="px-2 py-2">{i.qty} {i.unit}</td>
                    <td className="px-2 py-2"><button onClick={() => setMinFor(i)} className="underline decoration-dotted">{i.min} {i.unit}</button></td>
                    <td className="px-2 py-2">{i.perDay ? `${i.perDay} ${i.unit}` : "—"}</td>
                    <td className="px-2 py-2">{i.perDay ? t(`${k}.days`, { d: Math.floor(i.qty / i.perDay) }) : "—"}</td>
                    <td className="px-2 py-2">{fmtNum(i.value)}</td>
                    <td className="px-2 py-2">{i.qty <= 0 ? <Pill tone="red">{t(`${k}.outS`)}</Pill> : i.qty < i.min ? <Pill tone="orange">{t(`${k}.lowS`)}</Pill> : <Pill tone="green">{t(`${k}.ok`)}</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <CardTitle>{t(`${k}.moves`)}</CardTitle>
          <ul className="max-h-[600px] space-y-2 overflow-y-auto">
            {d?.moves.map((m) => (
              <li key={m.id} className="flex items-start gap-3 rounded-xl px-3 py-2 ring-1 ring-slate-100">
                <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${m.type === "in" ? "bg-brand-500/12 text-brand-700" : "bg-red-500/10 text-red-600"}`}>{m.type === "in" ? <ArrowDownToLine className="h-4 w-4" /> : <ArrowUpFromLine className="h-4 w-4" />}</span>
                <div className="min-w-0 flex-1 text-[14px]">
                  <div><b>{m.name}</b> {m.type === "in" ? "+" : "−"}{m.qty} {m.unit}</div>
                  <div className="text-[12.5px] text-slate-600">{fmtDateTime(m.at)} · {m.note ?? t(`${k}.${m.type === "in" ? "in" : "writeoff"}`)}{m.user ? ` · ${m.user}` : ""}</div>
                </div>
                <span className="text-[13px] whitespace-nowrap">{fmtNum(m.cost)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      {move && (
        <Modal title={t(`${k}.${move.type}`)} onClose={() => setMove(null)} width="max-w-md">
          <div className="space-y-3 text-[14px]">
            <label className="block">{t(`${k}.product`)}<Select value={move.productId} onChange={(e) => setMove({ ...move, productId: Number(e.target.value) })} className="mt-1 w-full">{d?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.qty} {i.unit})</option>)}</Select></label>
            <label className="block">{t(`${k}.qty`)}<input type="number" min={0} step="0.1" value={move.qty} onChange={(e) => setMove({ ...move, qty: Number(e.target.value) })} className={`${inputCls} mt-1`} /></label>
            <label className="block">{t(`${k}.note`)}<input value={move.note} onChange={(e) => setMove({ ...move, note: e.target.value })} className={`${inputCls} mt-1`} /></label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><GhostButton onClick={() => setMove(null)}>{t("manager.common.cancel")}</GhostButton><PrimaryButton onClick={() => run(() => managerApi.stockMove({ productId: move.productId, type: move.type, qty: move.qty, note: move.note || undefined }))}>{t("manager.common.save")}</PrimaryButton></div>
        </Modal>
      )}
      {minFor && (
        <Modal title={`${minFor.name}: ${t(`${k}.min`)}`} onClose={() => setMinFor(null)} width="max-w-sm">
          <input type="number" min={0} step="0.1" defaultValue={minFor.min} id="minq" className={inputCls} />
          <div className="mt-4 flex justify-end gap-2"><GhostButton onClick={() => setMinFor(null)}>{t("manager.common.cancel")}</GhostButton><PrimaryButton onClick={() => run(() => managerApi.setMin(minFor.id, Number((document.getElementById("minq") as HTMLInputElement).value)))}>{t("manager.common.save")}</PrimaryButton></div>
        </Modal>
      )}
    </div>
  );
}
