import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Bike, CheckCircle2, CircleX, Clock, CreditCard, Headphones, History, MapPin, Navigation, PauseCircle, Phone, PlusCircle, Route, Send, Settings, ShoppingBag,
  Star, Truck, User, Wallet, Zap, BarChart3, Coins, MessageSquare, Banknote, ClipboardList, Check, Map as MapIcon,
} from "lucide-react";
import { Card, CardTitle, IconTile } from "../admin/components/Card";
import { inputCls, PrimaryButton, Row, Select, Switch } from "../admin/components/Controls";
import { courierApi, type CDash, type CDel } from "../lib/courierApi";
import { fmtDayShort, fmtMoney } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { Bars, MTopbar, Pager, Stat } from "../manager/ui";

const k = "courier";
const thc = "px-2 py-1.5 text-left font-semibold text-slate-700";
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}, ${s.slice(11, 16)}`;

function useCourier() {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [d, setD] = useState<CDash | null>(null);
  const load = useCallback(() => courierApi.dashboard().then(setD).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); const id = window.setInterval(load, 30000); return () => window.clearInterval(id); }, [load]);
  return { d, load };
}

const StPill = ({ s }: { s: string }) => { const { t } = useTranslation(); const c = s === "accepted" ? "bg-amber-200/70 text-amber-800" : s === "on_way" ? "bg-blue-100 text-blue-700" : s === "delivered" ? "bg-brand-500/12 text-brand-800" : s === "cancelled" ? "bg-red-100 text-red-700" : "bg-violet-100 text-violet-700"; return <span className={`rounded-md px-2.5 py-0.5 text-[13px] font-medium ${c}`}>{t(`${k}.st.${s}`)}</span>; };

function DelCard({ x, onAct }: { x: CDel; onAct: (x: CDel, a: "accept" | "on_way" | "delivered" | "cancelled") => void }) {
  const { t } = useTranslation();
  const hot = x.status === "accepted";
  return (
    <div className={`grid grid-cols-[1fr_1px_1fr_auto] items-center gap-4 rounded-2xl px-4 py-3 ring-1 ${hot ? "bg-amber-50/60 ring-amber-300" : "bg-white ring-slate-200"}`}>
      <div className="min-w-0">
        <div className="mb-1.5 flex items-center gap-3"><b className="text-[19px]">№{x.orderId}</b><StPill s={x.status} /><span className="ml-auto flex items-center gap-1 text-[13.5px]"><Clock className="h-4 w-4" />{x.time}</span></div>
        <div className="flex items-center gap-3">
          {x.image ? <img src={x.image} alt="" className="h-[68px] w-[76px] rounded-xl object-cover" /> : <span className="flex h-[68px] w-[76px] items-center justify-center rounded-xl bg-amber-100 text-amber-600"><ShoppingBag className="h-7 w-7" /></span>}
          <div className="min-w-0 text-[13.5px]">
            <div className="truncate">{x.items}</div>
            <div>{t(`${k}.sum`)} <b className="text-[15px]">{fmtMoney(x.total)}</b></div>
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-brand-500/10 px-2 py-0.5 text-[12.5px] text-brand-800">{x.pay === "card" ? <CreditCard className="h-3.5 w-3.5" /> : <Banknote className="h-3.5 w-3.5" />}{t(`${k}.pay.${x.pay}`)}</span>
          </div>
        </div>
      </div>
      <div className="h-full bg-slate-200" />
      <ul className="min-w-0 space-y-1 text-[13.5px]">
        <li className="flex items-center gap-2 truncate"><User className="h-4 w-4 shrink-0 text-brand-600" />{x.customer}</li>
        <li className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0 text-brand-600" /><a href={`tel:${x.phone.replace(/\s/g, "")}`}>{x.phone}</a></li>
        <li className="flex items-center gap-2 truncate"><MapPin className="h-4 w-4 shrink-0 text-brand-600" />{x.address}</li>
        <li className="flex items-center gap-2 font-semibold"><Route className="h-4 w-4 shrink-0 text-brand-600" />{t(`${k}.km`, { n: x.distance })}</li>
      </ul>
      <div className="w-[136px]">
        {x.status === "new" && <button onClick={() => onAct(x, "accept")} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 text-[13.5px] font-semibold text-white hover:bg-brand-800"><PlusCircle className="h-4 w-4" />{t(`${k}.accept`)}</button>}
        {x.status === "accepted" && <button onClick={() => onAct(x, "on_way")} className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 text-[13.5px] font-semibold text-white hover:bg-brand-800"><Navigation className="h-4 w-4" />{t(`${k}.go`)}</button>}
        {x.status === "on_way" && <button onClick={() => onAct(x, "delivered")} className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-500/12 px-2 py-2 text-center text-[13px] leading-tight font-medium text-brand-800 hover:bg-brand-500/20"><Check className="h-5 w-5 shrink-0" />{t(`${k}.done`)}</button>}
      </div>
    </div>
  );
}

function useAct(load: () => void) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  return async (x: CDel, a: "accept" | "on_way" | "delivered" | "cancelled") => {
    try {
      if (a === "accept") { await courierApi.accept(x.id); showToast(t(`${k}.accepted`)); }
      else {
        await courierApi.status(x.id, a); showToast(t(`${k}.saved`));
        if (a === "on_way") window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Toshkent, ${x.address}`)}`, "_blank", "noopener");
      }
      load();
    } catch { showToast(t(a === "accept" ? `${k}.taken` : "manager.common.error")); }
  };
}

/** Sxematik xarita (tashqi xizmatsiz) */
function MiniMap({ x }: { x: CDel | undefined }) {
  const { t } = useTranslation();
  return (
    <div className="relative h-[190px] overflow-hidden rounded-xl bg-[#eef1f4] ring-1 ring-slate-200">
      <svg viewBox="0 0 400 190" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        {[30, 85, 140].map((y) => <line key={y} x1="0" y1={y} x2="400" y2={y - 20} stroke="#fff" strokeWidth="7" />)}
        {[40, 120, 210, 300, 370].map((xx) => <line key={xx} x1={xx} y1="0" x2={xx + 25} y2="190" stroke="#fff" strokeWidth="6" />)}
        <rect x="140" y="95" width="55" height="40" rx="6" fill="#cfe9cf" /><rect x="10" y="100" width="25" height="55" rx="6" fill="#cfe9cf" /><rect x="320" y="20" width="40" height="30" rx="6" fill="#cfe9cf" />
        <polyline points="105,155 150,140 170,90 245,120 290,60 335,40" fill="none" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="105" cy="155" r="13" fill="#2563eb" opacity=".2" /><circle cx="105" cy="155" r="6" fill="#2563eb" stroke="#fff" strokeWidth="3" />
      </svg>
      <span className="absolute top-[18px] right-[52px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-white shadow"><MapPin className="h-4 w-4" /></span>
      <span className="absolute top-[112px] left-[86px] flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-white shadow"><Bike className="h-4 w-4" /></span>
      {x && <div className="absolute top-3 left-3 flex items-center gap-2 rounded-xl bg-white px-3 py-1.5 text-[13px] shadow"><Navigation className="h-5 w-5" /><div><div>{t(`${k}.toAddr`)} <b>{t(`${k}.km`, { n: x.distance })}</b></div><div>{t(`${k}.eta`, { n: Math.round(x.distance * 2.6) })}</div></div></div>}
    </div>
  );
}

export function CourierDashboard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { showToast } = useManager();
  const { d, load } = useCourier();
  const act = useAct(load);
  const [tab, setTab] = useState<"mine" | "fresh">("mine");
  const [online, setOnline] = useState(() => localStorage.getItem("courier.online") !== "0");
  const setOn = (v: boolean) => { setOnline(v); localStorage.setItem("courier.online", v ? "1" : "0"); showToast(t(`${k}.${v ? "onlineOn" : "pauseOn"}`)); };
  const c = d?.cards;
  const cards = c ? [
    { key: "total", v: `${c.total} ${t(`${k}.pcs`)}`, Icon: ShoppingBag, tone: "purple" as const },
    { key: "delivered", v: `${c.delivered} ${t(`${k}.pcs`)}`, Icon: CheckCircle2, tone: "green" as const },
    { key: "active", v: `${c.active} ${t(`${k}.pcs`)}`, Icon: Truck, tone: "blue" as const },
    { key: "cancelled", v: `${c.cancelled} ${t(`${k}.pcs`)}`, Icon: CircleX, tone: "red" as const },
    { key: "income", v: fmtMoney(c.income), Icon: Coins, tone: "green" as const },
    { key: "rating", v: `${c.rating} / 5`, Icon: Star, tone: "orange" as const },
  ] : [];
  const list = (tab === "mine" ? d?.mine : d?.fresh) ?? [];
  const s = d?.stats;
  const quick = [
    { key: "online", Icon: MapPin, run: () => setOn(true), on: online }, { key: "pause", Icon: PauseCircle, run: () => setOn(false), on: !online },
    { key: "today", Icon: Clock, run: () => nav("/courier/history") }, { key: "money", Icon: Wallet, run: () => nav("/courier/earnings") }, { key: "help", Icon: Headphones, run: () => showToast(t(`${k}.helpMsg`)) },
  ];
  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<Bike className="text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} date={false} clock /></div>
      <div className="grid grid-cols-6 gap-3">
        {cards.map((x) => (
          <div key={x.key} className="flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={x.tone} size="md"><x.Icon className="h-7 w-7" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{t(`${k}.cards.${x.key}`)}</div><div className="text-[20px] font-bold whitespace-nowrap">{x.v}</div></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[1.6fr_1fr] gap-3">
        <div className="space-y-2.5">
          <div className="flex gap-3">
            <button onClick={() => setTab("mine")} className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-[15px] font-medium ${tab === "mine" ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}><Bike className="h-5 w-5" />{t(`${k}.tabMine`, { n: d?.mine.length ?? 0 })}</button>
            <button onClick={() => setTab("fresh")} className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-[15px] font-medium ${tab === "fresh" ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}><PlusCircle className="h-5 w-5" />{t(`${k}.tabFresh`, { n: d?.fresh.length ?? 0 })}</button>
          </div>
          <div className="max-h-[calc(var(--vh)-345px)] space-y-2.5 overflow-y-auto">
            {list.length === 0 && <Card><p className="text-slate-500">{t(`${k}.none`)}</p></Card>}
            {list.map((x) => <DelCard key={x.id} x={x} onAct={act} />)}
          </div>
        </div>
        <div className="space-y-3">
          <Card className="py-3"><CardTitle small><MapIcon className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.route`)}</CardTitle><MiniMap x={d?.mine[0]} /></Card>
          <Card className="py-3">
            <CardTitle small><BarChart3 className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.result`)}</CardTitle>
            {s && <ul className="space-y-2 text-[14px]">
              {([["count", Truck, `${s.count} ${t(`${k}.pcs`)}`], ["delivered", CheckCircle2, `${s.delivered} ${t(`${k}.pcs`)}`], ["km", Route, t(`${k}.km`, { n: s.km })], ["avg", Clock, t(`${k}.min`, { n: s.avg })]] as const).map(([key, I, v]) => <li key={key} className="flex items-center gap-3"><I className="h-5 w-5 text-brand-600" /><span className="flex-1">{t(`${k}.r.${key}`)}</span><b>{v}</b></li>)}
              <li className="flex items-center gap-3 rounded-xl bg-brand-500/10 px-3 py-2"><Coins className="h-5 w-5 text-amber-500" /><b className="flex-1">{t(`${k}.r.income`)}</b><b className="text-[16px]">{fmtMoney(s.income)}</b></li>
            </ul>}
          </Card>
        </div>
      </div>
      <Card className="py-3">
        <CardTitle small><Zap className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.quick`)}</CardTitle>
        <div className="grid grid-cols-5 gap-3">{quick.map((x) => (
          <button key={x.key} onClick={x.run} className={`flex h-12 items-center justify-center gap-3 rounded-xl px-3 text-[14px] leading-tight font-medium ring-1 ${x.on ? "bg-brand-500/12 ring-brand-500/40" : "ring-slate-200 hover:bg-slate-50"}`}><x.Icon className={`h-6 w-6 shrink-0 ${x.key === "pause" ? "text-blue-600" : x.key === "today" || x.key === "help" ? "text-violet-600" : "text-brand-700"}`} />{t(`${k}.q.${x.key}`)}</button>
        ))}</div>
      </Card>
    </div>
  );
}

