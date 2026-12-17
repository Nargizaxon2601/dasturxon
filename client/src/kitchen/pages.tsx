import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlarmClock, BarChart3, Bell, CheckCircle2, ChefHat, Clock, Clock3, CookingPot, FileBarChart2, Gauge, MessageCircle, MessageSquare, NotebookText, Package, PackageSearch,
  Play, Send, Settings, ShoppingBasket, TriangleAlert, Undo2, Utensils, UtensilsCrossed,
} from "lucide-react";
import { Card, CardTitle, IconTile } from "../admin/components/Card";
import { inputCls, Pill, PrimaryButton, Row, Select, Switch } from "../admin/components/Controls";
import { Modal } from "../admin/components/Modal";
import { catalogApi, type DishDetail } from "../lib/api";
import { kitchenApi, type KDash, type KDish, type KOrder } from "../lib/kitchenApi";
import { fmtDayShort, fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { Bars, MTopbar, Stat } from "../manager/ui";

const k = "kitchen";

function useKitchen() {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [d, setD] = useState<KDash | null>(null);
  const load = useCallback(() => kitchenApi.dashboard().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => {
    load();
    const sec = Number(localStorage.getItem("kitchen.refresh") ?? "30");
    const id = window.setInterval(load, Math.max(10, sec) * 1000);
    return () => window.clearInterval(id);
  }, [load]);
  const set = async (id: number, status: string) => { try { await kitchenApi.setStatus(id, status); await load(); } catch { showToast(t("manager.common.error")); } };
  return { d, load, set };
}

const Thumb = ({ src, size = 28 }: { src: string | null; size?: number }) =>
  src ? <img src={src} alt="" className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} /> : <span className="flex shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600" style={{ width: size, height: size }}><Utensils className="h-3.5 w-3.5" /></span>;

