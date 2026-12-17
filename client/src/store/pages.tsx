import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowDown, ArrowDownUp, ArrowUp, Bell, Boxes, ClipboardCheck, Database, FileText, History, Minus, Package, Plus, Printer, ScanBarcode, Search, Settings, ShoppingCart,
  TriangleAlert, Truck, Warehouse, Zap, BarChart3, FileBarChart2,
} from "lucide-react";
import { Card, CardTitle, IconTile } from "../admin/components/Card";
import { Donut } from "../admin/components/Donut";
import { inputCls, PrimaryButton, GhostButton, Row, Select, Switch } from "../admin/components/Controls";
import { Modal } from "../admin/components/Modal";
import { storeApi, type SDash, type SItem, type SMove, type SPO, type SSupplier } from "../lib/storeApi";
import { fmtDayShort, fmtMoney, fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { Bars, CAT_COLORS, MTopbar, Pager, Stat } from "../manager/ui";

const k = "store";
const card = "rounded-2xl bg-white shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]";
const thc = "px-2 py-1.5 text-left font-semibold text-slate-700";
const tdc = "px-2 py-1";

export const emo = (n: string) => (/mol|qo.?y go/i.test(n) ? "🥩" : /tovuq/i.test(n) ? "🍗" : /guruch/i.test(n) ? "🍚" : /^un$/i.test(n) ? "🌾" : /piyoz/i.test(n) ? "🧅" : /yog/i.test(n) ? "🫒" : /sabzi/i.test(n) ? "🥕" : /pomidor/i.test(n) ? "🍅" : /kartosh/i.test(n) ? "🥔" : /sut|qaymoq/i.test(n) ? "🥛" : /pishloq/i.test(n) ? "🧀" : /tuxum/i.test(n) ? "🥚" : /non/i.test(n) ? "🍞" : /choy/i.test(n) ? "🍵" : /shakar/i.test(n) ? "🧂" : /bodring|ko.?kat/i.test(n) ? "🥒" : "📦");
const qty = (n: number) => (Number.isInteger(n) ? `${fmtNum(n)}.0` : n.toFixed(1));
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}, ${s.slice(11, 16)}`;
const isIn = (t: string) => t === "in";

function useStore() {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [d, setD] = useState<SDash | null>(null);
  const load = useCallback(() => storeApi.dashboard().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  return { d, load };
}

const StockPill = ({ x }: { x: SItem }) => { const { t } = useTranslation(); const low = x.qty < x.min; return <span className={`inline-block w-full max-w-[96px] rounded-md px-2 py-0.5 text-center text-[12.5px] font-medium ${low ? "bg-red-100 text-red-700" : "bg-brand-500/12 text-brand-800"}`}>{t(`${k}.${low ? "lowS" : "ok"}`)}</span>; };
const TypePill = ({ type }: { type: string }) => { const { t } = useTranslation(); return <span className={`inline-block min-w-[64px] rounded-md px-2 py-0.5 text-center text-[12.5px] font-medium ${isIn(type) ? "bg-brand-500/12 text-brand-800" : "bg-red-100 text-red-700"}`}>{t(`${k}.type.${type}`)}</span>; };
const PoPill = ({ s }: { s: SPO["status"] }) => { const { t } = useTranslation(); const c = { pending: "bg-amber-100 text-amber-700", approved: "bg-brand-500/12 text-brand-800", in_progress: "bg-blue-100 text-blue-700", received: "bg-slate-100 text-slate-700", cancelled: "bg-red-100 text-red-700" }[s]; return <span className={`inline-block min-w-[100px] rounded-md px-2 py-1 text-center text-[12.5px] font-medium ${c}`}>{t(`${k}.st.${s}`)}</span>; };
const SeeAll = ({ to }: { to: string }) => { const { t } = useTranslation(); return <Link to={to} className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>; };

function StockTable({ items, rows, compact, onEdit }: { items: SItem[]; rows?: number; compact?: boolean; onEdit?: (x: SItem) => void }) {
  const { t } = useTranslation();
  const [s, setS] = useState("");
  const [cat, setCat] = useState("");
  const cats = [...new Set(items.map((i) => i.category))];
  const list = items.filter((i) => (!cat || i.category === cat) && (!s || `${i.name} ${i.code}`.toLowerCase().includes(s.toLowerCase())));
  return (
    <>
      <div className="mb-1.5 flex gap-2">
        <label className="relative flex-1"><Search className="absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-500" /><input value={s} onChange={(e) => setS(e.target.value)} placeholder={t(`${k}.search`)} className={`${inputCls} !h-9 pl-8 !text-[13.5px]`} /></label>
        <button title={t(`${k}.scan`)} className="flex h-9 w-10 items-center justify-center rounded-xl ring-1 ring-slate-200 hover:bg-slate-50"><ScanBarcode className="h-5 w-5" /></button>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="!h-9 w-44 !text-[13.5px]"><option value="">{t(`${k}.allCats`)}</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
      </div>
      <div className={compact ? "" : "max-h-[calc(var(--vh)-300px)] overflow-y-auto"}>
        <table className="w-full text-[13.5px]">
          <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-100"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.name`)}</th>{!compact && <th className={thc}>{t(`${k}.col.category`)}</th>}<th className={`${thc} text-center`}>{t(`${k}.col.unit`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.qty`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.min`)}</th>{!compact && <><th className={`${thc} text-right`}>{t(`${k}.col.value`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.days`)}</th></>}<th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th>{onEdit && <th />}</tr></thead>
          <tbody>{list.slice(0, rows ?? 999).map((x, n) => (
            <tr key={x.id} className="border-b border-slate-50">
              <td className={tdc}>{n + 1}</td>
              <td className={tdc}><span className="flex items-center gap-2"><span className="text-[19px] leading-none">{emo(x.name)}</span>{x.name}{!compact && <span className="text-[12px] text-slate-500">{x.code}</span>}</span></td>
              {!compact && <td className={tdc}>{x.category}</td>}
              <td className={`${tdc} text-center`}>{x.unit}</td><td className={`${tdc} text-center`}>{qty(x.qty)}</td><td className={`${tdc} text-center`}>{qty(x.min)}</td>
              {!compact && <><td className={`${tdc} text-right`}>{fmtMoney(x.value)}</td><td className={`${tdc} text-center`}>{x.daysLeft === null ? "—" : `${x.daysLeft} kun`}</td></>}
              <td className={`${tdc} text-center`}><StockPill x={x} /></td>
              {onEdit && <td className={`${tdc} text-right`}><button onClick={() => onEdit(x)} className="text-[12.5px] text-brand-700 hover:underline">{t(`${k}.stock.editMin`)}</button></td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  );
}

function MovesTable({ rows, stock }: { rows: SMove[]; stock?: Map<number, number> }) {
  const { t } = useTranslation();
  return (
    <table className="w-full text-[13.5px]">
      <thead><tr className="border-b border-slate-100"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.date`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.type`)}</th><th className={thc}>{t(`${k}.col.product`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.amount`)}</th>{stock ? <th className={`${thc} text-right`}>{t(`${k}.col.qty`)}</th> : <th className={`${thc} text-right`}>{t(`${k}.col.sum`)}</th>}<th className={thc}>{t(`${k}.col.user`)}</th></tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={7} className="py-4 text-center text-slate-500">{t(`${k}.none`)}</td></tr>}
        {rows.map((m, n) => (
          <tr key={m.id} className="border-b border-slate-50">
            <td className={tdc}>{n + 1}</td><td className={tdc}>{dt(m.at)}</td><td className={`${tdc} text-center`}><TypePill type={m.type} /></td><td className={tdc}>{m.name}</td>
            <td className={`${tdc} text-right font-medium ${isIn(m.type) ? "text-brand-700" : "text-red-600"}`}>{isIn(m.type) ? "+" : "−"}{qty(m.qty)} {m.unit}</td>
            <td className={`${tdc} text-right`}>{stock ? `${qty(stock.get(m.productId) ?? 0)} ${m.unit}` : fmtMoney(m.cost)}</td>
            <td className={tdc}>{m.user ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StoreDashboard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { d } = useStore();
  const c = d?.cards;
  const cards = c ? [
    { key: "products", v: `${c.products} ${t(`${k}.pcs`)}`, Icon: Database, tone: "green" as const },
    { key: "value", v: fmtMoney(c.value), Icon: Boxes, tone: "purple" as const },
    { key: "inToday", v: fmtMoney(c.inToday), Icon: ArrowDown, tone: "green" as const },
    { key: "outToday", v: fmtMoney(c.outToday), Icon: ArrowUp, tone: "red" as const },
    { key: "orders", v: `${c.orders} ${t(`${k}.pcs`)}`, Icon: ShoppingCart, tone: "purple" as const },
    { key: "low", v: `${c.low} ${t(`${k}.pcs`)}`, Icon: TriangleAlert, tone: "orange" as const },
  ] : [];
  const stock = useMemo(() => new Map((d?.items ?? []).map((i) => [i.id, i.qty])), [d]);
  const quick = [
    { key: "in", Icon: Plus, to: "/store/in", main: true }, { key: "out", Icon: Minus, to: "/store/out" }, { key: "inventory", Icon: Package, to: "/store/inventory" },
    { key: "order", Icon: ShoppingCart, to: "/store/orders" }, { key: "report", Icon: FileText, to: "/store/report" },
  ];
  const kpi = c ? [["in", ArrowDown, "green", fmtMoney(c.inToday)], ["out", ArrowUp, "red", fmtMoney(c.outToday)], ["value", Database, "purple", fmtMoney(c.value)], ["products", Boxes, "blue", `${c.products} ${t(`${k}.pcs`)}`]] as const : [];
  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<Warehouse className="text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} date={false} clock /></div>
      <div className="grid grid-cols-6 gap-3">
        {cards.map((x) => (
          <div key={x.key} className={`flex items-center gap-3 px-3 py-2.5 ${card}`}>
            <IconTile tone={x.tone} size="md"><x.Icon className="h-7 w-7" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{t(`${k}.cards.${x.key}`)}</div><div className="text-[19px] font-bold whitespace-nowrap">{x.v}</div></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1.25fr_1fr_0.55fr] gap-3">
        <Card className="py-3">
          <CardTitle small right={<SeeAll to="/store/stock" />}><Package className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.stockTitle`)}</CardTitle>
          <StockTable items={d?.items ?? []} rows={6} compact />
        </Card>
        <Card className="py-3">
          <CardTitle small extra={t(`${k}.byCat`)}><Package className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.valueTitle`)}</CardTitle>
          <div className="flex items-center gap-5">
            <Donut size={190} thickness={30} segments={(d?.categories ?? []).map((x, i) => ({ value: x.value, color: CAT_COLORS[i % CAT_COLORS.length] }))}>
              <b className="text-[19px] leading-tight">{fmtNum(c?.value ?? 0)}</b><span className="text-[13px]">{t("admin.currency")}</span>
            </Donut>
            <ul className="flex-1 space-y-2.5 text-[13.5px]">{d?.categories.map((x, i) => <li key={x.name} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} /><span className="flex-1">{x.name}</span><b>{x.share}%</b></li>)}</ul>
          </div>
        </Card>
        <Card className="py-3">
          <CardTitle small><Zap className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.quick`)}</CardTitle>
          <div className="space-y-2">{quick.map((x) => (
            <button key={x.key} onClick={() => nav(x.to)} className={`flex h-10 w-full items-center gap-3 rounded-xl px-4 text-[14px] font-medium ${x.main ? "bg-brand-700 text-white hover:bg-brand-800" : "ring-1 ring-slate-200 hover:bg-slate-50"}`}><x.Icon className="h-5 w-5" /><span className="flex-1 text-center">{t(`${k}.q.${x.key}`)}</span></button>
          ))}</div>
        </Card>
      </div>
      <div className="grid grid-cols-[1.25fr_1fr] gap-3">
        <Card className="py-3">
          <CardTitle small right={<SeeAll to="/store/history" />}><ArrowDownUp className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.movesTitle`)}</CardTitle>
          <MovesTable rows={d?.moves ?? []} stock={stock} />
        </Card>
        <Card className="py-3">
          <CardTitle small right={<SeeAll to="/store/orders" />}><ShoppingCart className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.ordersTitle`)}</CardTitle>
          <table className="w-full text-[13.5px]">
            <thead><tr className="border-b border-slate-100"><th className={thc}>#</th><th className={thc}>{t(`${k}.col.supplier`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.count`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.sum`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th></tr></thead>
            <tbody>{d?.orders.map((o, n) => <tr key={o.id} className="border-b border-slate-50"><td className="px-2 py-2.5">{n + 1}</td><td className="px-2 py-2.5">{o.supplier}</td><td className="px-2 py-2.5 text-center">{o.count} tur</td><td className="px-2 py-2.5 text-right">{fmtMoney(o.total)}</td><td className="px-2 py-2.5 text-center"><PoPill s={o.status} /></td></tr>)}</tbody>
          </table>
        </Card>
      </div>
      <div className="grid grid-cols-[1.25fr_1fr] gap-3">
        <Card className="py-3">
          <CardTitle small extra={t(`${k}.today`)}><BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.kpi`)}</CardTitle>
          <div className="grid grid-cols-4 gap-3">{kpi.map(([key, I, tone, v]) => <div key={key} className="rounded-xl px-3 py-2 ring-1 ring-slate-200"><IconTile tone={tone} size="sm"><I className="h-5 w-5" /></IconTile><div className="mt-1 text-[13.5px]">{t(`${k}.k.${key}`)}</div><b className="text-[17px] whitespace-nowrap">{v}</b></div>)}</div>
        </Card>
        <Card className="py-3">
          <CardTitle small right={<SeeAll to="/store/alerts" />}><TriangleAlert className="mr-2 inline h-5 w-5 text-red-500" />{t(`${k}.alertsTitle`)}</CardTitle>
          <AlertList list={(d?.alerts ?? []).slice(0, 3)} />
        </Card>
      </div>
    </div>
  );
}