function Page({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return <div className="space-y-4"><MTopbar icon={icon} title={title} subtitle={sub} date={false} clock />{children}</div>;
}

export function ListPage({ fresh }: { fresh?: boolean }) {
  const { t } = useTranslation();
  const { d, load } = useCourier();
  const act = useAct(load);
  const list = (fresh ? d?.fresh : d?.mine) ?? [];
  return (
    <Page icon={fresh ? <PlusCircle /> : <ClipboardList />} title={t(`${k}.menu.${fresh ? "fresh" : "mine"}`)} sub={t(`${k}.${fresh ? "freshSub" : "mineSub"}`)}>
      <div className="max-w-5xl space-y-2.5">{list.length === 0 && <Card><p className="text-slate-500">{t(`${k}.none`)}</p></Card>}{list.map((x) => <DelCard key={x.id} x={x} onAct={act} />)}</div>
    </Page>
  );
}

export function HistoryPage() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const [r, setR] = useState<Awaited<ReturnType<typeof courierApi.history>> | null>(null);
  useEffect(() => { courierApi.history(page).then(setR).catch(() => {}); }, [page]);
  return (
    <Page icon={<History />} title={t(`${k}.menu.history`)} sub={t(`${k}.his.sub`)}>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50">{(["no", "date", "customer", "address", "distance", "total", "fee", "status"] as const).map((c) => <th key={c} className={thc}>{t(`${k}.col.${c}`)}</th>)}</tr></thead>
          <tbody>{r?.rows.map((x) => <tr key={x.id} className="border-b border-slate-50"><td className="px-2 py-2 font-semibold">{x.orderId}</td><td className="px-2 py-2">{dt(x.at)}</td><td className="px-2 py-2">{x.customer}</td><td className="px-2 py-2">{x.address}</td><td className="px-2 py-2">{t(`${k}.km`, { n: x.distance })}</td><td className="px-2 py-2">{fmtMoney(x.total)}</td><td className="px-2 py-2 font-medium text-brand-700">{x.fee ? fmtMoney(x.fee) : "—"}</td><td className="px-2 py-2"><StPill s={x.status} /></td></tr>)}</tbody>
        </table>
        {r && <Pager page={page} total={r.total} limit={r.limit} onPage={setPage} />}
      </Card>
    </Page>
  );
}

