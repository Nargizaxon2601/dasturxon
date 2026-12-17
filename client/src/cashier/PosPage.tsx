import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import {
  Armchair, Baby, Banknote, Beef, Bookmark, Cake, Calculator, Check, ChefHat, Coffee, Coins, Croissant, CreditCard, Droplet, Egg, Gift, LayoutGrid,
  MessageCircle, Minus, Percent, Pizza, Plus, ReceiptText, Salad, ScanBarcode, Search, ShoppingBasket, ShoppingCart, Soup, Sparkles, Star, Trash2, Users, Utensils, X, Zap,
} from "lucide-react";
import { IconTile } from "../admin/components/Card";
import { Modal } from "../admin/components/Modal";
import { GhostButton, inputCls, PrimaryButton, Select } from "../admin/components/Controls";
import { ApiError } from "../lib/api";
import { cashierApi, type BonusCustomer, type PayMethod, type PosData, type Receipt } from "../lib/cashierApi";
import { fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { MTopbar } from "../manager/ui";
import { printReceipt, ReceiptModal } from "./Receipt";

const ICONS: Record<string, ComponentType<{ className?: string }>> = { utensils: Utensils, beef: Beef, salad: Salad, dumpling: ChefHat, croissant: Croissant, cup: Coffee, soup: Soup, cake: Cake, egg: Egg, baby: Baby, pizza: Pizza, droplet: Droplet };
const TONE: Record<string, string> = { orange: "text-amber-500", red: "text-red-500", green: "text-brand-600", purple: "text-violet-500", blue: "text-sky-500" };
const METHOD_ICON: Record<PayMethod, ComponentType<{ className?: string }>> = { cash: Banknote, click: Coins, payme: Sparkles, card: CreditCard };
const METHOD_TONE: Record<PayMethod, string> = { cash: "text-brand-700", click: "text-sky-600", payme: "text-teal-500", card: "text-violet-600" };

type Line = { dishId: number; qty: number };

export default function PosPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const k = "cashier";
  const cur = t("admin.currency");
  const [d, setD] = useState<PosData | null>(null);
  const [cat, setCat] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [avail, setAvail] = useState("all");
  const [sort, setSort] = useState("default");
  const [lines, setLines] = useState<Line[]>([]);
  const [table, setTable] = useState<number | null>(null);
  const [customer, setCustomer] = useState<BonusCustomer | null>(null);
  const [discount, setDiscount] = useState(0);
  const [bonusUse, setBonusUse] = useState(0);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PayMethod>((localStorage.getItem("cashier.method") as PayMethod) || "cash");
  const [dlg, setDlg] = useState<null | "table" | "customer" | "discount" | "note" | "cash">(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => cashierApi.dashboard().then((r) => { setD(r); setTable((x) => x ?? r.tables.find((tb) => tb.status !== "busy")?.number ?? null); }).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);

  const dish = (id: number) => d?.dishes.find((x) => x.id === id);
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const r = (d?.dishes ?? []).filter((x) => (cat === null || x.categoryId === cat) && (avail === "all" || x.available) && (!qq || x.name.toLowerCase().includes(qq) || x.code.toLowerCase().includes(qq)));
    return [...r].sort((a, b) => (sort === "priceAsc" ? a.price - b.price : sort === "priceDesc" ? b.price - a.price : sort === "name" ? a.name.localeCompare(b.name) : (a.image ? 0 : 1) - (b.image ? 0 : 1) || a.id - b.id));
  }, [d, cat, q, avail, sort]);
  const subtotal = lines.reduce((a, l) => a + l.qty * (dish(l.dishId)?.price ?? 0), 0);
  const total = Math.max(0, subtotal - discount - bonusUse);
  const count = lines.reduce((a, l) => a + l.qty, 0);

  const add = (id: number) => setLines((xs) => (xs.some((x) => x.dishId === id) ? xs.map((x) => (x.dishId === id ? { ...x, qty: x.qty + 1 } : x)) : [...xs, { dishId: id, qty: 1 }]));
  const setQty = (id: number, qty: number) => setLines((xs) => (qty <= 0 ? xs.filter((x) => x.dishId !== id) : xs.map((x) => (x.dishId === id ? { ...x, qty } : x))));
  const reset = () => { setLines([]); setDiscount(0); setBonusUse(0); setCustomer(null); setNote(""); };

  const submit = async (pay: boolean, received?: number) => {
    if (!lines.length) return showToast(t(`${k}.empty`));
    setBusy(true);
    try {
      const r = await cashierApi.createOrder({ type: table ? "dine_in" : "takeaway", table, guests: 2, note: note || undefined, items: lines, customerId: customer?.id ?? null, discount, bonusUse, method: pay ? method : null, received });
      reset(); setDlg(null); setTable(null);
      if (pay) { setReceipt(r.receipt); showToast(t(`${k}.paid`)); if (localStorage.getItem("cashier.autoPrint") === "1") setTimeout(() => printReceipt(document.getElementById("receipt")?.innerHTML ?? ""), 300); }
      else showToast(t(`${k}.saved`));
      await load();
    } catch (e) {
      const c = e instanceof ApiError ? e.code : "";
      showToast(c === "SHIFT_CLOSED" ? t(`${k}.shiftClosed`) : c === "BONUS_EXCEEDED" || c === "AMOUNT" || c === "VALIDATION" ? t("manager.common.invalid") : t("manager.common.error"));
    }
    setBusy(false);
  };

  const cards = d ? [
    { key: "sales", v: `${fmtNum(d.cards.sales)} ${cur}`, Icon: Coins, tone: "green" as const },
    { key: "orders", v: `${fmtNum(d.cards.orders)} ${t(`${k}.pcs`)}`, Icon: ShoppingBasket, tone: "purple" as const },
    { key: "avg", v: `${fmtNum(d.cards.avg)} ${cur}`, Icon: ReceiptText, tone: "blue" as const },
    { key: "discounts", v: `${fmtNum(d.cards.discounts)} ${cur}`, Icon: Percent, tone: "orange" as const },
    { key: "bonus", v: `${fmtNum(d.cards.bonus)} ${cur}`, Icon: Gift, tone: "green" as const },
  ] : [];
  const tb = d?.tables.find((x) => x.number === table);

  return (
    <div className="space-y-3">
      <div className="-mb-2"><MTopbar icon={<Calculator className="text-brand-600" />} title={t(`${k}.panel`)} subtitle={t(`${k}.subtitle`)} date={false} clock /></div>
      <div className="grid grid-cols-5 gap-3">
        {cards.map((c) => (
          <div key={c.key} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="md"><c.Icon className="h-7 w-7" /></IconTile>
            <div className="min-w-0"><div className="text-[14px] text-slate-700">{t(`${k}.cards.${c.key}`)}</div><div className="text-[21px] font-bold tracking-tight whitespace-nowrap">{c.v}</div></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_420px] gap-3">
        <div className="min-w-0 space-y-2.5">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button onClick={() => setCat(null)} className={`flex h-[56px] min-w-[96px] flex-col items-center justify-center gap-1 rounded-xl px-3 text-[13px] font-medium ${cat === null ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}><LayoutGrid className="h-5 w-5" />{t(`${k}.allDishes`)}</button>
            {d?.categories.filter((c) => d.dishes.some((x) => x.categoryId === c.id)).map((c) => {
              const Icon = ICONS[c.icon] ?? Utensils;
              return <button key={c.id} onClick={() => setCat(c.id)} className={`flex h-[56px] min-w-[96px] flex-col items-center justify-center gap-1 rounded-xl px-3 text-[13px] font-medium whitespace-nowrap ${cat === c.id ? "bg-brand-700 text-white" : "bg-white ring-1 ring-slate-200"}`}><Icon className={`h-5 w-5 ${cat === c.id ? "" : TONE[c.color] ?? ""}`} />{c.name}</button>;
            })}
          </div>
          <div className="flex gap-2">
            <span className="relative flex-1"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(`${k}.search`)} className={`${inputCls} pl-10`} /></span>
            <button className="flex h-10 w-10 items-center justify-center rounded-xl bg-white ring-1 ring-slate-200" title="Barcode" onClick={() => document.querySelector<HTMLInputElement>("input[placeholder]")?.focus()}><ScanBarcode className="h-5 w-5" /></button>
            <Select value={cat ?? ""} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)} className="w-44"><option value="">{t(`${k}.allCats`)}</option>{d?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <Select value={avail} onChange={(e) => setAvail(e.target.value)} className="w-40"><option value="all">{t(`${k}.allAvail`)}</option><option value="avail">{t(`${k}.onlyAvail`)}</option></Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)} className="w-44">{(["default", "name", "priceAsc", "priceDesc"] as const).map((s) => <option key={s} value={s}>{t(`${k}.sort.${s}`)}</option>)}</Select>
          </div>
          <div className="grid max-h-[calc(var(--vh)-420px)] min-h-[280px] grid-cols-6 gap-2 overflow-y-auto pr-1">
            {list.map((x) => (
              <div key={x.id} className={`relative flex flex-col rounded-2xl bg-white p-2 shadow-[0_2px_10px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04] ${x.available ? "" : "opacity-50"}`}>
                {x.badge && <span className={`absolute top-1.5 right-1.5 z-10 flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11.5px] font-semibold text-white ${x.badge === "popular" ? "bg-red-500" : "bg-violet-500"}`}><Star className="h-3 w-3" />{t(`${k}.${x.badge}`)}</span>}
                <div className="flex h-[64px] items-center justify-center overflow-hidden rounded-xl bg-slate-50">
                  {x.image ? <img src={x.image} alt={x.name} className="h-full w-full object-cover" /> : <Utensils className="h-8 w-8 text-slate-300" />}
                </div>
                <b className="mt-1.5 truncate text-[14px]">{x.name}</b>
                <span className="text-[14px] font-bold text-brand-700">{fmtNum(x.price)} {cur}</span>
                <button disabled={!x.available} onClick={() => add(x.id)} className="mt-1 flex h-7 items-center justify-center gap-1 rounded-lg bg-brand-500/10 text-[13px] font-semibold text-brand-800 hover:bg-brand-500/20 disabled:cursor-not-allowed">
                  {x.available ? <><Plus className="h-4 w-4" />{t(`${k}.add`)}</> : t(`${k}.unavailable`)}
                </button>
              </div>
            ))}
          </div>
          <div className="rounded-2xl bg-white p-2.5 ring-1 ring-black/[0.04]">
            <div className="mb-1.5 flex items-center gap-1.5 text-[15px] font-bold"><Zap className="h-4 w-4 text-brand-600" />{t(`${k}.quick.title`)}</div>
            <div className="grid grid-cols-6 gap-2">
              {([["table", Armchair, "bg-brand-500/10 text-brand-800", () => setDlg("table")], ["customer", Users, "bg-sky-500/10 text-sky-800", () => setDlg("customer")], ["discount", Percent, "bg-violet-500/10 text-violet-800", () => setDlg("discount")],
                ["note", MessageCircle, "bg-slate-500/10 text-slate-800", () => setDlg("note")], ["save", Bookmark, "bg-brand-500/10 text-brand-800", () => submit(false)], ["cancel", Trash2, "bg-red-500/10 text-red-700", reset]] as const).map(([key, Icon, cls, fn]) => (
                <button key={key} onClick={fn} className={`flex h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[12.5px] font-medium ${cls}`}><Icon className="h-5 w-5" />{t(`${k}.quick.${key}`)}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-2xl bg-white p-3.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
          <div className="flex items-start gap-2">
            <ShoppingCart className="mt-0.5 h-6 w-6 text-brand-600" />
            <div className="flex-1"><b className="text-[18px]">{t(`${k}.current`)}</b><div className="text-[13px] text-slate-600">№ {d?.nextNo ?? "—"}</div></div>
            <button onClick={() => setDlg("table")} className="flex items-center gap-1.5 rounded-xl bg-brand-500/10 px-3 py-1.5 text-[13.5px] font-semibold text-brand-800"><Armchair className="h-4 w-4" />{tb ? `${t(`${k}.hall`)} – ${t(`${k}.tableN`, { n: tb.number })}` : t(`${k}.takeaway`)}</button>
            <button onClick={reset} className="rounded-lg p-1 hover:bg-slate-100" aria-label="clear"><X className="h-5 w-5" /></button>
          </div>
          <div className="mt-2 min-h-[120px] flex-1 overflow-y-auto">
            <table className="w-full text-[13.5px]">
              <thead><tr className="bg-slate-50 text-left text-slate-700"><th className="px-1.5 py-1.5">#</th><th className="px-1.5 py-1.5">{t(`${k}.col.name`)}</th><th className="px-1.5 py-1.5 text-center">{t(`${k}.col.qty`)}</th><th className="px-1.5 py-1.5 text-right">{t(`${k}.col.price`)}</th><th className="px-1.5 py-1.5 text-right">{t(`${k}.col.sum`)}</th><th /></tr></thead>
              <tbody>
                {lines.length === 0 && <tr><td colSpan={6} className="px-2 py-6 text-center text-[13px] text-slate-500">{t(`${k}.empty`)}</td></tr>}
                {lines.map((l, i) => { const x = dish(l.dishId); return (
                  <tr key={l.dishId} className="border-b border-slate-100">
                    <td className="px-1.5 py-1.5">{i + 1}</td>
                    <td className="max-w-[110px] truncate px-1.5 py-1.5">{x?.name}</td>
                    <td className="px-1 py-1.5"><span className="flex items-center justify-center gap-1.5">
                      <button onClick={() => setQty(l.dishId, l.qty - 1)} className="flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-slate-300"><Minus className="h-3.5 w-3.5" /></button>
                      <b className="w-5 text-center">{l.qty}</b>
                      <button onClick={() => setQty(l.dishId, l.qty + 1)} className="flex h-6 w-6 items-center justify-center rounded-full ring-1 ring-slate-300"><Plus className="h-3.5 w-3.5" /></button></span></td>
                    <td className="px-1.5 py-1.5 text-right">{fmtNum(x?.price ?? 0)}</td>
                    <td className="px-1.5 py-1.5 text-right font-semibold">{fmtNum(l.qty * (x?.price ?? 0))}</td>
                    <td className="pl-1"><button onClick={() => setQty(l.dishId, 0)} className="rounded p-1 text-red-500 hover:bg-red-50" aria-label="remove"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 space-y-1.5 rounded-xl p-2 ring-1 ring-slate-200 text-[13.5px]">
            <div className="flex items-center gap-2"><Gift className="h-4 w-4 text-red-500" /><span className="flex-1">{t(`${k}.discount`)}</span><span>− {fmtNum(discount)} {cur}</span><button onClick={() => setDlg("discount")} className="ml-2 rounded-lg bg-brand-500/10 px-2 py-0.5 text-[12.5px] font-semibold text-brand-800">+ {t(`${k}.apply`)}</button></div>
            <div className="flex items-center gap-2"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="flex-1">{t(`${k}.bonus`)}{customer ? ` · ${customer.name}` : ""}</span><span>− {fmtNum(bonusUse)} {cur}</span><button onClick={() => setDlg("customer")} className="ml-2 rounded-lg bg-brand-500/10 px-2 py-0.5 text-[12.5px] font-semibold text-brand-800">+ {t(`${k}.apply`)}</button></div>
          </div>
          <div className="mt-2 flex items-center rounded-xl bg-brand-500/10 px-4 py-2.5"><b className="text-[17px]">{t(`${k}.total`)}:</b><span className="ml-8 text-[16px]">{count} {t(`${k}.pcs`)}</span><b className="ml-auto text-[24px]">{fmtNum(total)} {cur}</b></div>
          <div className="mt-2 flex items-center gap-1.5 text-[15px] font-bold"><Zap className="h-4 w-4 text-brand-600" />{t(`${k}.payMethod`)}</div>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {(["cash", "click", "payme", "card"] as const).map((m) => { const Icon = METHOD_ICON[m]; return (
              <button key={m} onClick={() => setMethod(m)} className={`flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-[13.5px] font-medium ring-1 ${method === m ? "bg-brand-500/10 ring-2 ring-brand-600" : "ring-slate-200 hover:bg-slate-50"}`}><Icon className={`h-6 w-6 ${METHOD_TONE[m]}`} />{t(`${k}.methods.${m}`)}</button>
            ); })}
          </div>
          <button disabled={busy || !lines.length} onClick={() => (method === "cash" ? setDlg("cash") : submit(true))} className="mt-2.5 flex h-[52px] items-center justify-center gap-2 rounded-xl bg-brand-700 text-[17px] font-semibold text-white shadow hover:bg-brand-600 disabled:opacity-60">
            <Check className="h-6 w-6" />{t(`${k}.accept`, { sum: `${fmtNum(total)} ${cur}` })}
          </button>
        </div>
      </div>

      {dlg === "table" && (
        <Modal title={t(`${k}.pickTable`)} onClose={() => setDlg(null)} width="max-w-lg">
          <div className="grid grid-cols-6 gap-2">
            <button onClick={() => { setTable(null); setDlg(null); }} className="col-span-6 rounded-xl py-2 text-[14px] ring-1 ring-slate-200 hover:bg-slate-50">{t(`${k}.noTable`)}</button>
            {d?.tables.map((x) => (
              <button key={x.id} disabled={x.status === "busy"} onClick={() => { setTable(x.number); setDlg(null); }}
                className={`h-14 rounded-xl text-[15px] font-bold ring-1 disabled:opacity-40 ${table === x.number ? "bg-brand-700 text-white" : x.status === "reserved" ? "bg-violet-500/10 ring-violet-300" : x.status === "busy" ? "bg-red-500/10 ring-red-300" : "bg-brand-500/10 ring-brand-300"}`}>{x.number}<div className="text-[11px] font-normal">{x.hall}</div></button>
            ))}
          </div>
        </Modal>
      )}
      {dlg === "customer" && <CustomerDialog onClose={() => setDlg(null)} subtotal={subtotal - discount} picked={customer} onPick={(c, b) => { setCustomer(c); setBonusUse(b); setDlg(null); }} />}
      {dlg === "discount" && <DiscountDialog subtotal={subtotal} onClose={() => setDlg(null)} onApply={(v) => { setDiscount(v); setBonusUse((b) => Math.min(b, Math.max(0, subtotal - v))); setDlg(null); }} />}
      {dlg === "note" && (
        <Modal title={t(`${k}.noteTitle`)} onClose={() => setDlg(null)} width="max-w-md">
          <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 200))} rows={3} className={`${inputCls} h-auto py-2`} />
          <div className="mt-3 flex justify-end"><PrimaryButton onClick={() => setDlg(null)}>{t("manager.common.save")}</PrimaryButton></div>
        </Modal>
      )}
      {dlg === "cash" && <CashDialog total={total} onClose={() => setDlg(null)} onPay={(rcv) => submit(true, rcv)} busy={busy} />}
      {receipt && <ReceiptModal r={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function CashDialog({ total, onClose, onPay, busy }: { total: number; onClose: () => void; onPay: (received: number) => void; busy: boolean }) {
  const { t } = useTranslation();
  const [v, setV] = useState(total);
  const quick = [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000].filter((x, i, a) => a.indexOf(x) === i);
  return (
    <Modal title={`${t("cashier.methods.cash")}: ${fmtNum(total)} ${t("admin.currency")}`} onClose={onClose} width="max-w-md">
      <label className="text-[14px]">{t("cashier.received")}<input type="number" value={v} onChange={(e) => setV(Number(e.target.value))} className={`${inputCls} mt-1 text-[18px] font-bold`} autoFocus /></label>
      <div className="mt-2 flex gap-2">{quick.map((x) => <GhostButton key={x} onClick={() => setV(x)}>{fmtNum(x)}</GhostButton>)}</div>
      <div className="mt-3 flex justify-between rounded-xl bg-slate-50 px-4 py-3 text-[17px]"><span>{t("cashier.change")}</span><b className={v < total ? "text-red-600" : ""}>{fmtNum(Math.max(0, v - total))} {t("admin.currency")}</b></div>
      <PrimaryButton className="mt-4 w-full" disabled={busy || v < total} onClick={() => onPay(v)}><Check className="h-5 w-5" />{t("cashier.accept", { sum: `${fmtNum(total)} ${t("admin.currency")}` })}</PrimaryButton>
    </Modal>
  );
}

function DiscountDialog({ subtotal, onClose, onApply }: { subtotal: number; onClose: () => void; onApply: (v: number) => void }) {
  const { t } = useTranslation();
  const [pct, setPct] = useState(0);
  const [sum, setSum] = useState(0);
  const value = Math.min(sum || Math.round((subtotal * pct) / 100 / 100) * 100, Math.round(subtotal * 0.2));
  return (
    <Modal title={t("cashier.quick.discount")} onClose={onClose} width="max-w-md">
      <div className="flex flex-wrap gap-2">{[0, 5, 10, 15, 20].map((p) => <button key={p} onClick={() => { setPct(p); setSum(0); }} className={`rounded-xl px-4 py-2 font-semibold ring-1 ${pct === p && !sum ? "bg-brand-700 text-white" : "ring-slate-200"}`}>{p}%</button>)}</div>
      <label className="mt-3 block text-[14px]">{t("cashier.discountSum")}<input type="number" min={0} value={sum || ""} onChange={(e) => setSum(Number(e.target.value))} className={`${inputCls} mt-1`} /></label>
      <p className="mt-2 text-[13px] text-slate-600">{t("cashier.promos.r1")}</p>
      <div className="mt-3 flex items-center justify-between"><b>− {fmtNum(value)} {t("admin.currency")}</b><PrimaryButton onClick={() => onApply(value)}>{t("cashier.apply")}</PrimaryButton></div>
    </Modal>
  );
}

function CustomerDialog({ onClose, onPick, subtotal, picked }: { onClose: () => void; onPick: (c: BonusCustomer | null, bonus: number) => void; subtotal: number; picked: BonusCustomer | null }) {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<BonusCustomer[]>([]);
  const [sel, setSel] = useState<BonusCustomer | null>(picked);
  const [use, setUse] = useState(0);
  useEffect(() => { const id = setTimeout(() => cashierApi.customers({ q, limit: 8 }).then((r) => setRows(r.rows)).catch(() => {}), 250); return () => clearTimeout(id); }, [q]);
  const max = sel ? Math.max(0, Math.min(sel.bonus, Math.floor(subtotal / 2))) : 0;
  return (
    <Modal title={t("cashier.pickCustomer")} onClose={onClose} width="max-w-lg">
      <span className="relative block"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("manager.common.search")} className={`${inputCls} pl-10`} autoFocus /></span>
      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
        {rows.map((c) => (
          <li key={c.id}><button onClick={() => { setSel(c); setUse(0); }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[14px] ${sel?.id === c.id ? "bg-brand-500/10 ring-1 ring-brand-500" : "hover:bg-slate-50"}`}>
            <span className="flex-1"><b>{c.name}</b><span className="block text-[12.5px] text-slate-500">{c.phone}</span></span>
            <span className="text-right"><b className="text-amber-600">{fmtNum(c.bonus)}</b><span className="block text-[12px] text-slate-500">bonus</span></span>
          </button></li>
        ))}
      </ul>
      {sel && (
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[14px]">
          <div>{t("cashier.bonusAvail", { n: fmtNum(sel.bonus) })}</div>
          <div className="mt-2 flex gap-2"><input type="number" min={0} max={max} value={use} onChange={(e) => setUse(Math.min(max, Math.max(0, Number(e.target.value))))} className={inputCls} /><GhostButton onClick={() => setUse(max)}>Max</GhostButton></div>
        </div>
      )}
      <div className="mt-4 flex justify-between gap-2"><GhostButton onClick={() => onPick(null, 0)}>{t("manager.common.cancel")}</GhostButton><PrimaryButton disabled={!sel} onClick={() => onPick(sel, use)}>{t("cashier.apply")}</PrimaryButton></div>
    </Modal>
  );
}
