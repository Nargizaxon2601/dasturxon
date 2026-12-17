import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, Banknote, Bike, Check, ChevronDown, CircleHelp, CreditCard, Flame, Gift, Heart, Home, LayoutGrid, MapPin, MessageSquareText, Minus, Percent, Plus, Search, ShoppingBag,
  ShoppingCart, Star, Trash2, Users, Wallet, Salad, Soup, UtensilsCrossed, Beef, CupSoda, CakeSlice, Pizza, Croissant, Egg, Baby, Droplet, ClipboardList, Package,
} from "lucide-react";
import { Card, CardTitle } from "../admin/components/Card";
import { Topbar } from "../admin/components/Topbar";
import { inputCls, PrimaryButton, Row, Select, Switch } from "../admin/components/Controls";
import { Modal } from "../admin/components/Modal";
import { customerApi, cartStore, type CDish, type CHome, type COrder } from "../lib/customerApi";
import { fmtMoney, fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";

const k = "customer";
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}, ${s.slice(11, 16)}`;
const ICONS: Record<string, typeof Salad> = { utensils: UtensilsCrossed, beef: Beef, salad: Salad, dumpling: Package, croissant: Croissant, cup: CupSoda, soup: Soup, cake: CakeSlice, egg: Egg, baby: Baby, pizza: Pizza, droplet: Droplet };
const BASE = import.meta.env.BASE_URL;
const img = (p: string) => `${BASE}uploads/promo/${p}`;

let homeCache: CHome | null = null;
function useHome() {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [d, setD] = useState<CHome | null>(homeCache);
  const load = useCallback(() => customerApi.home().then((x) => { homeCache = x; setD(x); }).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  return { d, load };
}
function useCart() {
  const cart = useSyncExternalStore(cartStore.sub, () => localStorage.getItem("customer.cart") ?? "", () => "");
  const c = useMemo(() => cartStore.get(), [cart]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (id: number, q: number) => { const n = { ...cartStore.get() }; if (q <= 0) delete n[id]; else n[id] = Math.min(99, q); cartStore.set(n); };
  return { cart: c, set, clear: () => cartStore.set({}) };
}

/** Mijoz sahifalari uchun yuqori panel: manzil, qidiruv, savat */
function CTop({ title, sub, icon, q, setQ }: { title: string; sub: string; icon: ReactNode; q?: string; setQ?: (s: string) => void }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { cart } = useCart();
  const n = Object.values(cart).reduce((a, b) => a + b, 0);
  const extra = (
    <>
      <button onClick={() => nav("/client/addresses")} className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 text-[15px] font-semibold shadow-[0_2px_10px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.05]"><MapPin className="h-5 w-5 text-brand-600" />{t(`${k}.location`)}<ChevronDown className="h-4 w-4" /></button>
      <label className="relative w-[230px]"><Search className="absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-slate-500" /><input value={q ?? ""} onChange={(e) => setQ ? setQ(e.target.value) : nav(`/client/menu?q=${encodeURIComponent(e.target.value)}`)} placeholder={t(`${k}.search`)} className="h-12 w-full rounded-2xl bg-white pr-3 pl-10 text-[14px] shadow-[0_2px_10px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.05] outline-none" /></label>
      <button onClick={() => nav("/client")} className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_2px_10px_rgba(0,0,0,0.05)] ring-1 ring-black/[0.05]" aria-label="cart"><ShoppingCart className="h-6 w-6" />{!!n && <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white">{n}</span>}</button>
    </>
  );
  return <div className="-mb-2"><Topbar icon={icon} title={title} subtitle={sub} extra={extra} hideBranch /></div>;
}

function DishCard({ d, fav, onFav, small }: { d: CDish; fav: boolean; onFav: (id: number) => void; small?: boolean }) {
  const { t } = useTranslation();
  const { cart, set } = useCart();
  const q = cart[d.id] ?? 0;
  return (
    <div className="relative flex flex-col rounded-2xl bg-white p-2.5 ring-1 ring-black/[0.06]">
      {d.tag && <span className={`absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-medium text-white ${d.tag === "hit" ? "bg-red-500" : "bg-violet-500"}`}>{d.tag === "new" && <Star className="h-3 w-3" />}{t(`${k}.${d.tag}`)}</span>}
      <button onClick={() => onFav(d.id)} className="absolute top-2 right-2 z-10" aria-label="fav"><Heart className={`h-5 w-5 ${fav ? "fill-red-500 text-red-500" : "text-slate-700"}`} /></button>
      {d.image ? <img src={d.image} alt="" className={`mx-auto ${small ? "h-[112px]" : "h-28"} w-full rounded-xl object-cover`} /> : <div className={`flex ${small ? "h-[112px]" : "h-28"} items-center justify-center rounded-xl bg-amber-50 text-amber-500`}><UtensilsCrossed className="h-8 w-8" /></div>}
      <b className="mt-1.5 truncate text-[14.5px]">{d.name}</b>
      <b className="text-[14.5px] text-brand-700">{fmtMoney(d.price)}</b>
      {q ? (
        <div className="mt-1.5 flex h-8 items-center justify-between rounded-lg bg-brand-500/10 px-1.5"><button onClick={() => set(d.id, q - 1)} className="rounded-full p-0.5 ring-1 ring-slate-400"><Minus className="h-3.5 w-3.5" /></button><b>{q}</b><button onClick={() => set(d.id, q + 1)} className="rounded-full p-0.5 text-brand-700 ring-1 ring-brand-600"><Plus className="h-3.5 w-3.5" /></button></div>
      ) : <button onClick={() => set(d.id, 1)} className="mt-1.5 flex h-8 items-center justify-center gap-1.5 rounded-lg bg-brand-500/10 text-[13.5px] font-medium text-brand-800 hover:bg-brand-500/20"><Plus className="h-4 w-4" />{t(`${k}.add`)}</button>}
    </div>
  );
}

function useFav(d: CHome | null, load: () => void) {
  const { showToast } = useManager();
  const { t } = useTranslation();
  const [favs, setFavs] = useState<number[]>([]);
  useEffect(() => { if (d) setFavs(d.favorites); }, [d]);
  const toggle = async (id: number) => { setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id])); try { await customerApi.fav(id); load(); } catch { showToast(t("manager.common.error")); } };
  return { favs, toggle };
}

function Promos() {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="flex h-[112px] items-center overflow-hidden rounded-2xl bg-amber-50 pl-4 ring-1 ring-amber-100"><div className="flex-1"><b className="text-[17px]">{t(`${k}.p1.t`)}</b><div className="text-[13.5px]">{t(`${k}.p1.s`)}</div><b className="text-[17px] text-red-600">{t(`${k}.p1.h`)}</b></div><img src={img("pizza.jpg")} alt="" className="h-full w-[120px] object-cover" /></div>
      <div className="flex h-[112px] items-center overflow-hidden rounded-2xl bg-brand-500/10 pl-4 ring-1 ring-brand-500/15"><div className="flex-1"><b className="text-[17px]">{t(`${k}.p2.t`)}</b><div className="text-[13px]">{t(`${k}.p2.s`)}</div><b className="text-[20px] text-brand-800">{t(`${k}.p2.h`)}</b></div><img src={img("kompleks.jpg")} alt="" className="h-full w-[110px] object-cover" /></div>
      <div className="flex h-[112px] items-center overflow-hidden rounded-2xl bg-red-50 pl-4 ring-1 ring-red-100"><div className="flex-1"><b className="text-[26px] text-red-600">{t(`${k}.p3.t`)}</b><div className="text-[13px] whitespace-pre-line">{t(`${k}.p3.s`)}</div></div><img src={img("salat.jpg")} alt="" className="h-full w-[120px] object-cover" /></div>
    </div>
  );
}

function CartBox({ d }: { d: CHome | null }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const { cart, set, clear } = useCart();
  const [type, setType] = useState<"delivery" | "takeaway">("delivery");
  const [open, setOpen] = useState(false);
  const rows = Object.entries(cart).map(([id, q]) => ({ d: d?.dishes.find((x) => x.id === Number(id)), q })).filter((r) => r.d) as { d: CDish; q: number }[];
  const total = rows.reduce((a, r) => a + r.d.price * r.q, 0);
  return (
    <>
      <Card className="py-3">
        <CardTitle small right={rows.length ? <button onClick={clear} className="text-[13px] font-medium text-brand-700">{t(`${k}.clear`)}</button> : undefined}><ShoppingCart className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.cart`, { n: rows.length })}</CardTitle>
        <div className="h-[190px] space-y-1.5 overflow-y-auto">
          {!rows.length && <p className="py-8 text-center text-slate-500">{t(`${k}.empty`)}</p>}
          {rows.map(({ d: x, q }) => (
            <div key={x.id} className="flex items-center gap-2 text-[14px]">
              {x.image ? <img src={x.image} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="h-9 w-9 rounded-full bg-amber-100" />}
              <span className="flex-1 truncate">{x.name}</span>
              <button onClick={() => set(x.id, q - 1)} className="rounded-full p-0.5 ring-1 ring-slate-300"><Minus className="h-3.5 w-3.5" /></button><b className="w-5 text-center">{q}</b><button onClick={() => set(x.id, q + 1)} className="rounded-full p-0.5 ring-1 ring-slate-300"><Plus className="h-3.5 w-3.5" /></button>
              <span className="w-[88px] text-right">{fmtMoney(x.price * q)}</span>
              <button onClick={() => set(x.id, 0)} className="rounded-md bg-red-50 p-1 text-red-500"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <div className="my-2 flex items-center rounded-xl bg-brand-500/10 px-4 py-2"><b className="flex-1 text-[16px]">{t(`${k}.total`)}</b><b className="text-[20px]">{fmtMoney(total)}</b></div>
        <button disabled={!rows.length} onClick={() => setOpen(true)} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-700 text-[15.5px] font-semibold text-white hover:bg-brand-800 disabled:opacity-50">{t(`${k}.checkout`)}<ArrowRight className="h-5 w-5" /></button>
      </Card>
      <Card className="py-3">
        <CardTitle small><Bike className="mr-2 inline h-5 w-5 text-brand-600" />{t(`${k}.method`)}</CardTitle>
        <div className="grid grid-cols-2 gap-2">{(["delivery", "takeaway"] as const).map((m) => (
          <button key={m} onClick={() => setType(m)} className={`relative flex flex-col items-center rounded-xl py-2 text-[13.5px] ring-1 ${type === m ? "bg-brand-500/10 ring-2 ring-brand-600" : "ring-slate-200"}`}>
            {type === m && <Check className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-brand-600 p-0.5 text-white" />}
            {m === "delivery" ? <Bike className="h-7 w-7 text-brand-700" /> : <ShoppingBag className="h-7 w-7" />}<b>{t(`${k}.${m}`)}</b><span>{t(`${k}.${m}T`)}</span>
          </button>
        ))}</div>
      </Card>
      {open && <Checkout type={type} rows={rows} total={total} bonus={d?.bonus ?? 0} needPhone={!d?.user.phone} onClose={() => setOpen(false)} onDone={() => { clear(); setOpen(false); showToast(t(`${k}.co.done`)); }} />}
    </>
  );
}

function Checkout({ type, rows, total, bonus, needPhone, onClose, onDone }: { type: "delivery" | "takeaway"; rows: { d: CDish; q: number }[]; total: number; bonus: number; needPhone: boolean; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [addrs, setAddrs] = useState<{ id: number; label: string; address: string }[]>([]);
  const [f, setF] = useState({ address: "", pay: localStorage.getItem("customer.pay") ?? "click", useBonus: false, note: "", name: "", phone: "+998", code: "" });
  const [sent, setSent] = useState<string | null>(null);
  const getCode = async () => { try { const r = await customerApi.otp(f.phone); setSent(r.demoCode ?? ""); } catch { showToast(t(`${k}.co.badPhone`)); } };
  useEffect(() => { if (!needPhone) customerApi.addresses().then((r) => { setAddrs(r.rows); setF((x) => ({ ...x, address: r.rows[0]?.address ?? "" })); }).catch(() => {}); }, [needPhone]);
  const used = f.useBonus ? Math.min(bonus, Math.floor((total * 0.3) / 1000) * 1000) : 0;
  const go = async () => { try { await customerApi.order({ ...(needPhone ? { phone: f.phone.replace(/\s/g, ""), code: f.code, name: f.name || undefined } : {}), type, address: type === "delivery" ? f.address : undefined, pay: f.pay, useBonus: f.useBonus, note: f.note || undefined, items: rows.map((r) => ({ dishId: r.d.id, qty: r.q })) }); onDone(); } catch (e) { showToast(String((e as Error).message).includes("OTP") ? t(`${k}.co.badCode`) : t("manager.common.error")); } };
  return (
    <Modal title={t(`${k}.co.title`)} onClose={onClose} width="max-w-lg">
      {needPhone && <>
        <Row label={t(`${k}.co.name`)}><input value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} /></Row>
        <Row label={t(`${k}.co.phone`)}><div className="flex gap-2"><input value={f.phone} maxLength={17} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="+998901234567" className={inputCls} /><button onClick={getCode} className="shrink-0 rounded-xl px-3 text-[14px] font-medium text-brand-700 ring-1 ring-brand-300">{t(`${k}.co.getCode`)}</button></div></Row>
        {sent !== null && <Row label={t(`${k}.co.code`)}><div><input value={f.code} maxLength={4} onChange={(e) => setF({ ...f, code: e.target.value })} className={inputCls} />{sent && <p className="mt-1 text-[13px] text-amber-700">{t(`${k}.co.demoCode`, { code: sent })}</p>}</div></Row>}
      </>}
      {type === "delivery" && (needPhone ? <Row label={t(`${k}.co.address`)}><input value={f.address} maxLength={160} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder={t(`${k}.co.addrPh`)} className={inputCls} /></Row>
        : <Row label={t(`${k}.co.address`)}><Select value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })}>{addrs.map((a) => <option key={a.id} value={a.address}>{a.label}: {a.address}</option>)}</Select></Row>)}
      <Row label={t(`${k}.co.pay`)}><Select value={f.pay} onChange={(e) => setF({ ...f, pay: e.target.value })}>{["click", "payme", "card", "cash"].map((p) => <option key={p} value={p}>{t(`${k}.pay.${p}`)}</option>)}</Select></Row>
      {bonus > 0 && <Row label={`${t(`${k}.co.useBonus`)} — ${fmtNum(bonus)}`}><Switch on={f.useBonus} onChange={(v) => setF({ ...f, useBonus: v })} label="bonus" /></Row>}
      <Row label={t(`${k}.co.note`)}><input value={f.note} maxLength={200} onChange={(e) => setF({ ...f, note: e.target.value })} className={inputCls} /></Row>
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-[15px]">{t(`${k}.total`)} <b className="text-[18px]">{fmtMoney(total - used)}</b>{!!used && <s className="ml-2 text-slate-500">{fmtMoney(total)}</s>}</span><PrimaryButton onClick={go} disabled={(type === "delivery" && f.address.trim().length < 5) || (needPhone && f.code.length !== 4)}>{t(`${k}.co.confirm`)}</PrimaryButton></div>
    </Modal>
  );
}