function AlertList({ list, action }: { list: SDash["alerts"]; action?: boolean }) {
  const { t } = useTranslation();
  if (!list.length) return <p className="text-slate-500">{t(`${k}.none`)}</p>;
  return (
    <ul className="space-y-2 text-[14px]">{list.map((a, n) => (
      <li key={`${a.kind}${a.id}`} className="flex items-center gap-3">
        <span className={`h-3 w-3 shrink-0 rounded-full ${a.kind === "low" && n === 0 ? "bg-red-500" : a.kind === "low" ? "border-2 border-amber-500" : "bg-amber-500"}`} />
        <span className="flex-1">{a.kind === "low" ? t(`${k}.alert.low`, { name: a.name, qty: qty(a.qty), min: qty(a.min), unit: a.unit }) : t(`${k}.alert.soon`, { name: a.name, qty: qty(a.qty), unit: a.unit, days: a.daysLeft })}</span>
        {action && <Link to="/store/orders" className="rounded-lg px-3 py-1 text-[13px] font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">{t(`${k}.alert.order`)}</Link>}
      </li>
    ))}</ul>
  );
}

function Page({ icon, title, sub, children, right }: { icon: ReactNode; title: string; sub: string; children: ReactNode; right?: ReactNode }) {
  return <div className="space-y-4"><MTopbar icon={icon} title={title} subtitle={sub} date={false} clock />{right}{children}</div>;
}