export function EarningsPage() {
  const { t } = useTranslation();
  const [r, setR] = useState<Awaited<ReturnType<typeof courierApi.earnings>> | null>(null);
  useEffect(() => { courierApi.earnings().then(setR).catch(() => {}); }, []);
  return (
    <Page icon={<Wallet />} title={t(`${k}.menu.earnings`)} sub={t(`${k}.ear.sub`)}>
      <div className="grid grid-cols-4 gap-3">
        <Stat label={t(`${k}.ear.total`)} value={fmtMoney(r?.total ?? 0)} Icon={Coins} tone="green" />
        <Stat label={t(`${k}.ear.count`)} value={String(r?.count ?? 0)} unit={t(`${k}.pcs`)} Icon={Truck} tone="blue" />
        <Stat label={t(`${k}.ear.km`)} value={t(`${k}.km`, { n: r?.km ?? 0 })} Icon={Route} tone="purple" />
        <Stat label={t(`${k}.ear.fee`)} value={fmtMoney(r?.fee ?? 0)} Icon={Wallet} tone="orange" />
      </div>
      <div className="grid grid-cols-[1.4fr_1fr] gap-3">
        <Card><CardTitle small>{t(`${k}.ear.chart`)}</CardTitle><Bars height={260} fmt={fmtMoney} data={(r?.days ?? []).map((x) => ({ label: fmtDayShort(x.day), value: x.income }))} /></Card>
        <Card>
          <table className="w-full text-[14px]"><thead><tr className="bg-slate-50"><th className={thc}>{t(`${k}.col.day`)}</th><th className={thc}>{t(`${k}.col.count`)}</th><th className={thc}>{t(`${k}.col.distance`)}</th><th className={`${thc} text-right`}>{t(`${k}.col.fee`)}</th></tr></thead>
            <tbody>{[...(r?.days ?? [])].reverse().slice(0, 12).map((x) => <tr key={x.day} className="border-b border-slate-50"><td className="px-2 py-1.5">{fmtDayShort(x.day)}</td><td className="px-2 py-1.5">{x.count}</td><td className="px-2 py-1.5">{t(`${k}.km`, { n: x.km })}</td><td className="px-2 py-1.5 text-right font-medium">{fmtMoney(x.income)}</td></tr>)}</tbody></table>
        </Card>
      </div>
    </Page>
  );
}