function OrderCard({ o, onSet }: { o: KOrder; onSet: (id: number, s: string) => void }) {
  const { t } = useTranslation();
  const ring = o.status === "new" ? "ring-brand-500/40" : o.status === "ready" ? "ring-brand-500/30 bg-brand-500/[0.04]" : "ring-slate-200";
  return (
    <div className={`rounded-xl bg-white p-2.5 ring-1 ${ring} ${o.late ? "!ring-2 !ring-red-400" : ""}`}>
      <div className="flex items-center gap-3 text-[13.5px]">
        <b>№{o.id}</b>
        <b>{o.table ? t(`${k}.table`, { n: o.table }) : t(`${k}.${o.type === "delivery" ? "delivery" : "takeaway"}`)}</b>
        <span className="ml-auto flex items-center gap-1 text-slate-700"><Clock className="h-3.5 w-3.5" />{o.time}</span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {o.items.map((i, n) => (
          <li key={n} className="flex items-center gap-2 text-[13.5px]">
            <Thumb src={i.image} /><span className="flex-1 truncate">{i.name}</span>
            {n === 0 && o.status === "preparing" ? <span className={`rounded-md px-1.5 py-0.5 text-[12px] ${o.late ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}><AlarmClock className="mr-0.5 inline h-3 w-3" />{o.late ? t(`${k}.late`) : t(`${k}.min`, { n: o.left })}</span> : <b>x{i.qty}</b>}
          </li>
        ))}
      </ul>
      {o.status === "preparing" && (
        <div className="mt-2 flex items-center gap-2">
          <div className="h-2 flex-1 rounded-full bg-slate-100"><div className={`h-full rounded-full ${o.late ? "bg-red-500" : "bg-brand-600"}`} style={{ width: `${o.progress}%` }} /></div>
          <b className="w-10 text-right text-[13px]">{o.progress}%</b>
          <button onClick={() => onSet(o.id, "ready")} className="rounded-lg bg-brand-700 px-2 py-1 text-[12px] font-semibold text-white">{t(`${k}.done`)}</button>
        </div>
      )}
      {o.status === "new" && <button onClick={() => onSet(o.id, "preparing")} className="mt-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500/12 text-[14px] font-semibold text-brand-800 hover:bg-brand-500/20"><Play className="h-4 w-4" />{t(`${k}.start`)}</button>}
      {o.status === "ready" && (
        <div className="mt-2 flex gap-1.5">
          <button onClick={() => onSet(o.id, "completed")} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand-500/12 text-[14px] font-semibold text-brand-800 hover:bg-brand-500/20"><CheckCircle2 className="h-4 w-4" />{t(`${k}.serve`)}</button>
          <button onClick={() => onSet(o.id, "preparing")} title={t(`${k}.back`)} className="rounded-lg px-2 text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50"><Undo2 className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

function Column({ title, Icon, tone, list, onSet, max }: { title: string; Icon: typeof Bell; tone: string; list: KOrder[]; onSet: (id: number, s: string) => void; max: string }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-white p-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
      <div className="mb-2 flex items-center gap-2 px-1 text-[17px] font-bold"><Icon className={`h-5 w-5 ${tone}`} />{title} ({list.length})</div>
      <div className="space-y-2 overflow-y-auto pr-0.5" style={{ maxHeight: max }}>{list.map((o) => <OrderCard key={o.id} o={o} onSet={onSet} />)}</div>
    </div>
  );
}

function Board({ d, set, tab, max }: { d: KDash | null; set: (id: number, s: string) => void; tab: string; max: string }) {
  const { t } = useTranslation();
  const q = (d?.queue ?? []).filter((o) => tab !== "late" || o.late);
  const cols = ([["new", Bell, "text-brand-600"], ["preparing", CookingPot, "text-amber-500"], ["ready", CheckCircle2, "text-brand-600"]] as const).filter(([s]) => tab === "all" || tab === "late" || tab === s);
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
      {cols.map(([s, Icon, tone]) => <Column key={s} title={t(`${k}.col.${s}`)} Icon={Icon} tone={tone} list={q.filter((o) => o.status === s)} onSet={set} max={max} />)}
    </div>
  );
}

function Tabs({ d, tab, setTab }: { d: KDash | null; tab: string; setTab: (s: string) => void }) {
  const { t } = useTranslation();
  const n = (s: string) => (s === "all" ? d?.queue.length : s === "late" ? d?.cards.late : d?.queue.filter((o) => o.status === s).length) ?? 0;
  const Ic: Record<string, typeof Bell> = { all: Utensils, new: Bell, preparing: CookingPot, ready: CheckCircle2, late: Clock };
  return (
    <div className="flex gap-2">
      {["all", "new", "preparing", "ready", "late"].map((s) => { const I = Ic[s]; return (
        <button key={s} onClick={() => setTab(s)} className={`flex items-center gap-2 rounded-xl px-5 py-2 text-[14.5px] font-medium ring-1 ${tab === s ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200"}`}>
          {s !== "all" && <I className={`h-4 w-4 ${tab === s ? "" : s === "late" ? "text-red-500" : "text-brand-600"}`} />}{t(`${k}.tabs.${s}`)} ({n(s)})
        </button>
      ); })}
    </div>
  );
}

export function KitchenDashboard() {
  const { t } = useTranslation();
  const { d, set } = useKitchen();
  const [tab, setTab] = useState("all");
  const c = d?.cards;
  const cards = c ? [
    { key: "total", v: `${c.total} ${t(`${k}.pcs`)}`, Icon: ShoppingBasket, tone: "purple" as const },
    { key: "preparing", v: `${c.preparing} ${t(`${k}.pcs`)}`, Icon: CookingPot, tone: "green" as const },
    { key: "ready", v: `${c.ready} ${t(`${k}.pcs`)}`, Icon: ChefHat, tone: "orange" as const },
    { key: "late", v: `${c.late} ${t(`${k}.pcs`)}`, Icon: AlarmClock, tone: "red" as const },
    { key: "avg", v: t(`${k}.min`, { n: c.avg }), Icon: CheckCircle2, tone: "green" as const },
    { key: "efficiency", v: `${c.efficiency}%`, Icon: BarChart3, tone: "purple" as const },
  ] : [];
  const emo = (name: string) => (/go.?sht|mol|qo.?y/i.test(name) ? "🥩" : /guruch/i.test(name) ? "🍚" : /piyoz/i.test(name) ? "🧅" : /yog/i.test(name) ? "🫒" : /sabzi/i.test(name) ? "🥕" : /pomidor/i.test(name) ? "🍅" : /un\b|un$/i.test(name) ? "🌾" : "📦");
  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<ChefHat className="text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} date={false} clock /></div>
      <div className="grid grid-cols-6 gap-3">
        {cards.map((x) => (
          <div key={x.key} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={x.tone} size="md"><x.Icon className="h-7 w-7" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{t(`${k}.cards.${x.key}`)}</div><div className="text-[21px] font-bold whitespace-nowrap">{x.v}</div></div>
          </div>
        ))}
      </div>
      <Tabs d={d} tab={tab} setTab={setTab} />
      <div className="grid grid-cols-[1fr_330px] gap-3">
        <Board d={d} set={set} tab={tab} max="calc(var(--vh) - 470px)" />
        <div className="space-y-3">
          <Card className="py-3">
            <CardTitle small><UtensilsCrossed className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.cooking`)}</CardTitle>
            <table className="w-full text-[13.5px]">
              <thead><tr className="bg-slate-50 text-slate-700"><th className="px-1.5 py-1 text-left">{t(`${k}.dish`)}</th><th className="px-1.5 py-1">{t(`${k}.qty`)}</th><th className="px-1.5 py-1 text-right">{t(`${k}.left`)}</th></tr></thead>
              <tbody>
                {d?.cooking.length === 0 && <tr><td colSpan={3} className="py-3 text-center text-slate-500">{t(`${k}.none`)}</td></tr>}
                {d?.cooking.slice(0, 5).map((x) => <tr key={x.name}><td className="px-1.5 py-1"><span className="flex items-center gap-2"><Thumb src={x.image} size={24} />{x.name}</span></td><td className="px-1.5 py-1 text-center">{x.qty}</td><td className="px-1.5 py-1 text-right"><span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[12px] text-amber-700">{t(`${k}.min`, { n: x.left })}</span></td></tr>)}
              </tbody>
            </table>
          </Card>
          <Card className="py-3">
            <CardTitle small extra={t(`${k}.today`)}><BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.kpi`)}</CardTitle>
            <ul className="space-y-2 text-[14px]">
              {d && ([["dishes", ChefHat, `${d.stats.dishes} ${t(`${k}.pcs`)}`, "text-brand-700"], ["avg", Clock, t(`${k}.min`, { n: d.stats.avg }), "text-brand-700"], ["onTime", CheckCircle2, `${d.stats.onTime}%`, "text-brand-700"], ["late", TriangleAlert, `${d.stats.late} ${t(`${k}.pcs`)}`, "text-red-600"]] as const).map(([key, I, v, cls]) => (
                <li key={key} className="flex items-center gap-2"><I className={`h-5 w-5 ${key === "late" ? "text-red-500" : "text-brand-600"}`} /><span className="flex-1">{t(`${k}.k.${key}`)}</span><b className={cls}>{v}</b></li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <Card className="py-3">
          <CardTitle small extra={t(`${k}.soon`)} right={<Link to="/kitchen/supply" className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>}><Package className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.supply`)}</CardTitle>
          <div className="grid grid-cols-4 gap-2">
            {d?.low.length === 0 && <p className="col-span-4 text-slate-500">{t(`${k}.none`)}</p>}
            {d?.low.slice(0, 4).map((x) => <div key={x.id} className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 ring-slate-200"><span className="text-[26px]">{emo(x.name)}</span><div className="min-w-0"><div className="truncate text-[13.5px] font-medium">{x.name}</div><b className="text-[15px] text-red-600">{x.qty} {x.unit} <TriangleAlert className="inline h-4 w-4" /></b></div></div>)}
          </div>
        </Card>
        <Card className="py-3">
          <CardTitle small><MessageCircle className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.messages`)}</CardTitle>
          <ul className="space-y-1.5 text-[13.5px]">{d?.messages.slice(0, 2).map((m) => <li key={m.id} className="flex items-center gap-2 rounded-lg bg-amber-50 px-2 py-1"><Bell className="h-4 w-4 shrink-0 text-amber-500" /><span className="flex-1 truncate"><b>{m.role}{m.role !== m.author ? ` (${m.author})` : ""}:</b> {m.text}</span><span className="text-slate-500">{m.at.slice(11, 16)}</span></li>)}</ul>
        </Card>
      </div>
    </div>
  );
}

