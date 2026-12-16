import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, BarChart3, Boxes, CalendarDays, CheckSquare, Coins, Percent, Pencil, PieChart, Plus, ShoppingBasket, Target,
  TriangleAlert, UserRound, Users, Utensils, Zap, Square, CheckSquare2, Wallet,
} from "lucide-react";
import { Card, CardTitle, IconTile } from "../../admin/components/Card";
import { Donut } from "../../admin/components/Donut";
import { LineChart } from "../../admin/components/LineChart";
import { fmtNum } from "../../lib/format";
import { managerApi, type ManagerDashboard, type TableInfo } from "../../lib/managerApi";
import { useManager } from "../ManagerLayout";
import { CAT_COLORS, Delta, MTopbar, StatusPill } from "../ui";

type SeriesKey = "sales" | "orders" | "guests" | "profit";

export function TableTile({ t: tb, onClick }: { t: TableInfo; onClick?: () => void }) {
  const { t } = useTranslation();
  const tone = tb.status === "free" ? "bg-brand-500/10 ring-brand-500/30 text-brand-800" : tb.status === "busy" ? "bg-red-500/10 ring-red-400/40 text-red-700" : "bg-violet-500/12 ring-violet-400/40 text-violet-700";
  const hm = `${String(Math.floor(tb.minutes / 60)).padStart(2, "0")}:${String(tb.minutes % 60).padStart(2, "0")}`;
  return (
    <button type="button" onClick={onClick} className={`flex h-[52px] flex-col items-center justify-center rounded-xl leading-[1.1] ring-1 transition hover:brightness-95 ${tone}`}>
      <b className="text-[15px] text-slate-900">{tb.number}</b>
      <span className="text-[12.5px]">{t(`manager.table.${tb.status}`)}</span>
      {tb.status === "busy" && <span className="text-[12px]">({hm})</span>}
      {tb.status === "reserved" && <span className="text-[12px]">{tb.reservedFor}</span>}
    </button>
  );
}

