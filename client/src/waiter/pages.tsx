import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowLeftRight, BarChart3, Bell, BookOpen, CalendarDays, CalendarPlus, Check, CircleCheck, ClipboardList, Coins, ConciergeBell, History, Minus, Pencil, Plus, Receipt as ReceiptIcon,
  Search, Send, Settings, ShoppingBasket, Star, Users, UtensilsCrossed, Clock, Combine, Armchair, Utensils, MessageSquare, Zap,
} from "lucide-react";
import { Card, CardTitle, IconTile } from "../admin/components/Card";
import { inputCls, PrimaryButton, Row, Select, Switch } from "../admin/components/Controls";
import { Modal } from "../admin/components/Modal";
import { ReceiptModal } from "../cashier/Receipt";
import type { Receipt } from "../lib/cashierApi";
import { waiterApi, type WDash, type WMenu, type WOrder, type WTable } from "../lib/waiterApi";
import { fmtMoney, fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { MTopbar, Pager, Stat } from "../manager/ui";

const k = "waiter";
const thc = "px-2 py-1.5 text-left font-semibold text-slate-700";
const tdc = "px-2 py-1.5";
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}, ${s.slice(11, 16)}`;

function useWaiter() {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [d, setD] = useState<WDash | null>(null);
  const load = useCallback(() => waiterApi.dashboard().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => {
    load();
    const id = window.setInterval(load, Math.max(15, Number(localStorage.getItem("waiter.refresh") ?? "30")) * 1000);
    return () => window.clearInterval(id);
  }, [load]);
  return { d, load };
}

function useDur() {
  const { t } = useTranslation();
  return (m: number, short?: boolean) => (m >= 60 ? t(`${k}.${short ? "hmShort" : "hm"}`, { h: Math.floor(m / 60), m: m % 60 }) : t(`${k}.min`, { n: m }));
}

const StPill = ({ s }: { s: string }) => { const { t } = useTranslation(); const c = s === "ready" ? "bg-brand-500/12 text-brand-800" : s === "new" ? "bg-blue-100 text-blue-700" : s === "preparing" ? "bg-amber-100 text-amber-700" : s === "cancelled" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"; return <span className={`inline-block min-w-[110px] rounded-md px-2 py-1 text-center text-[12.5px] font-medium ${c}`}>{t(`${k}.st.${s}`)}</span>; };
const SeeAll = ({ to }: { to: string }) => { const { t } = useTranslation(); return <Link to={to} className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>; };

const TONE = { free: "bg-brand-500/[0.07] ring-brand-500/25 text-brand-800", busy: "bg-red-50 ring-red-200 text-red-700", reserved: "bg-violet-50 ring-violet-200 text-violet-700" };
function TableGrid({ tables, sel, onPick, filter, setFilter, big }: { tables: WTable[]; sel?: number; onPick: (t: WTable) => void; filter: string; setFilter: (s: string) => void; big?: boolean }) {
  const { t } = useTranslation();
  const dur = useDur();
  const n = (s: string) => (s === "all" ? tables.length : tables.filter((x) => x.status === s).length);
  const dot: Record<string, string> = { free: "bg-brand-500", busy: "bg-red-400", reserved: "bg-violet-500" };
  return (
    <>
      <div className="mb-2 flex gap-1.5">{["all", "free", "busy", "reserved"].map((s) => (
        <button key={s} onClick={() => setFilter(s)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-[13px] font-medium ${filter === s ? "bg-brand-700 text-white" : "bg-slate-50 ring-1 ring-slate-200"}`}>{s !== "all" && <span className={`h-2.5 w-2.5 rounded-full ${dot[s]}`} />}{t(`${k}.f.${s}`)} ({n(s)})</button>
      ))}</div>
      <div className={`grid grid-cols-5 ${big ? "gap-3" : "gap-2"}`}>
        {tables.filter((x) => filter === "all" || x.status === filter).map((x) => (
          <button key={x.id} onClick={() => onPick(x)} className={`flex flex-col items-center justify-center rounded-xl ring-1 transition hover:shadow-md ${big ? "h-[120px]" : "h-[98px]"} ${TONE[x.status]} ${sel === x.number ? "!ring-2 !ring-brand-700" : ""}`}>
            <Utensils className="h-5 w-5" />
            <b className="text-[20px] leading-tight text-slate-900">{x.number}</b>
            <span className="text-[13px] font-medium">{t(`${k}.f.${x.status}`)}</span>
            <span className="h-4 text-[11px] whitespace-nowrap">{x.status === "busy" ? `(${dur(x.minutes, true)})` : x.status === "reserved" ? x.reservedFor : big ? t(`${k}.tbl.seats`, { n: x.seats }) : ""}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Taom tanlash oynasi: yangi buyurtma yoki mavjudini tahrirlash */
function DishPicker({ table, order, onClose, onSaved }: { table: number; order: WOrder | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [menu, setMenu] = useState<WMenu | null>(null);
  const [cat, setCat] = useState(0);
  const [s, setS] = useState("");
  const [qty, setQty] = useState<Record<number, number>>(() => Object.fromEntries((order?.items ?? []).map((i) => [i.dishId, i.qty])));
  const [guests, setGuests] = useState(order?.guests ?? 2);
  useEffect(() => { waiterApi.menu().then(setMenu).catch(() => {}); }, []);
  const list = (menu?.dishes ?? []).filter((d) => (!cat || d.categoryId === cat) && (!s || d.name.toLowerCase().includes(s.toLowerCase())));
  const price = new Map((menu?.dishes ?? []).map((d) => [d.id, d.price]));
  const total = Object.entries(qty).reduce((a, [id, q]) => a + q * (price.get(Number(id)) ?? 0), 0);
  const chosen = Object.entries(qty).filter(([, q]) => q > 0).length;
  const set = (id: number, dq: number) => setQty({ ...qty, [id]: Math.max(0, (qty[id] ?? 0) + dq) });
  const save = async () => {
    try {
      if (order) await waiterApi.setItems(order.id, Object.entries(qty).map(([id, q]) => ({ dishId: Number(id), qty: q })));
      else await waiterApi.create(table, guests, Object.entries(qty).filter(([, q]) => q > 0).map(([id, q]) => ({ dishId: Number(id), qty: q })));
      showToast(t(`${k}.picker.saved`)); onSaved(); onClose();
    } catch { showToast(t("manager.common.error")); }
  };
  return (
    <Modal title={t(`${k}.picker.title`, { n: table })} onClose={onClose} width="max-w-4xl">
      <div className="mb-2 flex gap-2">
        <label className="relative flex-1"><Search className="absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={s} onChange={(e) => setS(e.target.value)} placeholder={t(`${k}.picker.search`)} className={`${inputCls} pl-8`} /></label>
        {!order && <label className="flex items-center gap-2 text-[14px]">{t(`${k}.picker.guestsL`)}<input type="number" min={1} max={50} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value)))} className={`${inputCls} !w-20`} /></label>}
      </div>
      <div className="mb-2 flex flex-wrap gap-1.5">{[{ id: 0, name: t(`${k}.picker.all`) }, ...(menu?.categories ?? [])].map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`rounded-lg px-3 py-1 text-[13px] ${cat === c.id ? "bg-brand-700 text-white" : "ring-1 ring-slate-200"}`}>{c.name}</button>)}</div>
      <div className="grid max-h-[50vh] grid-cols-3 gap-2 overflow-y-auto">
        {list.map((d) => (
          <div key={d.id} className={`flex items-center gap-2 rounded-xl p-2 ring-1 ${qty[d.id] ? "ring-brand-500 bg-brand-500/[0.05]" : "ring-slate-200"}`}>
            {d.image ? <img src={d.image} alt="" className="h-11 w-11 rounded-lg object-cover" /> : <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><Utensils className="h-5 w-5" /></span>}
            <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-medium">{d.name}</div><div className="text-[12.5px] text-slate-600">{fmtMoney(d.price)}</div></div>
            <div className="flex items-center gap-1">
              {!!qty[d.id] && <><button onClick={() => set(d.id, -1)} className="rounded-md p-1 ring-1 ring-slate-200"><Minus className="h-3.5 w-3.5" /></button><b className="w-5 text-center text-[14px]">{qty[d.id]}</b></>}
              <button onClick={() => set(d.id, 1)} className="rounded-md bg-brand-700 p-1 text-white"><Plus className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="text-[15px]">{chosen ? <>{chosen} {t(`${k}.pcs`)} · <b>{fmtMoney(total)}</b></> : t(`${k}.picker.empty`)}</span>
        <PrimaryButton onClick={save} disabled={!order && !chosen}>{t(`${k}.picker.save`)}</PrimaryButton>
      </div>
    </Modal>
  );
}

function OrderPanel({ table, onChanged, tall }: { table: number | null; onChanged: () => void; tall?: boolean }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const dur = useDur();
  const [o, setO] = useState<WOrder | null>(null);
  const [pick, setPick] = useState(false);
  const [rc, setRc] = useState<Receipt | null>(null);
  const load = useCallback(() => { if (table) waiterApi.table(table).then((r) => setO(r.order)).catch(() => setO(null)); else setO(null); }, [table]);
  useEffect(() => { load(); }, [load]);
  const bill = async () => { if (!o) return; try { const r = await waiterApi.bill(o.id); setRc(r.receipt); showToast(t(`${k}.billSent`)); onChanged(); } catch { showToast(t("manager.common.error")); } };
  const qty = o?.items.reduce((a, i) => a + i.qty, 0) ?? 0;
  return (
    <Card className="flex flex-col py-3">
      <CardTitle small right={o ? <span className="flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-[13px] text-amber-700"><Clock className="h-4 w-4" />{dur(o.minutes)}</span> : undefined}><Utensils className="mr-2 inline h-5 w-5 text-brand-600" />{table ? t(`${k}.activeOrder`, { n: table }) : t(`${k}.pickTable`)}</CardTitle>
      {!o ? <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-slate-500"><Armchair className="h-10 w-10" />{table ? t(`${k}.noOrder`) : t(`${k}.pickTable`)}{table && <PrimaryButton onClick={() => setPick(true)}><Plus className="h-4 w-4" />{t(`${k}.tbl.open`)}</PrimaryButton>}</div> : <>
        <div className="mb-2 flex gap-2 text-[13px]"><span className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 ring-1 ring-slate-200"><Users className="h-4 w-4" />{t(`${k}.guests`, { n: o.guests })}</span><span className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 ring-1 ring-slate-200"><CalendarDays className="h-4 w-4" />{dt(o.createdAt)}</span>{o.bill && <span className="rounded-lg bg-blue-100 px-2.5 py-1 text-blue-700">{t(`${k}.bil.sent`)}</span>}</div>
        <div className={`${tall ? "max-h-[calc(var(--vh)-420px)]" : "h-[148px]"} overflow-y-auto`}>
          <table className="w-full text-[13.5px]">
            <thead className="sticky top-0 bg-slate-50"><tr><th className={thc}>{t(`${k}.col.dish`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.qty`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.price`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.sum`)}</th></tr></thead>
            <tbody>{o.items.map((i) => <tr key={i.id} className="border-b border-slate-50"><td className={tdc}>{i.name}</td><td className={`${tdc} text-center`}>{i.qty}</td><td className={`${tdc} text-right`}>{fmtNum(i.price)}</td><td className={`${tdc} text-right`}>{fmtNum(i.qty * i.price)}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="my-2 flex items-center rounded-xl bg-brand-500/10 px-4 py-2.5"><b className="flex-1 text-[16px]">{t(`${k}.total`)}</b><b className="w-24 text-[15px]">{qty} {t(`${k}.pcs`)}</b><b className="text-[20px]">{fmtMoney(o.total)}</b></div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setPick(true)} className="flex h-9 items-center justify-center gap-2 rounded-xl text-[14px] font-medium ring-1 ring-slate-200 hover:bg-slate-50"><Plus className="h-4 w-4" />{t(`${k}.addDish`)}</button>
          <button onClick={() => setPick(true)} className="flex h-9 items-center justify-center gap-2 rounded-xl text-[14px] font-medium ring-1 ring-slate-200 hover:bg-slate-50"><Pencil className="h-4 w-4" />{t(`${k}.edit`)}</button>
        </div>
        <button onClick={bill} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 text-[15px] font-semibold text-white hover:bg-brand-800"><ReceiptIcon className="h-5 w-5" />{t(`${k}.openBill`)}</button>
      </>}
      {pick && table && <DishPicker table={table} order={o} onClose={() => setPick(false)} onSaved={() => { load(); onChanged(); }} />}
      {rc && <ReceiptModal r={rc} onClose={() => setRc(null)} />}
    </Card>
  );
}

function CallsList({ d, load, limit }: { d: WDash | null; load: () => void; limit?: number }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const answer = async (id: number) => { try { await waiterApi.answer(id); showToast(t(`${k}.answered`)); load(); } catch { showToast(t("manager.common.error")); } };
  const list = (d?.calls ?? []).slice(0, limit);
  if (!list.length) return <p className="py-2 text-slate-500">{t(`${k}.none`)}</p>;
  return <ul className="divide-y divide-slate-100">{list.map((c) => (
    <li key={c.id} className="flex items-center gap-3 py-2">
      <Utensils className="h-6 w-6 text-brand-700" />
      <div className="flex-1"><b className="text-[15px]">{t(`${k}.col.table`)} {c.table}</b><div className="text-[12.5px] text-slate-600">{t(`${k}.call.${c.kind}`)}</div></div>
      <span className="text-[12.5px] text-slate-600">{t(`${k}.ago`, { n: c.minutes })}</span>
      <button onClick={() => answer(c.id)} className="rounded-lg bg-brand-700 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-brand-800">{t(`${k}.answer`)}</button>
    </li>
  ))}</ul>;
}

function MoveModal({ d, merge, onClose, onDone }: { d: WDash; merge?: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const busy = d.tables.filter((x) => x.status === "busy");
  const targets = merge ? busy : d.tables.filter((x) => x.status !== "busy");
  const [from, setFrom] = useState(busy[0]?.number ?? 0);
  const [to, setTo] = useState(0);
  const go = async () => { try { await waiterApi.move(from, to, merge); showToast(t(`${k}.mv.done`)); onDone(); onClose(); } catch { showToast(t(merge ? `${k}.mv.mergeHint` : `${k}.mv.busy`)); } };
  return (
    <Modal title={t(`${k}.q.${merge ? "merge" : "move"}`)} onClose={onClose} width="max-w-md">
      <Row label={t(`${k}.mv.from`)}><Select value={from} onChange={(e) => setFrom(Number(e.target.value))}>{busy.map((x) => <option key={x.id} value={x.number}>{t(`${k}.col.table`)} {x.number}</option>)}</Select></Row>
      <Row label={t(`${k}.mv.to`)}><Select value={to} onChange={(e) => setTo(Number(e.target.value))}><option value={0}>—</option>{targets.filter((x) => x.number !== from).map((x) => <option key={x.id} value={x.number}>{t(`${k}.col.table`)} {x.number} ({t(`${k}.f.${x.status}`)})</option>)}</Select></Row>
      {merge && <p className="text-[13px] text-slate-500">{t(`${k}.mv.mergeHint`)}</p>}
      <div className="mt-4 flex justify-end"><PrimaryButton onClick={go} disabled={!from || !to}>{t(`${k}.picker.save`)}</PrimaryButton></div>
    </Modal>
  );
}

function ReserveModal({ d, onClose, onDone }: { d: WDash; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" });
  const [f, setF] = useState({ name: "", phone: "", guests: "2", date: today, time: "19:00", table: String(d.tables.find((x) => x.status === "free")?.number ?? 1) });
  const save = async () => { try { await waiterApi.reserve({ name: f.name, phone: f.phone || undefined, guests: Number(f.guests), at: `${f.date} ${f.time}`, table: Number(f.table) }); showToast(t(`${k}.rsv.saved`)); onDone(); onClose(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Modal title={t(`${k}.q.reserve`)} onClose={onClose} width="max-w-md">
      <Row label={t(`${k}.rsv.name`)}><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} /></Row>
      <Row label={t(`${k}.rsv.phone`)}><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} className={inputCls} /></Row>
      <Row label={t(`${k}.col.guests`)}><input type="number" min={1} value={f.guests} onChange={(e) => setF({ ...f, guests: e.target.value })} className={inputCls} /></Row>
      <Row label={t(`${k}.rsv.date`)}><input type="date" min={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={inputCls} /></Row>
      <Row label={t(`${k}.rsv.time`)}><input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} className={inputCls} /></Row>
      <Row label={t(`${k}.rsv.table`)}><Select value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })}>{d.tables.map((x) => <option key={x.id} value={x.number}>{x.number} ({t(`${k}.f.${x.status}`)})</option>)}</Select></Row>
      <div className="mt-4 flex justify-end"><PrimaryButton onClick={save} disabled={f.name.trim().length < 2}>{t(`${k}.picker.save`)}</PrimaryButton></div>
    </Modal>
  );
}

export function WaiterDashboard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { d, load } = useWaiter();
  const [filter, setFilter] = useState("all");
  const [sel, setSel] = useState<number | null>(null);
  const [modal, setModal] = useState<"" | "move" | "merge" | "reserve" | "new">("");
  const [tick, setTick] = useState(0);
  useEffect(() => { if (d && sel === null && d.active.length) setSel([...d.active].sort((a, b) => b.total - a.total)[0].table); }, [d, sel]);
  const c = d?.cards;
  const cards = c ? [
    { key: "tables", v: `${c.tables} ${t(`${k}.pcs`)}`, Icon: Armchair, tone: "orange" as const },
    { key: "active", v: `${c.active} ${t(`${k}.pcs`)}`, Icon: ClipboardList, tone: "purple" as const },
    { key: "served", v: `${c.served} ${t(`${k}.pcs`)}`, Icon: CircleCheck, tone: "green" as const },
    { key: "sales", v: fmtMoney(c.sales), Icon: Coins, tone: "green" as const },
    { key: "rating", v: `${c.rating} / 5`, Icon: Star, tone: "orange" as const },
    { key: "calls", v: `${c.calls} ${t(`${k}.pcs`)}`, Icon: Users, tone: "purple" as const },
  ] : [];
  const changed = () => { load(); setTick((x) => x + 1); };
  const quick = [
    { key: "new", Icon: Plus, run: () => setModal("new"), main: true }, { key: "add", Icon: ConciergeBell, run: () => sel && nav(`/waiter/mytable?t=${sel}`) },
    { key: "bill", Icon: ClipboardList, run: () => nav("/waiter/bill") }, { key: "move", Icon: ArrowLeftRight, run: () => setModal("move") },
    { key: "merge", Icon: Combine, run: () => setModal("merge") }, { key: "reserve", Icon: CalendarPlus, run: () => setModal("reserve") },
  ];
  const free = d?.tables.find((x) => x.status === "free");
  const res = d ? ([["served", UtensilsCrossed, `${d.stats.served} ${t(`${k}.pcs`)}`], ["total", ShoppingBasket, fmtMoney(d.stats.total)], ["avg", Coins, fmtMoney(d.stats.avg)], ["rating", Star, `${d.stats.rating} / 5`]] as const) : [];
  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<ConciergeBell className="text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} date={false} clock /></div>
      <div className="grid grid-cols-6 gap-3">
        {cards.map((x) => (
          <div key={x.key} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={x.tone} size="md"><x.Icon className="h-7 w-7" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{t(`${k}.cards.${x.key}`)}</div><div className="text-[20px] font-bold whitespace-nowrap">{x.v}</div></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_0.95fr_1.05fr] gap-3">
        <Card className="py-3"><CardTitle small><Utensils className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.tablesTitle`)}</CardTitle><TableGrid tables={d?.tables ?? []} sel={sel ?? undefined} onPick={(x) => setSel(x.number)} filter={filter} setFilter={setFilter} /></Card>
        <OrderPanel key={`${sel}-${tick}`} table={sel} onChanged={changed} />
        <div className="space-y-3">
          <Card className="py-3">
            <CardTitle small right={<SeeAll to="/waiter/orders" />}><CalendarDays className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.activeTitle`)}</CardTitle>
            <table className="w-full text-[13.5px]">
              <thead><tr className="bg-slate-50"><th className={thc}>#</th><th className={`${thc} text-center`}>{t(`${k}.col.table`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.total`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.time`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th></tr></thead>
              <tbody>{d?.active.slice(0, 5).map((o) => <tr key={o.id} onClick={() => setSel(o.table)} className="cursor-pointer border-b border-slate-50 hover:bg-slate-50"><td className={`${tdc} font-semibold`}>#{o.id}</td><td className={`${tdc} text-center`}>{o.table}</td><td className={`${tdc} text-right`}>{fmtMoney(o.total)}</td><td className={`${tdc} text-center`}>{o.time}</td><td className={`${tdc} text-center`}><StPill s={o.status} /></td></tr>)}</tbody>
            </table>
          </Card>
          <Card className="py-3">
            <CardTitle small right={<SeeAll to="/waiter/calls" />}><Bell className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.callsTitle`)} {!!c?.calls && <span className="ml-1 rounded-full bg-red-500 px-2 text-[12px] text-white">{c.calls}</span>}</CardTitle>
            <CallsList d={d} load={load} limit={2} />
          </Card>
        </div>
      </div>
      <div className="grid grid-cols-[1.25fr_1fr] gap-3">
        <Card className="py-3">
          <CardTitle small><Zap className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.quick`)}</CardTitle>
          <div className="grid grid-cols-6 gap-2">{quick.map((x) => (
            <button key={x.key} onClick={x.run} className={`flex h-[78px] flex-col items-center justify-center gap-1 rounded-xl text-center text-[13.5px] leading-tight font-medium ring-1 ${x.main ? "bg-brand-500/10 ring-brand-500/30" : "ring-slate-200 hover:bg-slate-50"}`}><x.Icon className="h-6 w-6 text-brand-700" />{t(`${k}.q.${x.key}`)}</button>
          ))}</div>
        </Card>
        <Card className="py-3">
          <CardTitle small extra={t(`${k}.mine`)}><BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.result`)}</CardTitle>
          <div className="grid grid-cols-4 gap-2">{res.map(([key, I, v]) => <div key={key} className="rounded-xl px-2 py-2 text-center ring-1 ring-slate-200"><I className="mx-auto h-6 w-6 text-brand-700" /><div className="mt-1 truncate text-[12.5px]">{t(`${k}.r.${key}`)}</div><b className="text-[17px] whitespace-nowrap">{v}</b></div>)}</div>
        </Card>
      </div>
      {d && (modal === "move" || modal === "merge") && <MoveModal d={d} merge={modal === "merge"} onClose={() => setModal("")} onDone={changed} />}
      {d && modal === "reserve" && <ReserveModal d={d} onClose={() => setModal("")} onDone={changed} />}
      {modal === "new" && free && <DishPicker table={free.number} order={null} onClose={() => setModal("")} onSaved={() => { setSel(free.number); changed(); }} />}
    </div>
  );
}