export function StockPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useStore();
  const [edit, setEdit] = useState<SItem | null>(null);
  const [min, setMin] = useState("");
  const save = async () => { if (!edit) return; try { await storeApi.setMin(edit.id, Number(min)); setEdit(null); await load(); showToast(t(`${k}.move.saved`)); } catch { showToast(t("admin.common.forbidden")); } };
  return (
    <Page icon={<Boxes />} title={t(`${k}.menu.stock`)} sub={t(`${k}.stock.sub`)}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.cards.products`)} value={String(d?.cards.products ?? 0)} unit={t(`${k}.pcs`)} Icon={Database} tone="green" />
        <Stat label={t(`${k}.cards.value`)} value={fmtMoney(d?.cards.value ?? 0)} Icon={Boxes} tone="purple" />
        <Stat label={t(`${k}.cards.low`)} value={String(d?.cards.low ?? 0)} unit={t(`${k}.pcs`)} Icon={TriangleAlert} tone="orange" />
      </div>
      <Card><StockTable items={d?.items ?? []} onEdit={(x) => { setEdit(x); setMin(String(x.min)); }} /></Card>
      {edit && <Modal title={`${edit.name} — ${t(`${k}.stock.editMin`)}`} onClose={() => setEdit(null)}>
        <Row label={`${t(`${k}.col.min`)} (${edit.unit})`}><input type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} className={inputCls} /></Row>
        <div className="mt-4 flex justify-end"><PrimaryButton onClick={save}>{t(`${k}.move.save`)}</PrimaryButton></div>
      </Modal>}
    </Page>
  );
}

export function MovePage({ type }: { type: "in" | "out" }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useStore();
  const [f, setF] = useState({ productId: "", qty: "", cost: "", note: "", reason: "out" as "out" | "writeoff" });
  const [list, setList] = useState<SMove[]>([]);
  const loadList = useCallback(() => storeApi.moves(type, 1).then((r) => setList(r.rows)).catch(() => {}), [type]);
  useEffect(() => { loadList(); }, [loadList]);
  const prod = d?.items.find((i) => i.id === Number(f.productId));
  const save = async () => {
    if (!prod || !(Number(f.qty) > 0)) return;
    try {
      await storeApi.move({ productId: prod.id, type: type === "in" ? "in" : f.reason, qty: Number(f.qty), cost: type === "in" && f.cost ? Number(f.cost) : undefined, note: f.note || (type === "in" ? undefined : t(`${k}.move.${f.reason === "out" ? "toKitchen" : "spoiled"}`)) });
      setF({ ...f, qty: "", cost: "", note: "" }); await Promise.all([load(), loadList()]); showToast(t(`${k}.move.saved`));
    } catch (e) { showToast(String((e as Error).message).includes("NOT_ENOUGH") ? t(`${k}.move.notEnough`) : t("manager.common.error")); }
  };
  return (
    <Page icon={type === "in" ? <Plus /> : <Minus />} title={t(`${k}.menu.${type}`)} sub={t(`${k}.move.sub.${type}`)}>
      <div className="grid grid-cols-[380px_1fr] gap-3">
        <Card className="space-y-1">
          <CardTitle small>{t(`${k}.move.${type}`)}</CardTitle>
          <Row label={t(`${k}.move.product`)}><Select value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}><option value="">—</option>{d?.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({qty(i.qty)} {i.unit})</option>)}</Select></Row>
          <Row label={`${t(`${k}.move.qty`)}${prod ? ` (${prod.unit})` : ""}`}><input type="number" min={0} step="0.1" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} className={inputCls} /></Row>
          {type === "in" ? <Row label={t(`${k}.move.cost`)}><input type="number" min={0} value={f.cost} placeholder={prod && f.qty ? String(Math.round(prod.cost * Number(f.qty))) : ""} onChange={(e) => setF({ ...f, cost: e.target.value })} className={inputCls} /></Row>
            : <Row label={t(`${k}.move.reason`)}><Select value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value as "out" | "writeoff" })}><option value="out">{t(`${k}.move.toKitchen`)}</option><option value="writeoff">{t(`${k}.move.spoiled`)}</option></Select></Row>}
          <Row label={t(`${k}.move.note`)}><input value={f.note} maxLength={120} onChange={(e) => setF({ ...f, note: e.target.value })} className={inputCls} /></Row>
          <div className="flex justify-end pt-2"><PrimaryButton onClick={save} disabled={!prod || !(Number(f.qty) > 0)}>{t(`${k}.move.save`)}</PrimaryButton></div>
        </Card>
        <Card><CardTitle small>{t(`${k}.move.recent`)}</CardTitle><MovesTable rows={list} /></Card>
      </div>
    </Page>
  );
}

export function InventoryPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useStore();
  const [act, setAct] = useState<Record<number, string>>({});
  const [hist, setHist] = useState<Awaited<ReturnType<typeof storeApi.inventories>>["rows"]>([]);
  const loadH = useCallback(() => storeApi.inventories().then((r) => setHist(r.rows)).catch(() => {}), []);
  useEffect(() => { loadH(); }, [loadH]);
  const save = async () => {
    const items = Object.entries(act).filter(([, v]) => v !== "").map(([id, v]) => ({ productId: Number(id), actual: Number(v) }));
    if (!items.length) return;
    try { const r = await storeApi.inventory(items); setAct({}); await Promise.all([load(), loadH()]); showToast(`${t(`${k}.inv.done`)}: ${t(`${k}.inv.lines`, { n: r.lines })}`); } catch { showToast(t("manager.common.error")); }
  };
  return (
    <Page icon={<ClipboardCheck />} title={t(`${k}.menu.inventory`)} sub={t(`${k}.inv.sub`)}>
      <div className="grid grid-cols-[1fr_360px] gap-3">
        <Card>
          <div className="max-h-[calc(var(--vh)-230px)] overflow-y-auto">
            <table className="w-full text-[13.5px]">
              <thead className="sticky top-0 bg-white"><tr className="border-b border-slate-100"><th className={thc}>{t(`${k}.col.name`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.unit`)}</th><th className={`${thc} text-center`}>{t(`${k}.inv.system`)}</th><th className={`${thc} text-center`}>{t(`${k}.inv.actual`)}</th><th className={`${thc} text-right`}>{t(`${k}.inv.diff`)}</th></tr></thead>
              <tbody>{d?.items.map((x) => { const v = act[x.id]; const diff = v === undefined || v === "" ? null : Number(v) - x.qty; return (
                <tr key={x.id} className="border-b border-slate-50">
                  <td className={tdc}><span className="mr-2">{emo(x.name)}</span>{x.name}</td><td className={`${tdc} text-center`}>{x.unit}</td><td className={`${tdc} text-center`}>{qty(x.qty)}</td>
                  <td className={`${tdc} text-center`}><input type="number" min={0} step="0.1" value={v ?? ""} onChange={(e) => setAct({ ...act, [x.id]: e.target.value })} className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-center" /></td>
                  <td className={`${tdc} text-right font-medium ${diff === null || diff === 0 ? "" : diff > 0 ? "text-brand-700" : "text-red-600"}`}>{diff === null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)}`}</td>
                </tr>); })}</tbody>
            </table>
          </div>
          <div className="flex justify-end pt-3"><PrimaryButton onClick={save}>{t(`${k}.inv.save`)}</PrimaryButton></div>
        </Card>
        <Card>
          <CardTitle small>{t(`${k}.inv.history`)}</CardTitle>
          {hist.length === 0 && <p className="text-slate-500">{t(`${k}.none`)}</p>}
          <ul className="space-y-2 text-[13.5px]">{hist.map((h) => <li key={h.id} className="rounded-xl px-3 py-2 ring-1 ring-slate-200"><div className="flex justify-between"><b>{dt(h.at)}</b><span className={h.diff < 0 ? "text-red-600" : "text-brand-700"}>{fmtMoney(h.diff)}</span></div><div className="text-slate-600">{h.user} · {t(`${k}.inv.lines`, { n: h.items.length })}</div></li>)}</ul>
        </Card>
      </div>
    </Page>
  );
}

export function SuppliersPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<SSupplier[]>([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", contact: "", phone: "", category: "" });
  const load = useCallback(() => storeApi.suppliers().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const save = async () => { try { await storeApi.addSupplier(f); setOpen(false); setF({ name: "", contact: "", phone: "", category: "" }); await load(); showToast(t(`${k}.move.saved`)); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<Truck />} title={t(`${k}.menu.suppliers`)} sub={t(`${k}.sup.sub`)}>
      <Card>
        <div className="mb-2 flex justify-end"><PrimaryButton onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t(`${k}.sup.add`)}</PrimaryButton></div>
        <table className="w-full text-[14px]">
          <thead><tr className="border-b border-slate-100"><th className={thc}>#</th><th className={thc}>{t(`${k}.sup.name`)}</th><th className={thc}>{t(`${k}.col.category`)}</th><th className={thc}>{t(`${k}.sup.contact`)}</th><th className={thc}>{t(`${k}.sup.phone`)}</th><th className={`${thc} text-center`}>{t(`${k}.sup.rating`)}</th><th className={`${thc} text-center`}>{t(`${k}.sup.orders`)}</th><th className={`${thc} text-right`}>{t(`${k}.sup.total`)}</th></tr></thead>
          <tbody>{rows.map((s, n) => <tr key={s.id} className="border-b border-slate-50"><td className="px-2 py-2">{n + 1}</td><td className="px-2 py-2 font-medium">{s.name}</td><td className="px-2 py-2">{s.category ?? "—"}</td><td className="px-2 py-2">{s.contact ?? "—"}</td><td className="px-2 py-2">{s.phone ?? "—"}</td><td className="px-2 py-2 text-center">⭐ {s.rating}</td><td className="px-2 py-2 text-center">{s.orders}</td><td className="px-2 py-2 text-right">{fmtMoney(s.total)}</td></tr>)}</tbody>
        </table>
      </Card>
      {open && <Modal title={t(`${k}.sup.add`)} onClose={() => setOpen(false)}>
        {(["name", "contact", "phone", "category"] as const).map((key) => <Row key={key} label={key === "category" ? t(`${k}.col.category`) : t(`${k}.sup.${key}`)}><input value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} className={inputCls} /></Row>)}
        <div className="mt-4 flex justify-end"><PrimaryButton onClick={save} disabled={f.name.trim().length < 2}>{t(`${k}.move.save`)}</PrimaryButton></div>
      </Modal>}
    </Page>
  );
}

export function OrdersPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useStore();
  const [rows, setRows] = useState<SPO[]>([]);
  const [sups, setSups] = useState<SSupplier[]>([]);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ supplierId: "", expected: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), lines: [{ productId: "", qty: "", price: "" }] });
  const loadO = useCallback(() => storeApi.orders().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { loadO(); storeApi.suppliers().then((r) => setSups(r.rows)).catch(() => {}); }, [loadO]);
  const set = async (id: number, status: string) => { try { await storeApi.setOrder(id, status); await Promise.all([loadO(), load()]); showToast(t(`${k}.move.saved`)); } catch { showToast(t("manager.common.error")); } };
  const lines = f.lines.filter((l) => l.productId && Number(l.qty) > 0);
  const create = async () => {
    try { await storeApi.addOrder({ supplierId: Number(f.supplierId), expected: f.expected, items: lines.map((l) => ({ productId: Number(l.productId), qty: Number(l.qty), price: Number(l.price) || 0 })) }); setOpen(false); setF({ ...f, supplierId: "", lines: [{ productId: "", qty: "", price: "" }] }); await loadO(); showToast(t(`${k}.po.created`)); } catch { showToast(t("manager.common.error")); }
  };
  const next: Record<string, [string, string][]> = { pending: [["approved", "approve"], ["cancelled", "cancel"]], approved: [["in_progress", "send"], ["cancelled", "cancel"]], in_progress: [["received", "receive"]] };
  const setLine = (i: number, patch: Partial<(typeof f.lines)[number]>) => setF({ ...f, lines: f.lines.map((l, n) => (n === i ? { ...l, ...patch } : l)) });
  return (
    <Page icon={<ShoppingCart />} title={t(`${k}.menu.orders`)} sub={t(`${k}.po.sub`)}>
      <Card>
        <div className="mb-2 flex justify-end"><PrimaryButton onClick={() => setOpen(true)}><Plus className="h-4 w-4" />{t(`${k}.po.add`)}</PrimaryButton></div>
        <table className="w-full text-[14px]">
          <thead><tr className="border-b border-slate-100"><th className={thc}>№</th><th className={thc}>{t(`${k}.col.supplier`)}</th><th className={thc}>{t(`${k}.col.product`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.sum`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.expected`)}</th><th className={`${thc} text-center`}>{t(`${k}.col.status`)}</th><th /></tr></thead>
          <tbody>{rows.map((o) => (
            <tr key={o.id} className="border-b border-slate-50">
              <td className="px-2 py-2">{o.id}</td><td className="px-2 py-2 font-medium">{o.supplier}</td><td className="max-w-[340px] truncate px-2 py-2 text-slate-700">{o.items.map((i) => `${i.name} ${i.qty}`).join(", ")}</td>
              <td className="px-2 py-2 text-right">{fmtMoney(o.total)}</td><td className="px-2 py-2 text-center">{fmtDayShort(o.expected)}</td><td className="px-2 py-2 text-center"><PoPill s={o.status} /></td>
              <td className="px-2 py-2 text-right whitespace-nowrap">{(next[o.status] ?? []).map(([s, l]) => <button key={s} onClick={() => set(o.id, s)} className={`ml-1.5 rounded-lg px-2.5 py-1 text-[12.5px] font-medium ring-1 ${s === "cancelled" ? "text-red-600 ring-red-200 hover:bg-red-50" : "text-brand-700 ring-brand-200 hover:bg-brand-50"}`}>{t(`${k}.po.${l}`)}</button>)}</td>
            </tr>
          ))}</tbody>
        </table>
      </Card>
      {open && <Modal title={t(`${k}.po.add`)} onClose={() => setOpen(false)}>
        <Row label={t(`${k}.col.supplier`)}><Select value={f.supplierId} onChange={(e) => setF({ ...f, supplierId: e.target.value })}><option value="">—</option>{sups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Row>
        <Row label={t(`${k}.col.expected`)}><input type="date" value={f.expected} onChange={(e) => setF({ ...f, expected: e.target.value })} className={inputCls} /></Row>
        <div className="mt-2 space-y-2">{f.lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_90px_120px] gap-2">
            <Select value={l.productId} onChange={(e) => { const p = d?.items.find((x) => x.id === Number(e.target.value)); setLine(i, { productId: e.target.value, price: p ? String(p.cost) : "" }); }}><option value="">{t(`${k}.col.product`)}</option>{d?.items.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</Select>
            <input type="number" placeholder={t(`${k}.move.qty`)} value={l.qty} onChange={(e) => setLine(i, { qty: e.target.value })} className={inputCls} />
            <input type="number" placeholder={t(`${k}.po.price`)} value={l.price} onChange={(e) => setLine(i, { price: e.target.value })} className={inputCls} />
          </div>
        ))}</div>
        <div className="mt-3 flex items-center justify-between">
          <GhostButton onClick={() => setF({ ...f, lines: [...f.lines, { productId: "", qty: "", price: "" }] })}><Plus className="h-4 w-4" />{t(`${k}.po.addLine`)}</GhostButton>
          <b>{fmtMoney(lines.reduce((a, l) => a + Number(l.qty) * (Number(l.price) || 0), 0))}</b>
        </div>
        <div className="mt-4 flex justify-end"><PrimaryButton onClick={create} disabled={!f.supplierId || !lines.length}>{t(`${k}.move.save`)}</PrimaryButton></div>
      </Modal>}
    </Page>
  );
}

export function HistoryPage() {
  const { t } = useTranslation();
  const [type, setType] = useState("all");
  const [page, setPage] = useState(1);
  const [r, setR] = useState<{ total: number; limit: number; rows: SMove[] }>({ total: 0, limit: 12, rows: [] });
  useEffect(() => { storeApi.moves(type, page).then(setR).catch(() => {}); }, [type, page]);
  return (
    <Page icon={<History />} title={t(`${k}.menu.history`)} sub={t(`${k}.hist.sub`)}>
      <Card>
        <div className="mb-2 flex gap-2">{["all", "in", "out", "writeoff"].map((x) => <button key={x} onClick={() => { setType(x); setPage(1); }} className={`rounded-xl px-4 py-1.5 text-[14px] font-medium ring-1 ${type === x ? "bg-brand-700 text-white ring-brand-700" : "ring-slate-200"}`}>{t(`${k}.type.${x}`)}</button>)}</div>
        <MovesTable rows={r.rows} />
        <Pager page={page} total={r.total} limit={r.limit} onPage={setPage} />
      </Card>
    </Page>
  );
}

export function StoreReportPage() {
  const { t } = useTranslation();
  const [r, setR] = useState<Awaited<ReturnType<typeof storeApi.report>> | null>(null);
  useEffect(() => { storeApi.report().then(setR).catch(() => {}); }, []);
  return (
    <Page icon={<FileBarChart2 />} title={t(`${k}.menu.report`)} sub={t(`${k}.rep.sub`)}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.rep.totalIn`)} value={fmtMoney(r?.totalIn ?? 0)} Icon={ArrowDown} tone="green" />
        <Stat label={t(`${k}.rep.totalOut`)} value={fmtMoney(r?.totalOut ?? 0)} Icon={ArrowUp} tone="red" />
        <Stat label={t(`${k}.rep.writeoff`)} value={fmtMoney(r?.writeoff ?? 0)} Icon={TriangleAlert} tone="orange" />
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <Card>
          <CardTitle small right={<button onClick={() => window.print()} className="flex items-center gap-1 text-[13px] text-brand-700"><Printer className="h-4 w-4" />{t(`${k}.rep.print`)}</button>}>{t(`${k}.rep.chart`)}</CardTitle>
          <Bars height={260} fmt={fmtMoney} data={Array.from({ length: 14 }, (_, i) => { const day = new Date(Date.now() - (13 - i) * 864e5).toLocaleDateString("sv-SE", { timeZone: "Asia/Tashkent" }); const x = r?.days.find((y) => y.day === day); return { label: fmtDayShort(day), value: x?.in ?? 0, value2: x?.out ?? 0 }; })} />
        </Card>
        <Card>
          <CardTitle small>{t(`${k}.rep.top`)}</CardTitle>
          <table className="w-full text-[14px]"><tbody>{r?.top.map((x, n) => <tr key={x.name} className="border-b border-slate-50"><td className="py-1.5">{n + 1}</td><td className="py-1.5"><span className="mr-2">{emo(x.name)}</span>{x.name}</td><td className="py-1.5 text-right">{qty(x.qty)} {x.unit}</td><td className="py-1.5 text-right font-medium">{fmtMoney(x.value)}</td></tr>)}</tbody></table>
        </Card>
      </div>
    </Page>
  );
}