export function ReviewsPage() {
  const { t } = useTranslation();
  const [r, setR] = useState<Awaited<ReturnType<typeof courierApi.reviews>> | null>(null);
  useEffect(() => { courierApi.reviews().then(setR).catch(() => {}); }, []);
  const total = (r?.dist ?? []).reduce((a, x) => a + x.count, 0) || 1;
  return (
    <Page icon={<Star />} title={t(`${k}.menu.reviews`)} sub={t(`${k}.rev.sub`)}>
      <div className="grid grid-cols-[360px_1fr] gap-3">
        <Card><CardTitle small>{t(`${k}.rev.dist`)}</CardTitle>
          <ul className="space-y-2">{[5, 4, 3, 2, 1].map((n) => { const c = r?.dist.find((x) => x.rating === n)?.count ?? 0; return <li key={n} className="flex items-center gap-2 text-[14px]"><span className="w-8">{n} ★</span><div className="h-2.5 flex-1 rounded-full bg-slate-100"><div className="h-full rounded-full bg-amber-400" style={{ width: `${(c / total) * 100}%` }} /></div><b className="w-10 text-right">{c}</b></li>; })}</ul>
        </Card>
        <Card><CardTitle small>{t(`${k}.rev.comments`)}</CardTitle>
          <ul className="max-h-[calc(var(--vh)-230px)] space-y-2 overflow-y-auto">{r?.rows.map((x) => <li key={x.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[14px]"><div className="flex justify-between text-[13px]"><b>{x.customer}</b><span className="text-amber-500">{"★".repeat(x.rating ?? 5)}</span></div>{x.comment}<div className="text-[12px] text-slate-500">№{x.orderId} · {dt(x.at)}</div></li>)}</ul>
        </Card>
      </div>
    </Page>
  );
}

export function MessagesPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof courierApi.messages>>["rows"]>([]);
  const [text, setText] = useState("");
  const load = useCallback(() => courierApi.messages().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const send = async () => { if (!text.trim()) return; try { await courierApi.message(text.trim()); setText(""); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<MessageSquare />} title={t(`${k}.menu.messages`)} sub={t(`${k}.msg.sub`)}>
      <Card className="max-w-3xl">
        <div className="mb-3 flex gap-2"><input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={t(`${k}.msg.placeholder`)} className={inputCls} /><PrimaryButton onClick={send}><Send className="h-4 w-4" />{t(`${k}.msg.send`)}</PrimaryButton></div>
        <ul className="max-h-[calc(var(--vh)-260px)] space-y-2 overflow-y-auto">{rows.map((m) => <li key={m.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[14px]"><div className="flex justify-between text-[12.5px] text-slate-600"><b className="text-slate-800">{m.role} ({m.author})</b><span>{dt(m.at)}</span></div>{m.text}</li>)}</ul>
      </Card>
    </Page>
  );
}

export function CourierSettingsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const g = (key: string, def: string) => localStorage.getItem(`courier.${key}`) ?? def;
  const [v, setV] = useState({ transport: g("transport", "moto"), nav: g("nav", "google"), sound: g("sound", "1") === "1" });
  const save = () => { localStorage.setItem("courier.transport", v.transport); localStorage.setItem("courier.nav", v.nav); localStorage.setItem("courier.sound", v.sound ? "1" : "0"); showToast(t(`${k}.set.saved`)); };
  return (
    <Page icon={<Settings />} title={t(`${k}.menu.settings`)} sub={t(`${k}.set.sub`)}>
      <Card className="max-w-2xl space-y-2">
        <Row label={t(`${k}.set.transport`)}><Select value={v.transport} onChange={(e) => setV({ ...v, transport: e.target.value })} className="w-56">{["bike", "moto", "car"].map((x) => <option key={x} value={x}>{t(`${k}.set.${x}`)}</option>)}</Select></Row>
        <Row label={t(`${k}.set.nav`)}><Select value={v.nav} onChange={(e) => setV({ ...v, nav: e.target.value })} className="w-56"><option value="google">Google Maps</option><option value="yandex">Yandex Navigator</option></Select></Row>
        <Row label={t(`${k}.set.sound`)}><Switch on={v.sound} onChange={(x) => setV({ ...v, sound: x })} label="sound" /></Row>
        <div className="flex justify-end pt-2"><PrimaryButton onClick={save}>{t("manager.common.save")}</PrimaryButton></div>
      </Card>
    </Page>
  );
}