function Page({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return <div className="space-y-4"><MTopbar icon={icon} title={title} subtitle={sub} date={false} clock />{children}</div>;
}

export function TablesPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { showToast } = useManager();
  const { d, load } = useWaiter();
  const [filter, setFilter] = useState("all");
  const [sel, setSel] = useState<WTable | null>(null);
  const [rsv, setRsv] = useState(false);
  const free = async (no: number) => { try { await waiterApi.setTable(no, "free"); setSel(null); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<Armchair />} title={t(`${k}.menu.tables`)} sub={t(`${k}.tbl.sub`)}>
      <div className="grid grid-cols-[1fr_380px] gap-3">
        <Card><TableGrid big tables={d?.tables ?? []} sel={sel?.number} onPick={setSel} filter={filter} setFilter={setFilter} /></Card>
        <div className="space-y-3">
          <Card>
            {!sel ? <p className="text-slate-500">{t(`${k}.pickTable`)}</p> : <div className="space-y-3">
              <b className="text-[20px]">{t(`${k}.col.table`)} {sel.number}</b>
              <div className="text-[14px] text-slate-600">{sel.hall} · {t(`${k}.tbl.seats`, { n: sel.seats })} · {t(`${k}.f.${sel.status}`)}{sel.reservedFor ? ` ${sel.reservedFor}` : ""}</div>
              <div className="flex flex-wrap gap-2">
                <PrimaryButton onClick={() => nav(`/waiter/mytable?t=${sel.number}`)}>{t(`${k}.tbl.${sel.status === "busy" ? "view" : "open"}`)}</PrimaryButton>
                {sel.status === "reserved" && <button onClick={() => free(sel.number)} className="rounded-xl px-4 text-[14px] ring-1 ring-slate-200">{t(`${k}.tbl.free`)}</button>}
              </div>
            </div>}
          </Card>
          <Card>
            <CardTitle small right={<button onClick={() => setRsv(true)} className="text-[13px] font-medium text-brand-700">+ {t(`${k}.q.reserve`)}</button>}>{t(`${k}.rsv.list`)}</CardTitle>
            <ul className="space-y-1.5 text-[13.5px]">{(d?.reservations ?? []).length === 0 && <li className="text-slate-500">{t(`${k}.none`)}</li>}{d?.reservations.slice(0, 8).map((r) => <li key={r.id} className="flex justify-between"><span>{r.name} · {r.guests} {t(`${k}.pcs`)}</span><span className="text-slate-600">{t(`${k}.col.table`)} {r.table ?? "—"} · {dt(r.at + ":00")}</span></li>)}</ul>
          </Card>
        </div>
      </div>
      {d && rsv && <ReserveModal d={d} onClose={() => setRsv(false)} onDone={load} />}
    </Page>
  );
}