export function AlertsPage() {
  const { t } = useTranslation();
  const { d } = useStore();
  return (
    <Page icon={<Bell />} title={t(`${k}.menu.alerts`)} sub={t(`${k}.al.sub`)}>
      <Card className="max-w-4xl"><AlertList list={d?.alerts ?? []} action /></Card>
    </Page>
  );
}

export function StoreSettingsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const g = (key: string, def: string) => localStorage.getItem(`store.${key}`) ?? def;
  const [v, setV] = useState({ days: g("days", "3"), fefo: g("fefo", "1") === "1", auto: g("auto", "1") === "1", notify: g("notify", "1") === "1" });
  const save = () => { localStorage.setItem("store.days", v.days); (["fefo", "auto", "notify"] as const).forEach((x) => localStorage.setItem(`store.${x}`, v[x] ? "1" : "0")); showToast(t(`${k}.set.saved`)); };
  return (
    <Page icon={<Settings />} title={t(`${k}.menu.settings`)} sub={t(`${k}.set.sub`)}>
      <Card className="max-w-2xl space-y-2">
        <Row label={t(`${k}.set.days`)}><Select value={v.days} onChange={(e) => setV({ ...v, days: e.target.value })} className="w-40">{["1", "3", "5", "7"].map((x) => <option key={x}>{x}</option>)}</Select></Row>
        <Row label={t(`${k}.set.fefo`)}><Switch on={v.fefo} onChange={(x) => setV({ ...v, fefo: x })} label="fefo" /></Row>
        <Row label={t(`${k}.set.auto`)}><Switch on={v.auto} onChange={(x) => setV({ ...v, auto: x })} label="auto" /></Row>
        <Row label={t(`${k}.set.notify`)}><Switch on={v.notify} onChange={(x) => setV({ ...v, notify: x })} label="notify" /></Row>
        <div className="flex justify-end pt-2"><PrimaryButton onClick={save}>{t("manager.common.save")}</PrimaryButton></div>
      </Card>
    </Page>
  );
}