export function CustomerDashboard() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { d, load } = useHome();
  const { favs, toggle } = useFav(d, load);
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState("");
  useEffect(() => { if (!localStorage.getItem("customer.cart") && d) { const pick = ["Osh", "Sezar salat", "Kompot"].map((n) => d.dishes.find((x) => x.name === n)).filter(Boolean) as CDish[]; cartStore.set(Object.fromEntries(pick.map((x) => [x.id, 1]))); } }, [d]);
  const cats = (d?.categories ?? []).slice(0, 7);
  const list = q || cat ? (d?.dishes ?? []).filter((x) => (!cat || x.categoryId === cat) && (!q || x.name.toLowerCase().includes(q.toLowerCase()))).slice(0, 6) : d?.popular ?? [];
  return (
    <div className="space-y-3">
      <CTop icon={<Users className="text-brand-600" />} title={t(`${k}.panel`)} sub={t(`${k}.subtitle`)} q={q} setQ={setQ} />
      <div className="grid grid-cols-[1fr_390px] gap-3">
        <div className="space-y-3">
          <div className="relative flex h-[196px] overflow-hidden rounded-2xl bg-[linear-gradient(110deg,#0a5a2e,#1f9a4c)] text-white">
            <div className="z-10 flex flex-col justify-center pl-6">
              <h2 className="text-[26px] leading-tight font-extrabold whitespace-pre-line">{t(`${k}.hero.title`)}</h2>
              <p className="mt-1 text-[14px] whitespace-pre-line text-white/90">{t(`${k}.hero.text`)}</p>
              <button onClick={() => nav("/client/menu")} className="mt-2 flex w-fit items-center gap-2 rounded-xl bg-brand-500/20 px-4 py-1.5 font-semibold text-white ring-1 ring-white/40 hover:bg-white hover:text-brand-800">{t(`${k}.hero.cta`)}<ArrowRight className="h-4 w-4" /></button>
            </div>
            <img src={img("hero.jpg")} alt="" className="absolute top-0 right-0 h-full w-[56%] object-cover" />
          </div>
          <div className="grid grid-cols-8 gap-2 [&>button]:h-[76px]">
            {[{ id: 0, name: t(`${k}.allDishes`), icon: "" }, ...cats].map((c) => { const I = c.id ? ICONS[c.icon] ?? UtensilsCrossed : LayoutGrid; return (
              <button key={c.id} onClick={() => setCat(c.id)} className={`flex h-[68px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[12.5px] leading-tight font-medium ${cat === c.id ? "bg-brand-700 text-white" : "bg-white ring-1 ring-black/[0.06]"}`}><I className={`h-6 w-6 ${cat === c.id ? "" : "text-brand-600"}`} /><span className="line-clamp-1">{c.name}</span></button>
            ); })}
          </div>
          <Card className="py-3">
            <CardTitle small right={<Link to="/client/menu" className="text-[13px] font-medium text-brand-700">{t(`${k}.seeAll`)} →</Link>}><Flame className="mr-2 inline h-5 w-5 text-red-500" />{t(`${k}.popular`)}</CardTitle>
            <div className="grid grid-cols-6 gap-2">{list.map((x) => <DishCard key={x.id} d={x} fav={favs.includes(x.id)} onFav={toggle} small />)}</div>
          </Card>
          <Card className="py-3"><CardTitle small right={<Link to="/client/promos" className="text-[13px] font-medium text-brand-700">{t(`${k}.seeAll`)} →</Link>}><Percent className="mr-2 inline h-5 w-5 text-red-500" />{t(`${k}.promosTitle`)}</CardTitle><Promos /></Card>
        </div>
        <div className="space-y-3">
          <div className="relative flex h-[196px] items-center overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#eaf7ee,#f6fbf7)] pl-5 ring-1 ring-brand-500/15">
            <div className="z-10"><div className="flex items-center gap-2 font-semibold"><Star className="h-5 w-5 fill-amber-400 text-amber-400" />{t(`${k}.bonusTitle`)}</div><div className="my-2 text-[30px] font-extrabold">{fmtNum(d?.bonus ?? 0)} <span className="text-[22px] font-bold">{t(`${k}.bonusUnit`)}</span></div><Link to="/client/bonus" className="text-[14px] font-medium">{t(`${k}.bonusHistory`)} →</Link></div>
            <img src={img("gift.jpg")} alt="" className="absolute right-0 bottom-0 h-full w-[150px] object-cover mix-blend-multiply" />
          </div>
          <CartBox d={d} />
        </div>
      </div>
    </div>
  );
}