export function OrdersPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { showToast } = useManager();
  const { d, load } = useWaiter();
  const served = async (id: number) => { try { await waiterApi.served(id); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<ClipboardList />} title={t(`${k}.menu.orders`)} sub={t(`${k}.ord.sub`)}>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.table`)}</th><th className={thc}>{t(`${k}.col.time`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.total`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th><th /></tr></thead>
          <tbody>{d?.active.map((o) => <tr key={o.id} className="border-b border-slate-50"><td className="px-2 py-2 font-semibold">#{o.id}</td><td className="px-2 py-2">{o.table}</td><td className="px-2 py-2">{o.time}</td><td className="px-2 py-2 text-right">{fmtMoney(o.total)}</td><td className="px-2 py-2 text-center"><StPill s={o.status} /></td>
            <td className="px-2 py-2 text-right whitespace-nowrap">{o.status === "ready" && <button onClick={() => served(o.id)} className="mr-2 rounded-lg bg-brand-700 px-3 py-1 text-[13px] font-medium text-white"><Check className="mr-1 inline h-4 w-4" />{t(`${k}.ord.served`)}</button>}<button onClick={() => nav(`/waiter/mytable?t=${o.table}`)} className="rounded-lg px-3 py-1 text-[13px] text-brand-700 ring-1 ring-brand-200">{t(`${k}.tbl.view`)}</button></td></tr>)}</tbody>
        </table>
      </Card>
    </Page>
  );
}