function Page({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return <div className="space-y-4"><MTopbar icon={icon} title={title} subtitle={sub} date={false} clock />{children}</div>;
}

export function KitchenOrders({ only }: { only?: "preparing" | "ready" }) {
  const { t } = useTranslation();
  const { d, set } = useKitchen();
  const [tab, setTab] = useState<string>(only ?? "all");
  return (
    <Page icon={only === "ready" ? <CheckCircle2 /> : only ? <CookingPot /> : <ChefHat />} title={t(`${k}.menu.${only ?? "orders"}`)} sub={t(`${k}.subtitle`)}>
      {!only && <Tabs d={d} tab={tab} setTab={setTab} />}
      <Board d={d} set={set} tab={tab} max="calc(var(--vh) - 230px)" />
    </Page>
  );
}

export function DishesPage({ mode }: { mode: "list" | "times" }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<KDish[]>([]);
  const load = useCallback(() => kitchenApi.dishes().then((r) => setRows(r.rows)).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  const toggle = async (x: KDish) => { try { await kitchenApi.stop(x.id, x.available); await load(); showToast(t("manager.common.saved")); } catch { showToast(t("admin.common.forbidden")); } };
  const stopped = rows.filter((r) => !r.available).length;
  return (
    <Page icon={mode === "list" ? <UtensilsCrossed /> : <Clock3 />} title={t(`${k}.menu.${mode === "list" ? "dishes" : "times"}`)} sub={t(`${k}.${mode === "list" ? "dishes" : "times"}.subtitle`)}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.menu.dishes`)} value={String(rows.length)} unit={t(`${k}.pcs`)} Icon={UtensilsCrossed} tone="green" />
        <Stat label={t(`${k}.dishes.stopped`)} value={String(stopped)} unit={t(`${k}.pcs`)} Icon={TriangleAlert} tone="red" />
        <Stat label={t(`${k}.dishes.today`)} value={fmtNum(rows.reduce((a, r) => a + r.today, 0))} unit={t(`${k}.pcs`)} Icon={ChefHat} tone="orange" />
      </div>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">
            <th className="px-2 py-2">{t(`${k}.dish`)}</th><th className="px-2 py-2">{t(`${k}.dishes.category`)}</th><th className="px-2 py-2">{t(`${k}.dishes.prep`)}</th>
            {mode === "times" ? <><th className="px-2 py-2">{t(`${k}.times.actual`)}</th><th className="px-2 py-2">{t(`${k}.times.diff`)}</th></> : <><th className="px-2 py-2">{t(`${k}.dishes.today`)}</th><th className="px-2 py-2">{t(`${k}.dishes.week`)}</th></>}
            <th className="px-2 py-2">{t(`${k}.dishes.status`)}</th>{mode === "list" && <th />}
          </tr></thead>
          <tbody>{rows.map((x) => (
            <tr key={x.id} className="border-b border-slate-100">
              <td className="px-2 py-1.5"><span className="flex items-center gap-2"><Thumb src={x.image} size={32} /><b>{x.name}</b><span className="text-[12px] text-slate-500">{x.code}</span></span></td>
              <td className="px-2 py-1.5">{x.category}</td><td className="px-2 py-1.5">{t(`${k}.min`, { n: x.prep })}</td>
              {mode === "times" ? <><td className="px-2 py-1.5">{t(`${k}.min`, { n: x.actual })}</td><td className={`px-2 py-1.5 font-semibold ${x.actual > x.prep ? "text-red-600" : "text-brand-700"}`}>{x.actual - x.prep > 0 ? "+" : ""}{x.actual - x.prep}</td></>
                : <><td className="px-2 py-1.5">{x.today}</td><td className="px-2 py-1.5">{x.week}</td></>}
              <td className="px-2 py-1.5">{mode === "times" ? <Pill tone={x.actual > x.prep ? "red" : "green"}>{t(`${k}.times.${x.actual > x.prep ? "slow" : "ok"}`)}</Pill> : <Pill tone={x.available ? "green" : "red"} dot>{t(`${k}.dishes.${x.available ? "available" : "stopped"}`)}</Pill>}</td>
              {mode === "list" && <td className="px-2 py-1.5 text-right"><button onClick={() => toggle(x)} className={`rounded-lg px-3 py-1 text-[13px] font-medium ring-1 ${x.available ? "text-red-600 ring-red-200 hover:bg-red-50" : "text-brand-700 ring-brand-200 hover:bg-brand-50"}`}>{t(`${k}.dishes.${x.available ? "stop" : "unstop"}`)}</button></td>}
            </tr>
          ))}</tbody>
        </table>
      </Card>
    </Page>
  );
}

export function RecipesPage() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<KDish[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [det, setDet] = useState<DishDetail | null>(null);
  useEffect(() => { kitchenApi.dishes().then((r) => { setRows(r.rows); setSel(r.rows[0]?.id ?? null); }).catch(() => {}); }, []);
  useEffect(() => { if (sel) catalogApi.dish(sel).then(setDet).catch(() => setDet(null)); }, [sel]);
  return (
    <Page icon={<NotebookText />} title={t(`${k}.menu.recipes`)} sub={t(`${k}.recipes.subtitle`)}>
      <div className="grid grid-cols-[300px_1fr] gap-4">
        <Card className="max-h-[calc(var(--vh)-150px)] overflow-y-auto">
          <ul className="space-y-1">{rows.map((x) => <li key={x.id}><button onClick={() => setSel(x.id)} className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[14px] ${sel === x.id ? "bg-brand-500/12 font-semibold" : "hover:bg-slate-50"}`}><Thumb src={x.image} size={30} />{x.name}</button></li>)}</ul>
        </Card>
        <Card>
          {det ? (
            <div className="flex gap-6">
              <div className="w-64 shrink-0">
                {det.dish.image ? <img src={det.dish.image} alt="" className="h-44 w-full rounded-2xl object-cover" /> : <div className="flex h-44 items-center justify-center rounded-2xl bg-slate-50"><Utensils className="h-10 w-10 text-slate-300" /></div>}
                <h2 className="mt-3 text-[22px] font-bold">{det.dish.name}</h2>
                <p className="text-slate-600">{det.dish.category} · {det.dish.unit}</p>
                <div className="mt-3 space-y-1 text-[14px]"><div>{t(`${k}.recipes.prep`)}: <b>{t(`${k}.min`, { n: det.dish.prepMinutes ?? 0 })}</b></div><div>{t(`${k}.recipes.kcal`)}: <b>{det.dish.calories ?? "—"}</b></div></div>
                {det.dish.description && <p className="mt-3 text-[14px] text-slate-700">{det.dish.description}</p>}
              </div>
              <table className="h-fit flex-1 text-[14.5px]">
                <thead><tr className="bg-slate-50 text-left"><th className="px-3 py-2">#</th><th className="px-3 py-2">{t(`${k}.recipes.product`)}</th><th className="px-3 py-2">{t(`${k}.recipes.norm`)}</th><th className="px-3 py-2 text-right">{t(`${k}.recipes.cost`)}</th></tr></thead>
                <tbody>{det.recipe.map((r, i) => <tr key={r.productId} className="border-b border-slate-100"><td className="px-3 py-2">{i + 1}</td><td className="px-3 py-2 font-medium">{r.name}</td><td className="px-3 py-2">{r.qty} {r.unit}</td><td className="px-3 py-2 text-right">{fmtNum(r.qty * r.cost)}</td></tr>)}</tbody>
              </table>
            </div>
          ) : <p className="text-slate-500">{t(`${k}.recipes.pick`)}</p>}
        </Card>
      </div>
    </Page>
  );
}