function Page({ icon, title, sub, children }: { icon: ReactNode; title: string; sub: string; children: ReactNode }) {
  return <div className="space-y-4"><CTop icon={icon} title={title} sub={sub} />{children}</div>;
}

export function HomeInfoPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  return (
    <Page icon={<Home />} title={t(`${k}.menu.home`)} sub={t(`${k}.homeSub`)}>
      <div className="relative flex h-[220px] overflow-hidden rounded-2xl bg-[linear-gradient(110deg,#0a5a2e,#1f9a4c)] text-white">
        <div className="z-10 flex flex-col justify-center pl-8"><h2 className="text-[32px] leading-tight font-extrabold whitespace-pre-line">{t(`${k}.hero.title`)}</h2><p className="mt-2 text-[15px] whitespace-pre-line">{t(`${k}.hero.text`)}</p><button onClick={() => nav("/client/menu")} className="mt-3 w-fit rounded-xl bg-white px-5 py-2 font-semibold text-brand-800">{t(`${k}.hero.cta`)} →</button></div>
        <img src={img("hero.jpg")} alt="" className="absolute top-0 right-0 h-full w-[50%] object-cover" />
      </div>
      <Promos />
      <Card><CardTitle small>{t(`${k}.about.title`)}</CardTitle><p className="text-[15px]">{t(`${k}.about.text`)}</p><p className="mt-2 text-[14px] text-slate-600">{t(`${k}.about.hours`)} · {t(`${k}.about.phone`)}</p></Card>
    </Page>
  );
}

