import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ClipboardList, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { Card } from "../../admin/components/Card";
import { Modal } from "../../admin/components/Modal";
import { GhostButton, inputCls, PrimaryButton, Select } from "../../admin/components/Controls";
import { catalogApi, type CatalogRefs } from "../../lib/api";
import { fmtNum } from "../../lib/format";
import { managerApi, type OrderStatus, type OrderType, type OrdersData } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { MTopbar, Pager, StatusPill } from "../ui";

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = { new: "preparing", preparing: "ready", ready: "completed", delivering: "completed" };
const FILTERS = ["all", "active", "new", "preparing", "ready", "delivering", "completed", "cancelled"] as const;

export default function OrdersPage() {
  const { t } = useTranslation();
  const { day, reload, showToast } = useManager();
  const [sp, setSp] = useSearchParams();
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<OrdersData | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const k = "manager";
  const cur = t("admin.currency");
  const load = useCallback(() => managerApi.orders({ day, status, type, q, page }).then(setD).catch(() => showToast(t(`${k}.common.error`))), [day, status, type, q, page, showToast, t]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [day, status, type, q]);

  const setSt = async (id: number, s: OrderStatus) => {
    try { await managerApi.setOrderStatus(id, s); await Promise.all([load(), reload()]); showToast(t(`${k}.common.saved`)); } catch { showToast(t(`${k}.common.error`)); }
  };
  const all = Object.values(d?.counts ?? {}).reduce((a, b) => a + (b ?? 0), 0);
  const active = (["new", "preparing", "ready", "delivering"] as const).reduce((a, s) => a + (d?.counts[s] ?? 0), 0);

  return (
    <div className="space-y-4">
      <MTopbar icon={<ClipboardList />} title={t(`${k}.menu.orders`)} subtitle={t(`${k}.orders.subtitle`)} />
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setStatus(f)} className={`rounded-xl px-3.5 py-2 text-[14px] font-medium ring-1 ${status === f ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200 hover:bg-slate-50"}`}>
            {f === "all" ? t(`${k}.common.all`) : t(`${k}.status.${f}`)} <span className="opacity-70">({f === "all" ? all : f === "active" ? active : d?.counts[f] ?? 0})</span>
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <Select value={type} onChange={(e) => setType(e.target.value)} className="w-40">
            <option value="all">{t(`${k}.common.all`)}</option>
            {(["dine_in", "takeaway", "delivery"] as const).map((x) => <option key={x} value={x}>{t(`${k}.type.${x}`)}</option>)}
          </Select>
          <span className="relative"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(`${k}.orders.search`)} className={`${inputCls} w-52 pl-10`} /></span>
          <PrimaryButton className="h-10" onClick={() => setSp({ new: "1" })}><Plus className="h-5 w-5" />{t(`${k}.quick.newOrder`)}</PrimaryButton>
        </div>
      </div>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">{["no", "time", "type", "table", "order", "guests", "staff", "sum", "status", "actions"].map((c) => <th key={c} className="px-2 py-2 font-semibold">{t(`${k}.col.${c}`)}</th>)}</tr></thead>
          <tbody>
            {d?.rows.length === 0 && <tr><td colSpan={10} className="py-8 text-center text-slate-500">{t(`${k}.common.empty`)}</td></tr>}
            {d?.rows.map((o) => (
              <tr key={o.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                <td className="px-2 py-2 font-semibold"><button onClick={() => setOpen(o.id)} className="hover:underline">#{o.id}</button></td>
                <td className="px-2 py-2">{o.time}</td>
                <td className="px-2 py-2">{t(`${k}.type.${o.type}`)}</td>
                <td className="px-2 py-2">{o.table ?? "—"}</td>
                <td className="max-w-[260px] truncate px-2 py-2">{o.items.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}`).join(", ") || "—"}</td>
                <td className="px-2 py-2">{o.guests ?? "—"}</td>
                <td className="px-2 py-2">{o.staff ?? "—"}</td>
                <td className="px-2 py-2 font-semibold whitespace-nowrap">{fmtNum(o.total)} {cur}</td>
                <td className="px-2 py-2"><StatusPill s={o.status} /></td>
                <td className="px-2 py-2">
                  <span className="flex gap-1">
                    {NEXT[o.status] && <button title={t(`${k}.orders.next`)} onClick={() => setSt(o.id, o.type === "delivery" && o.status === "ready" ? "delivering" : NEXT[o.status]!)} className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-500/10"><ArrowRight className="h-4.5 w-4.5" /></button>}
                    {!["completed", "cancelled"].includes(o.status) && <button title={t(`${k}.orders.cancel`)} onClick={() => setSt(o.id, "cancelled")} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"><X className="h-4.5 w-4.5" /></button>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {d && <Pager page={page} total={d.total} limit={d.limit} onPage={setPage} />}
      </Card>
      {open && d && (() => {
        const o = d.rows.find((x) => x.id === open)!;
        return (
          <Modal title={`#${o.id} · ${t(`${k}.type.${o.type}`)}`} onClose={() => setOpen(null)}>
            <div className="mb-3 flex items-center gap-3 text-[14px]"><StatusPill s={o.status} /><span>{o.time}</span>{o.table && <span>{t(`${k}.col.table`)}: {o.table}</span>}<span>{o.staff}</span></div>
            <table className="w-full text-[14px]"><tbody>
              {o.items.map((i, n) => <tr key={n} className="border-b border-slate-100"><td className="py-1.5">{i.name}</td><td className="py-1.5 text-center">×{i.qty}</td><td className="py-1.5 text-right">{fmtNum(i.qty * i.price)} {cur}</td></tr>)}
              <tr><td className="pt-2 font-bold" colSpan={2}>{t(`${k}.common.total`)}</td><td className="pt-2 text-right font-bold">{fmtNum(o.total)} {cur}</td></tr>
            </tbody></table>
          </Modal>
        );
      })()}
      {sp.get("new") && <NewOrder onClose={() => setSp({})} onDone={async () => { setSp({}); await Promise.all([load(), reload()]); showToast(t(`${k}.orders.created`)); }} />}
    </div>
  );
}