export function SupplyPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useKitchen();
  const [req, setReq] = useState<{ name: string; unit: string; qty: number } | null>(null);
  const send = async () => { if (!req) return; try { await kitchenApi.message(t(`${k}.sup.msg`, req)); setReq(null); showToast(t(`${k}.sup.sent`)); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<PackageSearch />} title={t(`${k}.menu.supply`)} sub={t(`${k}.sup.subtitle`)}>
      <Card>
        <table className="w-full text-[14.5px]">
          <thead><tr className="bg-slate-50 text-left"><th className="px-3 py-2">{t(`${k}.recipes.product`)}</th><th className="px-3 py-2">{t(`${k}.sup.have`)}</th><th className="px-3 py-2">{t(`${k}.sup.min`)}</th><th className="px-3 py-2">%</th><th /></tr></thead>
          <tbody>
            {d?.low.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">{t(`${k}.none`)}</td></tr>}
            {d?.low.map((x) => (
              <tr key={x.id} className="border-b border-slate-100">
                <td className="px-3 py-2 font-semibold">{x.name}</td><td className="px-3 py-2 text-red-600">{x.qty} {x.unit}</td><td className="px-3 py-2">{x.min} {x.unit}</td>
                <td className="px-3 py-2"><div className="h-2 w-40 rounded-full bg-slate-100"><div className="h-full rounded-full bg-red-500" style={{ width: `${Math.min(100, (x.qty / x.min) * 100)}%` }} /></div></td>
                <td className="px-3 py-2 text-right"><PrimaryButton className="h-9" onClick={() => setReq({ name: x.name, unit: x.unit, qty: Math.ceil(x.min * 2 - x.qty) })}><Send className="h-4 w-4" />{t(`${k}.sup.request`)}</PrimaryButton></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {req && (
        <Modal title={`${t(`${k}.sup.request`)}: ${req.name}`} onClose={() => setReq(null)} width="max-w-sm">
          <label className="text-[14px]">{t(`${k}.sup.qty`)} ({req.unit})<input type="number" min={1} value={req.qty} onChange={(e) => setReq({ ...req, qty: Number(e.target.value) })} className={`${inputCls} mt-1`} /></label>
          <div className="mt-4 flex justify-end"><PrimaryButton onClick={send}><Send className="h-4 w-4" />{t(`${k}.msg.send`)}</PrimaryButton></div>
        </Modal>
      )}
    </Page>
  );
}

export function KReportPage() {
  const { t } = useTranslation();
  const [r, setR] = useState<Awaited<ReturnType<typeof kitchenApi.report>> | null>(null);
  useEffect(() => { kitchenApi.report().then(setR).catch(() => {}); }, []);
  return (
    <Page icon={<FileBarChart2 />} title={t(`${k}.menu.report`)} sub={t(`${k}.rep.subtitle`)}>
      <div className="grid grid-cols-5 gap-3">
        <Stat label={t(`${k}.rep.orders`)} value={String(r?.orders ?? 0)} unit={t(`${k}.pcs`)} Icon={ShoppingBasket} tone="purple" />
        <Stat label={t(`${k}.k.dishes`)} value={String(r?.dishes ?? 0)} unit={t(`${k}.pcs`)} Icon={ChefHat} tone="green" />
        <Stat label={t(`${k}.k.avg`)} value={t(`${k}.min`, { n: r?.avg ?? 0 })} Icon={Clock} tone="blue" />
        <Stat label={t(`${k}.k.onTime`)} value={`${r?.onTime ?? 0}%`} Icon={Gauge} tone="orange" />
        <Stat label={t(`${k}.rep.cancelled`)} value={String(r?.cancelled ?? 0)} unit={t(`${k}.pcs`)} Icon={TriangleAlert} tone="red" />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Card><CardTitle>{t(`${k}.rep.hours`)}</CardTitle><Bars height={220} data={(r?.hours ?? []).map((h) => ({ label: h.hour, value: h.orders }))} /></Card>
        <Card><CardTitle>{t(`${k}.rep.cats`)}</CardTitle><ul className="space-y-2.5 text-[14px]">{r?.categories.map((c) => { const max = Math.max(1, ...r.categories.map((x) => x.qty)); return <li key={c.name}><div className="flex justify-between"><span>{c.name}</span><b>{c.qty}</b></div><div className="mt-1 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(c.qty / max) * 100}%` }} /></div></li>; })}</ul></Card>
        <Card><CardTitle>{t(`${k}.rep.week`)}</CardTitle><Bars height={220} color="#f5a01a" data={(r?.week ?? []).map((w) => ({ label: fmtDayShort(w.day), value: w.dishes }))} /></Card>
      </div>
    </Page>
  );
}

export function MessagesPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { d, load } = useKitchen();
  const [text, setText] = useState("");
  const send = async () => { if (!text.trim()) return; try { await kitchenApi.message(text); setText(""); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<MessageSquare />} title={t(`${k}.menu.messages`)} sub={t(`${k}.msg.subtitle`)}>
      <Card className="max-w-3xl">
        <ul className="max-h-[calc(var(--vh)-300px)] space-y-2 overflow-y-auto">
          {d?.messages.map((m) => (
            <li key={m.id} className="flex gap-3 rounded-xl bg-slate-50 px-3 py-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-[13px] font-bold text-brand-800">{m.author[0]}</span>
              <div className="flex-1 text-[14.5px]"><div><b>{m.author}</b> <span className="text-[12.5px] text-slate-500">· {m.role} · {m.at.slice(0, 16)}</span></div>{m.text}</div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={t(`${k}.msg.placeholder`)} className={inputCls} /><PrimaryButton className="h-10" onClick={send}><Send className="h-4 w-4" />{t(`${k}.msg.send`)}</PrimaryButton></div>
      </Card>
    </Page>
  );
}

export function KSettingsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const g = (key: string, def: string) => localStorage.getItem(`kitchen.${key}`) ?? def;
  const [v, setV] = useState({ refresh: g("refresh", "30"), sound: g("sound", "1") === "1", late: g("late", "10"), big: g("big", "0") === "1" });
  const save = () => { localStorage.setItem("kitchen.refresh", v.refresh); localStorage.setItem("kitchen.sound", v.sound ? "1" : "0"); localStorage.setItem("kitchen.late", v.late); localStorage.setItem("kitchen.big", v.big ? "1" : "0"); showToast(t(`${k}.set.saved`)); };
  return (
    <Page icon={<Settings />} title={t(`${k}.menu.settings`)} sub={t(`${k}.set.subtitle`)}>
      <Card className="max-w-2xl space-y-2">
        <Row label={t(`${k}.set.refresh`)}><Select value={v.refresh} onChange={(e) => setV({ ...v, refresh: e.target.value })} className="w-40">{["10", "30", "60"].map((x) => <option key={x}>{x}</option>)}</Select></Row>
        <Row label={t(`${k}.set.late`)}><Select value={v.late} onChange={(e) => setV({ ...v, late: e.target.value })} className="w-40">{["5", "10", "15", "20"].map((x) => <option key={x}>{x}</option>)}</Select></Row>
        <Row label={t(`${k}.set.sound`)}><Switch on={v.sound} onChange={(x) => setV({ ...v, sound: x })} label="sound" /></Row>
        <Row label={t(`${k}.set.big`)}><Switch on={v.big} onChange={(x) => setV({ ...v, big: x })} label="big" /></Row>
        <div className="flex justify-end pt-2"><PrimaryButton onClick={save}>{t("manager.common.save")}</PrimaryButton></div>
      </Card>
    </Page>
  );
}