export function MenuPage({ favOnly }: { favOnly?: boolean }) {
  const { t } = useTranslation();
  const { d, load } = useHome();
  const { favs, toggle } = useFav(d, load);
  const [cat, setCat] = useState(0);
  const q = new URLSearchParams(window.location.search).get("q") ?? "";
  const list = (d?.dishes ?? []).filter((x) => (favOnly ? favs.includes(x.id) : (!cat || x.categoryId === cat) && (!q || x.name.toLowerCase().includes(q.toLowerCase()))));
  return (
    <Page icon={favOnly ? <Heart /> : <UtensilsCrossed />} title={t(`${k}.menu.${favOnly ? "favorites" : "menu"}`)} sub={favOnly ? t(`${k}.fav.sub`) : t(`${k}.menuSub`)}>
      {!favOnly && <div className="flex flex-wrap gap-1.5">{[{ id: 0, name: t(`${k}.allDishes`) }, ...(d?.categories ?? [])].map((c) => <button key={c.id} onClick={() => setCat(c.id)} className={`rounded-lg px-3 py-1.5 text-[13.5px] ${cat === c.id ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}>{c.name}</button>)}</div>}
      {favOnly && !list.length && <Card><p className="text-slate-500">{t(`${k}.fav.none`)}</p></Card>}
      <div className="grid max-h-[calc(var(--vh)-200px)] grid-cols-6 gap-3 overflow-y-auto">{list.map((x) => <DishCard key={x.id} d={x} fav={favs.includes(x.id)} onFav={toggle} />)}</div>
    </Page>
  );
}

export function PromosPage() {
  const { t } = useTranslation();
  return <Page icon={<Percent />} title={t(`${k}.menu.promos`)} sub={t(`${k}.promosSub`)}><Promos /></Page>;
}

export function OrdersPage() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const [rows, setRows] = useState<COrder[]>([]);
  useEffect(() => { customerApi.orders().then((r) => setRows(r.rows)).catch(() => {}); }, []);
  const repeat = (o: COrder) => { cartStore.set(Object.fromEntries(o.items.map((i) => [i.dishId, i.qty]))); nav("/client"); };
  const tone = (s: string) => (s === "completed" ? "bg-brand-500/12 text-brand-800" : s === "cancelled" ? "bg-red-100 text-red-700" : s === "delivering" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700");
  return (
    <Page icon={<ClipboardList />} title={t(`${k}.menu.orders`)} sub={t(`${k}.ord.sub`)}>
      <div className="grid max-h-[calc(var(--vh)-150px)] grid-cols-2 gap-3 overflow-y-auto">{rows.map((o) => (
        <Card key={o.id} className="py-3">
          <div className="flex items-center gap-3"><b className="text-[17px]">№{o.id}</b><span className={`rounded-md px-2 py-0.5 text-[13px] ${tone(o.status)}`}>{t(`${k}.st.${o.status}`)}</span><span className="text-[13px] text-slate-600">{t(`${k}.${o.type === "delivery" ? "delivery" : "takeaway"}`)}</span><span className="ml-auto text-[13px] text-slate-600">{dt(o.at)}</span></div>
          <div className="mt-1 truncate text-[14px]">{o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")}</div>
          <div className="mt-1.5 flex items-center gap-3 text-[14px]"><b className="text-[16px]">{fmtMoney(o.total)}</b>{!!o.bonusEarned && <span className="text-amber-600">{t(`${k}.ord.earned`, { n: fmtNum(o.bonusEarned) })}</span>}<span className={o.paid ? "text-brand-700" : "text-red-600"}>{t(`${k}.ord.${o.paid ? "paid" : "unpaid"}`)}</span><button onClick={() => repeat(o)} className="ml-auto rounded-lg px-3 py-1 text-[13px] font-medium text-brand-700 ring-1 ring-brand-200">{t(`${k}.ord.repeat`)}</button></div>
        </Card>
      ))}</div>
    </Page>
  );
}

export function AddressesPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<{ id: number; label: string; address: string; is_default: number | boolean }[]>([]);
  const [f, setF] = useState({ label: "", address: "" });
  const load = useCallback(() => customerApi.addresses().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const add = async () => { try { await customerApi.addAddress(f); setF({ label: "", address: "" }); load(); showToast(t("manager.common.saved")); } catch { showToast(t("manager.common.error")); } };
  const del = async (id: number) => { try { await customerApi.delAddress(id); load(); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<MapPin />} title={t(`${k}.menu.addresses`)} sub={t(`${k}.adr.sub`)}>
      <div className="grid max-w-5xl grid-cols-[1fr_380px] gap-3">
        <Card><ul className="space-y-2">{rows.map((a) => <li key={a.id} className="flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-slate-200"><MapPin className="h-5 w-5 text-brand-600" /><div className="flex-1"><b>{a.label}</b>{!!a.is_default && <span className="ml-2 rounded bg-brand-500/12 px-1.5 text-[12px] text-brand-800">{t(`${k}.adr.def`)}</span>}<div className="text-[14px] text-slate-600">{a.address}</div></div><button onClick={() => del(a.id)} className="rounded-md bg-red-50 p-1.5 text-red-500"><Trash2 className="h-4 w-4" /></button></li>)}</ul></Card>
        <Card className="space-y-1"><CardTitle small>{t(`${k}.adr.add`)}</CardTitle>
          <Row label={t(`${k}.adr.label`)}><input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} className={inputCls} /></Row>
          <Row label={t(`${k}.adr.address`)}><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} className={inputCls} /></Row>
          <div className="flex justify-end pt-2"><PrimaryButton onClick={add} disabled={!f.label.trim() || f.address.trim().length < 5}>{t("manager.common.save")}</PrimaryButton></div>
        </Card>
      </div>
    </Page>
  );
}

export function PaymentsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [def, setDef] = useState(localStorage.getItem("customer.pay") ?? "click");
  const pick = (p: string) => { setDef(p); localStorage.setItem("customer.pay", p); showToast(t("manager.common.saved")); };
  const Ic: Record<string, typeof Wallet> = { click: Wallet, payme: Wallet, card: CreditCard, cash: Banknote };
  return (
    <Page icon={<CreditCard />} title={t(`${k}.menu.payments`)} sub={t(`${k}.pm.sub`)}>
      <div className="grid max-w-4xl grid-cols-2 gap-3">{["click", "payme", "card", "cash"].map((p) => { const I = Ic[p]; return (
        <button key={p} onClick={() => pick(p)} className={`flex items-center gap-3 rounded-2xl bg-white p-4 text-left ring-1 ${def === p ? "ring-2 ring-brand-600" : "ring-slate-200"}`}><I className="h-8 w-8 text-brand-700" /><b className="flex-1 text-[16px]">{t(`${k}.pay.${p}`)}</b>{def === p && <span className="flex items-center gap-1 text-[13px] text-brand-700"><Check className="h-4 w-4" />{t(`${k}.pm.def`)}</span>}</button>
      ); })}</div>
      <p className="text-[14px] text-slate-600">{t(`${k}.pm.note`)}</p>
    </Page>
  );
}

export function BonusPage() {
  const { t } = useTranslation();
  const [r, setR] = useState<Awaited<ReturnType<typeof customerApi.bonus>> | null>(null);
  useEffect(() => { customerApi.bonus().then(setR).catch(() => {}); }, []);
  return (
    <Page icon={<Gift />} title={t(`${k}.menu.bonus`)} sub={t(`${k}.bon.sub`)}>
      <div className="flex max-w-4xl items-center gap-4 rounded-2xl bg-[linear-gradient(120deg,#eaf7ee,#f6fbf7)] p-5 ring-1 ring-brand-500/15"><Star className="h-10 w-10 fill-amber-400 text-amber-400" /><div><div className="text-[32px] font-extrabold">{fmtNum(r?.balance ?? 0)} {t(`${k}.bonusUnit`)}</div><div className="text-slate-600">{t(`${k}.bon.rate`, { n: r?.rate ?? 2 })}</div></div></div>
      <Card className="max-w-4xl">
        <table className="w-full text-[14px]"><thead><tr className="bg-slate-50 text-left"><th className="px-2 py-2">{t(`${k}.bon.order`)}</th><th className="px-2 py-2">Sana</th><th className="px-2 py-2 text-right">{t(`${k}.total`)}</th><th className="px-2 py-2 text-right">{t(`${k}.bon.earned`)}</th><th className="px-2 py-2 text-right">{t(`${k}.bon.used`)}</th></tr></thead>
          <tbody>{r?.rows.map((x) => <tr key={x.id} className="border-b border-slate-50"><td className="px-2 py-1.5">№{x.id}</td><td className="px-2 py-1.5">{dt(x.at)}</td><td className="px-2 py-1.5 text-right">{fmtMoney(x.total)}</td><td className="px-2 py-1.5 text-right text-brand-700">+{fmtNum(x.earned)}</td><td className="px-2 py-1.5 text-right text-red-600">{x.used ? `−${fmtNum(x.used)}` : "—"}</td></tr>)}</tbody></table>
      </Card>
    </Page>
  );
}

export function FeedbackPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const [rows, setRows] = useState<{ id: number; rating: number; text: string; created_at: string }[]>([]);
  const [f, setF] = useState({ rating: 5, text: "" });
  const load = useCallback(() => customerApi.feedback().then((r) => setRows(r.rows)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  const send = async () => { try { await customerApi.sendFeedback(f); setF({ rating: 5, text: "" }); load(); showToast(t(`${k}.fb.sent`)); } catch { showToast(t("manager.common.error")); } };
  return (
    <Page icon={<MessageSquareText />} title={t(`${k}.menu.feedback`)} sub={t(`${k}.fb.sub`)}>
      <Card className="max-w-3xl space-y-3">
        <div className="flex gap-1">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setF({ ...f, rating: n })} aria-label={`${n}`}><Star className={`h-8 w-8 ${n <= f.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} /></button>)}</div>
        <textarea value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} maxLength={400} rows={3} placeholder={t(`${k}.fb.placeholder`)} className={`${inputCls} !h-auto py-2`} />
        <div className="flex justify-end"><PrimaryButton onClick={send} disabled={f.text.trim().length < 3}>{t(`${k}.fb.send`)}</PrimaryButton></div>
      </Card>
      <Card className="max-w-3xl"><CardTitle small>{t(`${k}.fb.mine`)}</CardTitle><ul className="space-y-2">{rows.map((r) => <li key={r.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[14px]"><div className="flex justify-between"><span className="text-amber-500">{"★".repeat(r.rating)}</span><span className="text-[12.5px] text-slate-500">{dt(r.created_at)}</span></div>{r.text}</li>)}</ul></Card>
    </Page>
  );
}

export function FaqPage() {
  const { t } = useTranslation();
  const items = t(`${k}.faq.items`, { returnObjects: true }) as [string, string][];
  return (
    <Page icon={<CircleHelp />} title={t(`${k}.menu.faq`)} sub={t(`${k}.faq.sub`)}>
      <div className="max-w-4xl space-y-2">{items.map(([q, a]) => <details key={q} className="rounded-2xl bg-white px-5 py-3 ring-1 ring-black/[0.06]"><summary className="cursor-pointer text-[15.5px] font-semibold">{q}</summary><p className="mt-2 text-[14.5px] text-slate-700">{a}</p></details>)}</div>
    </Page>
  );
}