function NewOrder({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { dash, showToast } = useManager();
  const [refs, setRefs] = useState<CatalogRefs | null>(null);
  const [type, setType] = useState<OrderType>("dine_in");
  const [table, setTable] = useState<number | null>(null);
  const [guests, setGuests] = useState(2);
  const [note, setNote] = useState("");
  const [items, setItems] = useState<{ dishId: number; qty: number }[]>([]);
  const [pick, setPick] = useState("");
  const k = "manager";
  useEffect(() => { catalogApi.refs().then(setRefs).catch(() => {}); }, []);
  const dish = (id: number) => refs?.dishes.find((x) => x.id === id);
  const total = items.reduce((a, i) => a + i.qty * (dish(i.dishId)?.price ?? 0), 0);
  const add = (id: number) => setItems((xs) => (xs.some((x) => x.dishId === id) ? xs.map((x) => (x.dishId === id ? { ...x, qty: x.qty + 1 } : x)) : [...xs, { dishId: id, qty: 1 }]));
  const submit = async () => {
    if (!items.length) return showToast(t(`${k}.common.invalid`));
    try { await managerApi.createOrder({ type, table: type === "dine_in" ? table : null, guests, note: note || undefined, items }); onDone(); } catch { showToast(t(`${k}.common.error`)); }
  };
  return (
    <Modal title={t(`${k}.orders.newTitle`)} onClose={onClose} width="max-w-2xl">
      <div className="grid grid-cols-3 gap-3">
        <label className="text-[14px]">{t(`${k}.col.type`)}<Select value={type} onChange={(e) => setType(e.target.value as OrderType)} className="mt-1 w-full">{(["dine_in", "takeaway", "delivery"] as const).map((x) => <option key={x} value={x}>{t(`${k}.type.${x}`)}</option>)}</Select></label>
        <label className="text-[14px]">{t(`${k}.col.table`)}<Select disabled={type !== "dine_in"} value={table ?? ""} onChange={(e) => setTable(e.target.value ? Number(e.target.value) : null)} className="mt-1 w-full"><option value="">—</option>{dash?.tables.filter((x) => x.status !== "busy").map((x) => <option key={x.id} value={x.number}>{x.number} · {x.hall}</option>)}</Select></label>
        <label className="text-[14px]">{t(`${k}.col.guests`)}<input type="number" min={1} max={50} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))} className={`${inputCls} mt-1`} /></label>
      </div>
      <div className="mt-3 flex gap-2">
        <Select value={pick} onChange={(e) => setPick(e.target.value)} className="flex-1"><option value="">{t(`${k}.orders.dish`)}…</option>{refs?.dishes.map((x) => <option key={x.id} value={x.id}>{x.name} — {fmtNum(x.price)}</option>)}</Select>
        <GhostButton onClick={() => pick && add(Number(pick))}><Plus className="h-4 w-4" />{t(`${k}.orders.addItem`)}</GhostButton>
      </div>
      <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto">
        {items.map((i) => (
          <li key={i.dishId} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[14px]">
            <span className="flex-1 font-medium">{dish(i.dishId)?.name}</span>
            <button onClick={() => setItems((xs) => xs.map((x) => (x.dishId === i.dishId ? { ...x, qty: Math.max(1, x.qty - 1) } : x)))} className="rounded-lg p-1 hover:bg-white"><Minus className="h-4 w-4" /></button>
            <b className="w-6 text-center">{i.qty}</b>
            <button onClick={() => add(i.dishId)} className="rounded-lg p-1 hover:bg-white"><Plus className="h-4 w-4" /></button>
            <span className="w-28 text-right">{fmtNum(i.qty * (dish(i.dishId)?.price ?? 0))}</span>
            <button onClick={() => setItems((xs) => xs.filter((x) => x.dishId !== i.dishId))} className="rounded-lg p-1 text-red-600 hover:bg-white"><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
      </ul>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(`${k}.orders.note`)} className={`${inputCls} mt-3`} />
      <div className="mt-4 flex items-center justify-between">
        <b className="text-[18px]">{t(`${k}.common.total`)}: {fmtNum(total)} {t("admin.currency")}</b>
        <div className="flex gap-2"><GhostButton onClick={onClose}>{t(`${k}.common.cancel`)}</GhostButton><PrimaryButton onClick={submit}>{t(`${k}.common.save`)}</PrimaryButton></div>
      </div>
    </Modal>
  );
}