export default function ManagerDashboardPage() {
  const { t } = useTranslation();
  const { dash, reload, showToast } = useManager();
  const nav = useNavigate();
  const [series, setSeries] = useState<SeriesKey>("sales");
  const [hall, setHall] = useState("Asosiy zal");
  const k = "manager";
  const d: ManagerDashboard | null = dash;
  const cur = t("admin.currency");
  const pcs = t(`${k}.pcs`), ppl = t(`${k}.people`);

  const cards = d ? [
    { key: "sales", value: fmtNum(d.cards.sales.value), unit: cur, Icon: Coins, tone: "green" as const, note: ` ${t(`${k}.vsYesterday`)}` },
    { key: "orders", value: fmtNum(d.cards.orders.value), unit: pcs, Icon: ShoppingBasket, tone: "purple" as const },
    { key: "guests", value: fmtNum(d.cards.guests.value), unit: ppl, Icon: Users, tone: "blue" as const },
    { key: "avg", value: fmtNum(d.cards.avg.value), unit: cur, Icon: BarChart3, tone: "purple" as const },
    { key: "profit", value: fmtNum(d.cards.profit.value), unit: cur, Icon: Wallet, tone: "green" as const },
    { key: "margin", value: `${d.cards.margin.value}%`, unit: "", Icon: Target, tone: "orange" as const, pp: true },
  ] : [];

  const halls = d ? [...new Set(d.tables.map((x) => x.hall))] : [];
  const tables = d?.tables.filter((x) => x.hall === hall) ?? [];
  const count = (s: string) => tables.filter((x) => x.status === s).length;
  const toggleTask = async (id: number, done: boolean) => {
    try { await managerApi.updateTask(id, { done }); await reload(); } catch { showToast(t(`${k}.common.error`)); }
  };
  const fmtSeries = (n: number) => (series === "orders" ? `${fmtNum(n)} ${pcs}` : series === "guests" ? `${fmtNum(n)} ${ppl}` : `${fmtNum(n)} ${cur}`);

  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<UserRound className="fill-brand-600 text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} /></div>

      <div className="grid grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.key} className="flex items-center gap-3 overflow-hidden rounded-2xl bg-white px-3 py-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="md"><c.Icon className="h-7 w-7" strokeWidth={2} /></IconTile>
            <div className="min-w-0">
              <div className="truncate text-[14px] text-slate-700">{t(`${k}.cards.${c.key}`)}</div>
              <div className="text-[21px] leading-tight font-bold tracking-tight whitespace-nowrap">{c.value} {c.unit && <span className="text-[17px] font-semibold">{c.unit}</span>}</div>
              <div className="mt-1"><Delta v={d!.cards[c.key as keyof ManagerDashboard["cards"]].change} pp={c.pp} note={c.note} small /></div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1.75fr_1.3fr_0.85fr] gap-3">
        <Card className="py-3">
          <CardTitle small right={
            <div className="flex rounded-xl bg-slate-100 p-1">
              {(["sales", "orders", "guests", "profit"] as const).map((s) => (
                <button key={s} onClick={() => setSeries(s)} className={`rounded-lg px-3.5 py-1 text-[13.5px] ${series === s ? "bg-brand-700 font-semibold text-white shadow" : "text-slate-700"}`}>{t(`${k}.tabs.${s}`)}</button>
              ))}
            </div>
          }><BarChart3 className="mr-2 inline h-6 w-6 text-brand-600" />{t(`${k}.dynamics`)}</CardTitle>
          <LineChart height={172} left={80} points={(d?.series ?? []).map((p) => ({ label: p.hour, value: p[series] }))} fmt={fmtSeries}
            axisFmt={(v) => fmtNum(v)} />
        </Card>

        <Card className="py-3">
          <CardTitle small extra={t(`${k}.byCategory`)}><PieChart className="mr-2 inline h-6 w-6 text-brand-600" />{t(`${k}.composition`)}</CardTitle>
          <div className="flex items-center gap-5">
            <Donut size={140} thickness={28} segments={(d?.categories ?? []).map((c, i) => ({ value: c.value, color: CAT_COLORS[i % CAT_COLORS.length] }))}>
              <b className="text-[18px] leading-tight">{fmtNum(d?.cards.sales.value ?? 0)}</b>
              <span className="text-[13px] text-slate-600">{cur}</span>
            </Donut>
            <ul className="flex-1 space-y-1.5 text-[14px]">
              {d?.categories.map((c, i) => (
                <li key={c.name} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} />
                  <span className="flex-1 truncate">{c.name === "Boshqalar" ? t(`${k}.others`) : c.name}</span>
                  <b>{c.share}%</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-1 flex justify-end">
            <Link to="/manager/summary" className="flex items-center gap-2 rounded-xl px-4 py-1.5 text-[14px] font-medium ring-1 ring-slate-200 hover:bg-slate-50">
              <BarChart3 className="h-4 w-4 text-brand-600" />{t(`${k}.details`)}<ArrowRight className="ml-3 h-4 w-4" />
            </Link>
          </div>
        </Card>

        <Card className="py-3">
          <CardTitle small><Zap className="mr-2 inline h-6 w-6 text-brand-600" />{t(`${k}.quick.title`)}</CardTitle>
          <div className="space-y-1.5">
            <button onClick={() => nav("/manager/orders?new=1")} className="flex h-[38px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 text-[15px] font-semibold text-white hover:bg-brand-600"><Plus className="h-5 w-5" />{t(`${k}.quick.newOrder`)}</button>
            {([["reservation", CalendarDays, "/manager/tables?res=1"], ["menu", Pencil, "/manager/menu"], ["stock", Boxes, "/manager/stock"], ["report", BarChart3, "/manager/reports"]] as const).map(([key, Icon, to]) => (
              <button key={key} onClick={() => nav(to)} className="flex h-[35px] w-full items-center gap-3 rounded-xl px-3 text-[14px] font-medium ring-1 ring-slate-200 hover:bg-slate-50">
                <Icon className="h-5 w-5 text-slate-700" /><span className="flex-1 text-center">{t(`${k}.quick.${key}`)}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-[1.3fr_1fr_1.15fr] gap-3">
        <Card className="py-3">
          <CardTitle small right={<Link to="/manager/orders" className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>}><Utensils className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.recent`)}</CardTitle>
          <table className="w-full text-[13.5px]">
            <thead><tr className="bg-slate-50 text-left text-slate-700">{["no", "time", "table", "order", "sum", "status"].map((c) => <th key={c} className="px-2 py-1.5 font-semibold">{t(`${k}.col.${c}`)}</th>)}</tr></thead>
            <tbody>
              {d?.recent.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-2 py-[5px]">#{o.id}</td>
                  <td className="px-2 py-[5px]">{o.time}</td>
                  <td className="px-2 py-[5px]">{o.table ?? "—"}</td>
                  <td className="max-w-[150px] truncate px-2 py-[5px]" title={o.items}>{o.items || t(`${k}.type.${o.type}`)}</td>
                  <td className="px-2 py-[5px] whitespace-nowrap">{fmtNum(o.total)} {cur}</td>
                  <td className="px-2 py-[5px]"><StatusPill s={o.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card className="py-3">
          <CardTitle small extra={t(`${k}.hallSub`)} right={
            <select value={hall} onChange={(e) => setHall(e.target.value)} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[13px]">
              {halls.map((h) => <option key={h}>{h}</option>)}
            </select>
          }><Utensils className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.hall`)}</CardTitle>
          <div className="grid grid-cols-4 gap-1.5">
            {tables.slice(0, 12).map((x) => <TableTile key={x.id} t={x} onClick={() => nav("/manager/tables")} />)}
          </div>
          <div className="mt-2 flex gap-5 text-[13px]">
            {(["free", "busy", "reserved"] as const).map((s) => (
              <span key={s} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${s === "free" ? "bg-brand-500" : s === "busy" ? "bg-red-400" : "bg-violet-500"}`} />{t(`${k}.table.${s}`)} ({count(s)})</span>
            ))}
          </div>
        </Card>

        <Card className="py-3">
          <CardTitle small extra={t(`${k}.todayParen`)} right={<Link to="/manager/staff" className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>}><Users className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.staffPerf`)}</CardTitle>
          <table className="w-full text-[13.5px]">
            <thead><tr className="bg-slate-50 text-left text-slate-700">{["staff", "position", "order", "sales"].map((c) => <th key={c} className="px-2 py-1.5 font-semibold">{c === "order" ? t(`${k}.cards.orders`) : t(`${k}.col.${c}`)}</th>)}</tr></thead>
            <tbody>
              {d?.staff.map((s) => (
                <tr key={s.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-2 py-[5px]"><span className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-500/15 text-[12px] font-bold text-brand-800">{s.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span><b className="truncate font-semibold whitespace-nowrap">{s.name}</b></span></td>
                  <td className="px-2 py-[5px]">{s.position}</td>
                  <td className="px-2 py-1 whitespace-nowrap">{s.orders ? `${s.orders} ${pcs}` : "—"}</td>
                  <td className="px-2 py-1 whitespace-nowrap">{s.sales ? fmtNum(s.sales) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="grid grid-cols-[1.75fr_1.3fr_1.2fr] gap-3">
        <Card className="py-3">
          <CardTitle small extra={t(`${k}.monthly`)}><Target className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.kpi`)}</CardTitle>
          <div className="grid grid-cols-[1.25fr_1.2fr_0.85fr_1fr] gap-2">
            {([["sales", Coins, cur], ["profit", BarChart3, cur], ["margin", Percent, "%"], ["guests", Users, ppl]] as const).map(([key, Icon, unit]) => (
              <div key={key} className="min-w-0 rounded-xl px-2.5 py-2 ring-1 ring-slate-200">
                <div className="flex items-center gap-1.5 truncate text-[13px] whitespace-nowrap text-slate-700"><Icon className="h-4 w-4 text-brand-600" />{t(`${k}.kpis.${key}`)}</div>
                <div className="my-0.5 text-[16px] font-bold whitespace-nowrap">{d ? (key === "margin" ? `${d.month.margin.value}%` : `${fmtNum(d.month[key].value)} ${unit}`) : "—"}</div>
                {d && <Delta v={d.month[key].change} pp={key === "margin"} small />}
              </div>
            ))}
          </div>
        </Card>

        <Card className="py-3">
          <CardTitle small right={<Link to="/manager/stock" className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>}><TriangleAlert className="mr-2 inline h-5 w-5 fill-red-500 text-white" />{t(`${k}.stockAlerts`)}</CardTitle>
          <ul className="space-y-2 text-[14px]">
            {d?.stock.length === 0 && <li className="text-slate-500">{t(`${k}.noAlerts`)}</li>}
            {d?.stock.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span className={`h-3 w-3 rounded-full ${s.qty < s.min / 2 ? "bg-red-500" : "bg-accent-500"}`} />
                <b>{s.name}</b> — {s.qty} {s.unit} <span className="text-slate-600">({t(`${k}.minimal`)}: {s.min} {s.unit})</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="py-3">
          <CardTitle small right={<Link to="/manager/tasks" className="text-[13px] font-medium whitespace-nowrap text-brand-700">{t(`${k}.seeAll`)} →</Link>}><CheckSquare className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.todayTasks`)}</CardTitle>
          <ul className="space-y-1 text-[14px]">
            {d?.tasks.map((x) => (
              <li key={x.id}>
                <button onClick={() => toggleTask(x.id, !x.done)} className="flex w-full items-center gap-2 text-left">
                  {x.done ? <CheckSquare2 className="h-5 w-5 fill-brand-600 text-white" /> : <Square className="h-5 w-5 text-slate-400" />}
                  <span className={x.done ? "text-slate-700" : ""}>{x.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