export function MyTablePage() {
  const { t } = useTranslation();
  const { d, load } = useWaiter();
  const [sp, setSp] = useSearchParams();
  const sel = Number(sp.get("t")) || d?.active[0]?.table || null;
  const [tick, setTick] = useState(0);
  const tables = useMemo(() => (d?.tables ?? []).filter((x) => x.status === "busy" || x.number === sel), [d, sel]);
  return (
    <Page icon={<Utensils />} title={t(`${k}.menu.mytable`)} sub={t(`${k}.myt.sub`)}>
      <div className="flex flex-wrap gap-2">{tables.map((x) => <button key={x.id} onClick={() => setSp({ t: String(x.number) })} className={`rounded-xl px-4 py-1.5 text-[14px] font-semibold ring-1 ${sel === x.number ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200"}`}>{t(`${k}.col.table`)} {x.number}</button>)}</div>
      <div className="max-w-3xl"><OrderPanel key={`${sel}-${tick}`} table={sel} tall onChanged={() => { load(); setTick((x) => x + 1); }} /></div>
    </Page>
  );
}

export function MenuPage() {
  const { t } = useTranslation();
  const [m, setM] = useState<WMenu | null>(null);
  const [cat, setCat] = useState(0);
  useEffect(() => { waiterApi.menu().then(setM).catch(() => {}); }, []);
  return (
    <Page icon={<BookOpen />} title={t(`${k}.menu.menu`)} sub={t(`${k}.mnu.sub`)}>
      <div className="flex flex-wrap gap-1.5">{[{ id: 0, name: t(`${k}.picker.all`) }, ...(m?.categories ?? [])].map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`rounded-lg px-3 py-1.5 text-[13.5px] ${cat === c.id ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}>{c.name}</button>)}</div>
      <div className="grid max-h-[calc(var(--vh)-210px)] grid-cols-5 gap-3 overflow-y-auto">{m?.dishes.filter((d) => !cat || d.categoryId === cat).map((d) => (
        <div key={d.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-black/[0.05]">
          {d.image ? <img src={d.image} alt="" className="h-28 w-full object-cover" /> : <div className="flex h-28 items-center justify-center bg-amber-50 text-amber-500"><Utensils className="h-8 w-8" /></div>}
          <div className="p-2.5"><b className="block truncate text-[14px]">{d.name}</b><div className="flex justify-between text-[13px]"><span className="font-semibold text-brand-700">{fmtMoney(d.price)}</span><span className="text-slate-500">{t(`${k}.mnu.prep`, { n: d.prep })}</span></div></div>
        </div>
      ))}</div>
    </Page>
  );
}

export function HistoryPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [r, setR] = useState<Awaited<ReturnType<typeof waiterApi.history>> | null>(null);
  useEffect(() => { waiterApi.history(page).then(setR).catch(() => {}); }, [page]);
  return (
    <Page icon={<History />} title={t(`${k}.menu.history`)} sub={t(`${k}.his.sub`)}>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.date`)}</th><th className={thc}>{t(`${k}.col.table`)}</th><th className={thc}>{t(`${k}.col.guests`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.total`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.paid`)}</th></tr></thead>
          <tbody>{r?.rows.map((o) => <tr key={o.id} className="border-b border-slate-50"><td className="px-2 py-2 font-semibold">#{o.id}</td><td className="px-2 py-2">{dt(o.at)}</td><td className="px-2 py-2">{o.table ?? "—"}</td><td className="px-2 py-2">{o.guests ?? "—"}</td><td className="px-2 py-2 text-right">{fmtMoney(o.total)}</td><td className="px-2 py-2 text-center"><StPill s={o.status} /></td><td className={`px-2 py-2 text-center ${o.paid ? "text-brand-700" : "text-red-600"}`}>{t(`${k}.his.${o.paid ? "yes" : "no"}`)}</td></tr>)}</tbody>
        </table>
        {r && <Pager page={page} total={r.total} limit={r.limit} onPage={setPage} />}
      </Card>
    </Page>
  );
}

export function BillPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useWaiter();
  const [rc, setRc] = useState<Receipt | null>(null);
  const show = async (id: number) => { try { setRc(await waiterApi.receipt(id)); } catch { showToast(t("manager.common.error")); } };
  const bill = async (id: number) => { try { const r = await waiterApi.bill(id); setRc(r.receipt); showToast(t(`${k}.billSent`)); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<ReceiptIcon />} title={t(`${k}.menu.bill`)} sub={t(`${k}.bil.sub`)}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.cards.active`)} value={String(d?.active.length ?? 0)} unit={t(`${k}.pcs`)} Icon={ClipboardList} tone="purple" />
        <Stat label={t(`${k}.bil.sent`)} value={String(d?.active.filter((o) => o.bill).length ?? 0)} unit={t(`${k}.pcs`)} Icon={ReceiptIcon} tone="blue" />
        <Stat label={t(`${k}.cards.sales`)} value={fmtMoney(d?.cards.sales ?? 0)} Icon={Coins} tone="green" />
      </div>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.table`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.total`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th><th /></tr></thead>
          <tbody>{d?.active.map((o) => <tr key={o.id} className="border-b border-slate-50"><td className="px-2 py-2 font-semibold">#{o.id}</td><td className="px-2 py-2">{o.table}</td><td className="px-2 py-2 text-right">{fmtMoney(o.total)}</td><td className="px-2 py-2 text-center">{o.bill ? <span className="rounded-md bg-blue-100 px-2 py-1 text-[12.5px] text-blue-700">{t(`${k}.bil.sent`)}</span> : <StPill s={o.status} />}</td>
            <td className="px-2 py-2 text-right whitespace-nowrap"><button onClick={() => show(o.id)} className="mr-2 rounded-lg px-3 py-1 text-[13px] text-brand-700 ring-1 ring-brand-200">{t(`${k}.bil.print`)}</button>{!o.bill && <button onClick={() => bill(o.id)} className="rounded-lg bg-brand-700 px-3 py-1 text-[13px] font-medium text-white">{t(`${k}.openBill`)}</button>}</td></tr>)}</tbody>
        </table>
      </Card>
      {rc && <ReceiptModal r={rc} onClose={() => setRc(null)} />}
    </Page>
  );
}

export function CallsPage() {
  const { t } = useTranslation();
  const { d, load } = useWaiter();
  return <Page icon={<Bell />} title={t(`${k}.menu.calls`)} sub={t(`${k}.cal.sub`)}><Card className="max-w-3xl"><CallsList d={d} load={load} /></Card></Page>;
}

export function MessagesPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof waiterApi.messages>>["rows"]>([]);
  const [text, setText] = useState("");
  const load = useCallback(() => waiterApi.messages().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const send = async () => { if (!text.trim()) return; try { await waiterApi.message(text.trim()); setText(""); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<MessageSquare />} title={t(`${k}.menu.messages`)} sub={t(`${k}.msg.sub`)}>
      <Card className="max-w-3xl">
        <div className="mb-3 flex gap-2"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={t(`${k}.msg.placeholder`)} className={inputCls} /><PrimaryButton onClick={send}><Send className="h-4 w-4" />{t(`${k}.msg.send`)}</PrimaryButton></div>
        <ul className="max-h-[calc(var(--vh)-260px)] space-y-2 overflow-y-auto">{rows.length === 0 && <li className="text-slate-500">{t(`${k}.none`)}</li>}{rows.map((m) => <li key={m.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[14px]"><div className="flex justify-between text-[12.5px] text-slate-600"><b className="text-slate-800">{m.role} ({m.author})</b><span>{dt(m.at)}</span></div>{m.text}</li>)}</ul>
      </Card>
    </Page>
  );
}

export function WaiterSettingsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const g = (key: string, def: string) => localStorage.getItem(`waiter.${key}`) ?? def;
  const [v, setV] = useState({ refresh: g("refresh", "30"), sound: g("sound", "1") === "1", compact: g("compact", "0") === "1" });
  const save = () => { localStorage.setItem("waiter.refresh", v.refresh); localStorage.setItem("waiter.sound", v.sound ? "1" : "0"); localStorage.setItem("waiter.compact", v.compact ? "1" : "0"); showToast(t(`${k}.set.saved`)); };
  return (
    <Page icon={<Settings />} title={t(`${k}.menu.settings`)} sub={t(`${k}.set.sub`)}>
      <Card className="max-w-2xl space-y-2">
        <Row label={t(`${k}.set.refresh`)}><Select value={v.refresh} onChange={(e) => setV({ ...v, refresh: e.target.value })} className="w-40">{["15", "30", "60"].map((x) => <option key={x}>{x}</option>)}</Select></Row>
        <Row label={t(`${k}.set.sound`)}><Switch on={v.sound} onChange={(x) => setV({ ...v, sound: x })} label="sound" /></Row>
        <Row label={t(`${k}.set.compact`)}><Switch on={v.compact} onChange={(x) => setV({ ...v, compact: x })} label="compact" /></Row>
        <div className="flex justify-end pt-2"><PrimaryButton onClick={save}>{t("manager.common.save")}</PrimaryButton></div>
      </Card>
    </Page>
  );
}
