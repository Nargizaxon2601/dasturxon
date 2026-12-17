import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Calculator, CircleDollarSign, CreditCard, Gift, History, Percent, Printer, Receipt as ReceiptIcon, Search, Settings, Star, Timer, Undo2, Users, Wallet } from "lucide-react";
import { Card, CardTitle } from "../admin/components/Card";
import { Donut } from "../admin/components/Donut";
import { GhostButton, inputCls, Pill, PrimaryButton, Select, Switch, Row } from "../admin/components/Controls";
import { ApiError, catalogApi, type CatalogRefs } from "../lib/api";
import { cashierApi, type BonusCustomer, type CRow, type DayReport, type PayMethod, type Receipt } from "../lib/cashierApi";
import { fmtDateTime, fmtNum } from "../lib/format";
import { useManager } from "../manager/ManagerLayout";
import { CAT_COLORS, dmy, MTopbar, Pager, Stat } from "../manager/ui";
import { printReceipt, ReceiptModal, ReceiptView } from "./Receipt";

const k = "cashier";
const useCur = () => { const { t } = useTranslation(); return t("admin.currency"); };

function PayPill({ r }: { r: CRow }) {
  const { t } = useTranslation();
  if (r.status === "cancelled") return <Pill tone="red">{t(`${k}.status.cancelled`)}</Pill>;
  if (r.refunded > 0) return <Pill tone="orange">{t(`${k}.status.refunded`)}</Pill>;
  return r.paid ? <Pill tone="green">{t(`${k}.status.paid`)}</Pill> : <Pill tone="purple">{t(`${k}.status.unpaid`)}</Pill>;
}

/** Buyurtmalar tarixi va Cheklar (paidOnly) */
export function HistoryPage({ paidOnly }: { paidOnly?: boolean }) {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const cur = useCur();
  const [status, setStatus] = useState(paidOnly ? "paid" : "all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ total: number; limit: number; rows: CRow[] } | null>(null);
  const [rc, setRc] = useState<Receipt | null>(null);
  const [payFor, setPayFor] = useState<CRow | null>(null);
  const load = useCallback(() => cashierApi.orders({ day, status, q, page }).then(setD).catch(() => showToast(t("manager.common.error"))), [day, status, q, page, showToast, t]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => setPage(1), [day, status, q]);
  const open = (id: number) => cashierApi.receipt(id).then(setRc).catch(() => showToast(t("manager.common.error")));
  const pay = async (m: PayMethod) => {
    if (!payFor) return;
    try { const r = await cashierApi.pay(payFor.id, m); setPayFor(null); setRc(r.receipt); await load(); }
    catch (e) { showToast(e instanceof ApiError && e.code === "SHIFT_CLOSED" ? t(`${k}.shiftClosed`) : t("manager.common.error")); }
  };
  return (
    <div className="space-y-4">
      <MTopbar icon={paidOnly ? <ReceiptIcon /> : <History />} title={t(`${k}.menu.${paidOnly ? "receipts" : "history"}`)} subtitle={t(`${k}.${paidOnly ? "receipts" : "history"}.subtitle`)} />
      <div className="flex items-center gap-2">
        {!paidOnly && (["all", "paid", "unpaid", "refunded", "cancelled"] as const).map((s) => (
          <button key={s} onClick={() => setStatus(s)} className={`rounded-xl px-4 py-2 text-[14px] font-medium ring-1 ${status === s ? "bg-brand-700 text-white ring-brand-700" : "bg-white ring-slate-200"}`}>{t(`${k}.status.${s}`)}</button>
        ))}
        <span className="relative ml-auto"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t(`${k}.history.search`)} className={`${inputCls} w-64 pl-10`} /></span>
      </div>
      <Card>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left">{["#", "time", "type", "table", "customer", "cashier", "discount", "sum", "method", "status", ""].map((c, i) => <th key={i} className="px-2 py-2 font-semibold">{c === "#" ? "№" : c === "time" ? t("manager.col.time") : c === "type" ? t("manager.col.type") : c === "table" ? t("manager.col.table") : c === "customer" ? t(`${k}.receipt.customer`) : c === "cashier" ? t(`${k}.receipt.cashier`) : c === "discount" ? t(`${k}.discount`) : c === "sum" ? t("manager.col.sum") : c === "method" ? t(`${k}.payMethod`) : c === "status" ? t("manager.col.status") : ""}</th>)}</tr></thead>
          <tbody>
            {d?.rows.length === 0 && <tr><td colSpan={11} className="py-8 text-center text-slate-500">{t("manager.common.empty")}</td></tr>}
            {d?.rows.map((r) => (
              <tr key={r.id} className="border-b border-slate-100">
                <td className="px-2 py-2 font-semibold">{r.id}</td><td className="px-2 py-2">{r.time}</td><td className="px-2 py-2">{t(`manager.type.${r.type}`)}</td><td className="px-2 py-2">{r.table ?? "—"}</td>
                <td className="px-2 py-2">{r.customer ?? "—"}</td><td className="px-2 py-2">{r.cashier ?? "—"}</td><td className="px-2 py-2">{r.discount + r.bonusUsed ? fmtNum(r.discount + r.bonusUsed) : "—"}</td>
                <td className="px-2 py-2 font-semibold whitespace-nowrap">{fmtNum(r.total)} {cur}</td><td className="px-2 py-2">{r.method ? t(`${k}.methods.${r.method}`) : "—"}</td><td className="px-2 py-2"><PayPill r={r} /></td>
                <td className="px-2 py-2 whitespace-nowrap">
                  <button onClick={() => open(r.id)} className="rounded-lg px-2 py-1 text-[13px] font-medium text-brand-700 hover:bg-brand-500/10">{t(`${k}.receipt.title`)}</button>
                  {!r.paid && r.status !== "cancelled" && <button onClick={() => setPayFor(r)} className="rounded-lg bg-brand-700 px-2 py-1 text-[13px] font-medium text-white">{t(`${k}.history.pay`)}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {d && <Pager page={page} total={d.total} limit={d.limit} onPage={setPage} />}
      </Card>
      {rc && <ReceiptModal r={rc} onClose={() => setRc(null)} />}
      {payFor && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40" onMouseDown={() => setPayFor(null)}>
          <div className="w-[420px] rounded-2xl bg-white p-6" onMouseDown={(e) => e.stopPropagation()}>
            <h2 className="mb-1 text-xl font-bold">№ {payFor.id} — {fmtNum(payFor.total)} {cur}</h2>
            <p className="mb-4 text-[14px] text-slate-600">{t(`${k}.payMethod`)}</p>
            <div className="grid grid-cols-2 gap-2">{(["cash", "click", "payme", "card"] as const).map((m) => <GhostButton key={m} className="h-12" onClick={() => pay(m)}>{t(`${k}.methods.${m}`)}</GhostButton>)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

const MCOL: Record<PayMethod, string> = { cash: "#1f9a4c", click: "#2f80ed", payme: "#14b8a6", card: "#a66cf0" };

export function PaymentsPage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const cur = useCur();
  const [d, setD] = useState<{ report: DayReport; rows: CRow[] } | null>(null);
  useEffect(() => { cashierApi.payments(day).then(setD).catch(() => showToast(t("manager.common.error"))); }, [day, showToast, t]);
  const r = d?.report;
  return (
    <div className="space-y-4">
      <MTopbar icon={<CreditCard />} title={t(`${k}.menu.payments`)} subtitle={t(`${k}.payments.subtitle`)} />
      <div className="grid grid-cols-5 gap-3">
        <Stat label={t(`${k}.payments.total`)} value={fmtNum(r?.gross ?? 0)} unit={cur} Icon={Wallet} tone="green" />
        {r?.methods.map((m, i) => <Stat key={m.method} label={`${t(`${k}.methods.${m.method}`)} · ${m.orders} ${t(`${k}.pcs`)}`} value={fmtNum(m.amount)} unit={cur} Icon={CreditCard} tone={(["green", "blue", "purple", "orange"] as const)[i]} />)}
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-4">
        <Card>
          <CardTitle>{t(`${k}.payments.byMethod`)}</CardTitle>
          <div className="flex items-center gap-5">
            <Donut size={170} thickness={30} segments={(r?.methods ?? []).map((m) => ({ value: m.amount, color: MCOL[m.method] }))}><b className="text-[15px]">{fmtNum(r?.gross ?? 0)}</b><span className="text-[12px]">{cur}</span></Donut>
            <ul className="flex-1 space-y-2.5 text-[14px]">{r?.methods.map((m) => <li key={m.method} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: MCOL[m.method] }} /><span className="flex-1">{t(`${k}.methods.${m.method}`)}</span><b>{r.gross ? Math.round((m.amount / r.gross) * 1000) / 10 : 0}%</b></li>)}</ul>
          </div>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[14px]">
            <div className="flex justify-between"><span>{t(`${k}.cards.discounts`)}</span><b>{fmtNum(r?.discounts ?? 0)}</b></div>
            <div className="flex justify-between"><span>{t(`${k}.report.bonusUsed`)}</span><b>{fmtNum(r?.bonusUsed ?? 0)}</b></div>
            <div className="flex justify-between"><span>{t(`${k}.report.refunds`)}</span><b className="text-red-600">{fmtNum(r?.refunds ?? 0)}</b></div>
          </div>
        </Card>
        <Card>
          <CardTitle>{t(`${k}.payments.last`)}</CardTitle>
          <table className="w-full text-[14px]"><tbody>
            {d?.rows.map((x) => <tr key={x.id} className="border-b border-slate-100"><td className="py-2 font-semibold">№ {x.id}</td><td className="py-2">{x.time}</td><td className="py-2">{x.customer ?? "—"}</td><td className="py-2"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: x.method ? MCOL[x.method] : "#ccc" }} />{x.method ? t(`${k}.methods.${x.method}`) : "—"}</span></td><td className="py-2 text-right font-semibold">{fmtNum(x.total)} {cur}</td></tr>)}
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}

export function RefundPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const cur = useCur();
  const [no, setNo] = useState("");
  const [rc, setRc] = useState<Receipt | null>(null);
  const [amount, setAmount] = useState(0);
  const reasons = t(`${k}.refund.reasons`, { returnObjects: true }) as string[];
  const [reason, setReason] = useState(reasons[0]);
  const [list, setList] = useState<Awaited<ReturnType<typeof cashierApi.refunds>> | null>(null);
  const loadList = useCallback(() => cashierApi.refunds().then(setList).catch(() => {}), []);
  useEffect(() => { loadList(); }, [loadList]);
  const find = async () => {
    try { const r = await cashierApi.receipt(Number(no.replace(/\D/g, ""))); if (!r.paidAt) throw new Error(); setRc(r); setAmount(r.total - r.refunded); } catch { setRc(null); showToast(t(`${k}.refund.notFound`)); }
  };
  const submit = async () => {
    if (!rc) return;
    try { const r = await cashierApi.refund(rc.id, amount, reason); setRc(r.receipt); setAmount(0); showToast(t(`${k}.refund.done`)); loadList(); } catch { showToast(t("manager.common.invalid")); }
  };
  const left = rc ? rc.total - rc.refunded : 0;
  return (
    <div className="space-y-4">
      <MTopbar icon={<Undo2 />} title={t(`${k}.menu.refund`)} subtitle={t(`${k}.refund.subtitle`)} date={false} clock />
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.refund.today`)} value={fmtNum(list?.today ?? 0)} unit={cur} Icon={Undo2} tone="red" />
        <Stat label={t(`${k}.refund.month`)} value={fmtNum(list?.month ?? 0)} unit={cur} Icon={CircleDollarSign} tone="orange" />
        <Stat label={t(`${k}.refund.list`)} value={String(list?.rows.length ?? 0)} unit={t(`${k}.pcs`)} Icon={ReceiptIcon} tone="slate" />
      </div>
      <div className="grid grid-cols-[1fr_1fr] gap-4">
        <Card>
          <div className="flex gap-2"><input value={no} onChange={(e) => setNo(e.target.value)} onKeyDown={(e) => e.key === "Enter" && find()} placeholder={t(`${k}.refund.find`)} className={inputCls} /><PrimaryButton className="h-10" onClick={find}><Search className="h-4 w-4" />{t(`${k}.refund.load`)}</PrimaryButton></div>
          {rc && (
            <div className="mt-4 grid grid-cols-[1fr_1fr] gap-4">
              <ReceiptView r={rc} />
              <div className="space-y-3 text-[14px]">
                <p className="font-semibold">{t(`${k}.refund.available`, { n: fmtNum(left) })}</p>
                <label className="block">{t(`${k}.refund.amount`)}<input type="number" min={0} max={left} value={amount} onChange={(e) => setAmount(Math.min(left, Number(e.target.value)))} className={`${inputCls} mt-1`} /></label>
                <label className="block">{t(`${k}.refund.reason`)}<Select value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full">{reasons.map((x) => <option key={x}>{x}</option>)}</Select></label>
                <PrimaryButton className="w-full bg-red-600 hover:bg-red-700" disabled={!amount || amount > left} onClick={submit}><Undo2 className="h-5 w-5" />{t(`${k}.refund.submit`)}</PrimaryButton>
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardTitle>{t(`${k}.refund.list`)}</CardTitle>
          <table className="w-full text-[14px]"><tbody>
            {list?.rows.map((r) => <tr key={r.id} className="border-b border-slate-100"><td className="py-2 font-semibold">№ {r.orderId}</td><td className="py-2">{fmtDateTime(r.at)}</td><td className="py-2 text-slate-600">{r.reason}</td><td className="py-2 text-right font-semibold text-red-600">−{fmtNum(r.amount)}</td></tr>)}
          </tbody></table>
        </Card>
      </div>
    </div>
  );
}

export function PromosPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const cur = useCur();
  const [refs, setRefs] = useState<CatalogRefs | null>(null);
  const [pos, setPos] = useState<{ discounts: number; bonus: number } | null>(null);
  const [cats, setCats] = useState<{ id: number; name: string }[]>([]);
  useEffect(() => {
    catalogApi.refs().then(setRefs).catch(() => showToast(t("manager.common.error")));
    cashierApi.dashboard().then((d) => { setPos(d.cards); setCats(d.categories); }).catch(() => {});
  }, [showToast, t]);
  const today = new Date().toISOString().slice(0, 10);
  const active = refs?.promos.filter((p) => p.isActive && p.starts <= today && p.ends >= today) ?? [];
  return (
    <div className="space-y-4">
      <MTopbar icon={<Percent />} title={t(`${k}.menu.promos`)} subtitle={t(`${k}.promos.subtitle`)} date={false} clock />
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t(`${k}.promos.active`)} value={String(active.length)} unit={t(`${k}.pcs`)} Icon={Percent} tone="purple" />
        <Stat label={t(`${k}.promos.todayDiscounts`)} value={fmtNum(pos?.discounts ?? 0)} unit={cur} Icon={Gift} tone="orange" />
        <Stat label={t(`${k}.promos.todayBonus`)} value={fmtNum(pos?.bonus ?? 0)} unit={cur} Icon={Star} tone="green" />
      </div>
      <div className="grid grid-cols-[2fr_1fr] gap-4">
        <Card>
          <CardTitle>{t(`${k}.promos.active`)}</CardTitle>
          <div className="grid grid-cols-2 gap-3">
            {active.length === 0 && <p className="text-slate-500">{t("manager.common.empty")}</p>}
            {active.map((p) => (
              <div key={p.id} className="flex items-center gap-4 rounded-2xl bg-[linear-gradient(135deg,#fff_50%,#f3ecff)] p-4 ring-1 ring-violet-200">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-500 text-[22px] font-bold text-white">-{p.discount}%</span>
                <div><b className="text-[16px]">{p.title}</b><div className="text-[13.5px] text-slate-600">{t(`${k}.promos.category`)}: {cats.find((c) => c.id === p.categoryId)?.name ?? t(`${k}.promos.all`)}</div><div className="text-[13px] text-slate-500">{dmy(p.starts)} — {dmy(p.ends)}</div></div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>{t(`${k}.promos.rules`)}</CardTitle>
          <ul className="space-y-3 text-[14.5px]">{(["r1", "r2", "r3"] as const).map((r) => <li key={r} className="flex gap-2"><Percent className="h-5 w-5 shrink-0 text-brand-600" />{t(`${k}.promos.${r}`)}</li>)}</ul>
        </Card>
      </div>
    </div>
  );
}

export function CustomersPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const cur = useCur();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [d, setD] = useState<{ total: number; limit: number; rows: BonusCustomer[] } | null>(null);
  useEffect(() => { const id = setTimeout(() => cashierApi.customers({ q, page }).then(setD).catch(() => showToast(t("manager.common.error"))), 200); return () => clearTimeout(id); }, [q, page, showToast, t]);
  useEffect(() => setPage(1), [q]);
  const LV = { gold: "orange", silver: "slate", bronze: "red" } as const;
  return (
    <div className="space-y-4">
      <MTopbar icon={<Users />} title={t(`${k}.menu.customers`)} subtitle={t(`${k}.customers.subtitle`)} date={false} clock />
      <Card>
        <span className="relative mb-3 block w-80"><Search className="absolute top-2.5 left-3 h-5 w-5 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("manager.common.search")} className={`${inputCls} pl-10`} /></span>
        <table className="w-full text-[14px]">
          <thead><tr className="bg-slate-50 text-left"><th className="px-2 py-2">{t(`${k}.receipt.customer`)}</th><th className="px-2 py-2">{t("manager.tables.phone")}</th><th className="px-2 py-2">{t(`${k}.customers.orders`)}</th><th className="px-2 py-2">{t(`${k}.customers.spent`)}</th><th className="px-2 py-2">{t(`${k}.customers.bonus`)}</th><th className="px-2 py-2">{t(`${k}.customers.level`)}</th><th className="px-2 py-2">{t(`${k}.customers.last`)}</th></tr></thead>
          <tbody>{d?.rows.map((c) => (
            <tr key={c.id} className="border-b border-slate-100">
              <td className="px-2 py-2 font-semibold">{c.name}</td><td className="px-2 py-2">{c.phone}</td><td className="px-2 py-2">{c.orders}</td><td className="px-2 py-2">{fmtNum(c.spent)} {cur}</td>
              <td className="px-2 py-2 font-bold text-amber-600"><Star className="mr-1 inline h-4 w-4 fill-amber-400 text-amber-400" />{fmtNum(c.bonus)}</td>
              <td className="px-2 py-2"><Pill tone={LV[c.level]}>{t(`${k}.customers.levels.${c.level}`)}</Pill></td><td className="px-2 py-2">{c.last ? dmy(c.last) : "—"}</td>
            </tr>
          ))}</tbody>
        </table>
        {d && <Pager page={page} total={d.total} limit={d.limit} onPage={setPage} />}
      </Card>
    </div>
  );
}

export function ReportPage() {
  const { t } = useTranslation();
  const { day, showToast } = useManager();
  const cur = useCur();
  const [r, setR] = useState<Awaited<ReturnType<typeof cashierApi.report>> | null>(null);
  useEffect(() => { cashierApi.report(day).then(setR).catch(() => showToast(t("manager.common.error"))); }, [day, showToast, t]);
  const line = (a: string, b: string, cls = "") => <div className={`flex justify-between border-b border-dashed border-slate-200 py-1.5 ${cls}`}><span>{a}</span><b>{b}</b></div>;
  return (
    <div className="space-y-4">
      <MTopbar icon={<Calculator />} title={t(`${k}.menu.report`)} subtitle={t(`${k}.report.subtitle`)} />
      <div className="grid grid-cols-4 gap-3">
        <Stat label={t(`${k}.report.gross`)} value={fmtNum(r?.gross ?? 0)} unit={cur} Icon={Wallet} tone="green" />
        <Stat label={t(`${k}.cards.orders`)} value={String(r?.orders ?? 0)} unit={t(`${k}.pcs`)} Icon={ReceiptIcon} tone="purple" />
        <Stat label={t(`${k}.report.cash`)} value={fmtNum(r?.cashInDrawer ?? 0)} unit={cur} Icon={CircleDollarSign} tone="orange" />
        <Stat label={t(`${k}.report.refunds`)} value={fmtNum(r?.refunds ?? 0)} unit={cur} Icon={Undo2} tone="red" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardTitle right={<GhostButton onClick={() => printReceipt(document.getElementById("xrep")?.innerHTML ?? "")}><Printer className="h-4 w-4" />{t(`${k}.report.print`)}</GhostButton>}>X-hisobot · {r && dmy(r.day)}</CardTitle>
          <div id="xrep" className="text-[14px]">
            {r?.methods.map((m) => <div key={m.method}>{line(`${t(`${k}.methods.${m.method}`)} (${m.orders})`, `${fmtNum(m.amount)} ${cur}`)}</div>)}
            {r && line(t(`${k}.report.gross`), `${fmtNum(r.gross)} ${cur}`, "text-[16px]")}
            {r && line(t(`${k}.cards.discounts`), fmtNum(r.discounts))}
            {r && line(t(`${k}.report.bonusUsed`), fmtNum(r.bonusUsed))}
            {r && line(t(`${k}.cards.bonus`), fmtNum(r.bonusEarned))}
            {r && line(`${t(`${k}.report.refunds`)} (${r.refundCount})`, fmtNum(r.refunds), "text-red-600")}
            {r && line(t(`${k}.report.unpaid`), `${r.unpaid.orders} · ${fmtNum(r.unpaid.amount)}`)}
            {r && line(t(`${k}.report.cancelled`), String(r.cancelled))}
            {r && line(t(`${k}.report.opening`), fmtNum(r.shift?.openingCash ?? 0))}
            {r && line(t(`${k}.report.cash`), `${fmtNum(r.cashInDrawer)} ${cur}`, "text-[16px] text-brand-700")}
          </div>
        </Card>
        <Card>
          <CardTitle>{t(`${k}.report.top`)}</CardTitle>
          <table className="w-full text-[14px]"><tbody>{r?.top.map((x, i) => <tr key={x.name} className="border-b border-slate-100"><td className="py-2"><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: CAT_COLORS[i % 6] }} />{x.name}</td><td className="py-2">{x.qty} {t(`${k}.pcs`)}</td><td className="py-2 text-right font-semibold">{fmtNum(x.amount)}</td></tr>)}</tbody></table>
        </Card>
      </div>
    </div>
  );
}

export function ShiftPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const cur = useCur();
  const [d, setD] = useState<Awaited<ReturnType<typeof cashierApi.shift>> | null>(null);
  const [cash, setCash] = useState(500000);
  const [note, setNote] = useState("");
  const load = useCallback(() => cashierApi.shift().then((r) => { setD(r); if (r.current) setCash(r.current.expected); }).catch(() => showToast(t("manager.common.error"))), [showToast, t]);
  useEffect(() => { load(); }, [load]);
  const c = d?.current;
  const act = async () => {
    try {
      if (c) { const r = await cashierApi.closeShift(cash, note || undefined); showToast(t(`${k}.shift.closedMsg`, { n: fmtNum(r.diff) })); setCash(500000); }
      else { await cashierApi.openShift(cash); showToast(t("manager.common.saved")); }
      setNote(""); await load();
    } catch { showToast(t("manager.common.error")); }
  };
  return (
    <div className="space-y-4">
      <MTopbar icon={<Timer />} title={t(`${k}.menu.shift`)} subtitle={t(`${k}.shift.subtitle`)} date={false} clock />
      <div className="grid grid-cols-[1fr_1.6fr] gap-4">
        <Card>
          <div className="mb-4 flex items-center gap-3"><Pill tone={c ? "green" : "slate"} dot>{t(`${k}.shift.${c ? "open" : "closed"}`)}</Pill>{c && <span className="text-[14px] text-slate-600">{t(`${k}.shift.since`)}: {fmtDateTime(c.openedAt)}</span>}</div>
          {c && (
            <div className="mb-4 space-y-1.5 text-[15px]">
              {([["openingCash", c.openingCash], ["cashSales", c.cashSales], ["cashRefunds", -c.cashRefunds], ["expected", c.expected]] as const).map(([key, v]) => <div key={key} className={`flex justify-between ${key === "expected" ? "border-t pt-2 font-bold" : ""}`}><span>{t(`${k}.shift.${key}`)}</span><span>{fmtNum(v)} {cur}</span></div>)}
              <div className="flex justify-between text-slate-600"><span>{t(`${k}.cards.orders`)}</span><span>{c.orders} · {fmtNum(c.sales)} {cur}</span></div>
            </div>
          )}
          <label className="block text-[14px]">{t(`${k}.shift.${c ? "counted" : "openingCash"}`)}<input type="number" min={0} value={cash} onChange={(e) => setCash(Number(e.target.value))} className={`${inputCls} mt-1 text-[17px] font-bold`} /></label>
          {c && <p className={`mt-2 text-[14px] font-semibold ${cash - c.expected < 0 ? "text-red-600" : "text-brand-700"}`}>{t(`${k}.shift.diff`)}: {fmtNum(cash - c.expected)} {cur}</p>}
          {c && <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t(`${k}.shift.note`)} className={`${inputCls} mt-2`} />}
          <PrimaryButton className={`mt-4 w-full ${c ? "bg-red-600 hover:bg-red-700" : ""}`} onClick={act}><Timer className="h-5 w-5" />{t(`${k}.shift.${c ? "closeBtn" : "openBtn"}`)}</PrimaryButton>
        </Card>
        <Card>
          <CardTitle>{t(`${k}.shift.history`)}</CardTitle>
          <table className="w-full text-[13.5px]">
            <thead><tr className="bg-slate-50 text-left"><th className="px-2 py-2">{t(`${k}.receipt.cashier`)}</th><th className="px-2 py-2">{t(`${k}.shift.since`)}</th><th className="px-2 py-2">{t(`${k}.shift.closedAt`)}</th><th className="px-2 py-2">{t(`${k}.shift.expected`)}</th><th className="px-2 py-2">{t(`${k}.shift.counted`)}</th><th className="px-2 py-2">{t(`${k}.shift.diff`)}</th></tr></thead>
            <tbody>{d?.history.map((h) => <tr key={h.id} className="border-b border-slate-100"><td className="px-2 py-2">{h.user}</td><td className="px-2 py-2">{fmtDateTime(h.openedAt)}</td><td className="px-2 py-2">{h.closedAt.slice(11, 16)}</td><td className="px-2 py-2">{fmtNum(h.expected ?? 0)}</td><td className="px-2 py-2">{fmtNum(h.closingCash ?? 0)}</td><td className={`px-2 py-2 font-semibold ${h.diff < 0 ? "text-red-600" : "text-brand-700"}`}>{fmtNum(h.diff)}</td></tr>)}</tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}

export function SettingsPage() {
  const { t } = useTranslation();
  const { showToast } = useManager();
  const get = (key: string, def: string) => localStorage.getItem(`cashier.${key}`) ?? def;
  const [v, setV] = useState({ printer: get("printer", "Chek printeri (USB)"), autoPrint: get("autoPrint", "0") === "1", sound: get("sound", "1") === "1", method: get("method", "cash"), width: get("width", "80") });
  const save = () => {
    localStorage.setItem("cashier.printer", v.printer); localStorage.setItem("cashier.autoPrint", v.autoPrint ? "1" : "0"); localStorage.setItem("cashier.sound", v.sound ? "1" : "0");
    localStorage.setItem("cashier.method", v.method); localStorage.setItem("cashier.width", v.width); showToast(t(`${k}.settings.saved`));
  };
  return (
    <div className="space-y-4">
      <MTopbar icon={<Settings />} title={t(`${k}.menu.settings`)} subtitle={t(`${k}.settings.subtitle`)} date={false} clock />
      <Card className="max-w-2xl space-y-2">
        <Row label={t(`${k}.settings.printer`)}><Select value={v.printer} onChange={(e) => setV({ ...v, printer: e.target.value })} className="w-64">{["Chek printeri (USB)", "Chek printeri (Tarmoq)", "Bluetooth printer"].map((x) => <option key={x}>{x}</option>)}</Select></Row>
        <Row label={t(`${k}.settings.width`)}><Select value={v.width} onChange={(e) => setV({ ...v, width: e.target.value })} className="w-64"><option value="80">80 mm</option><option value="58">58 mm</option></Select></Row>
        <Row label={t(`${k}.settings.defMethod`)}><Select value={v.method} onChange={(e) => setV({ ...v, method: e.target.value })} className="w-64">{(["cash", "click", "payme", "card"] as const).map((m) => <option key={m} value={m}>{t(`${k}.methods.${m}`)}</option>)}</Select></Row>
        <Row label={t(`${k}.settings.autoPrint`)}><Switch on={v.autoPrint} onChange={(x) => setV({ ...v, autoPrint: x })} label="auto" /></Row>
        <Row label={t(`${k}.settings.sound`)}><Switch on={v.sound} onChange={(x) => setV({ ...v, sound: x })} label="sound" /></Row>
        <div className="flex justify-end pt-2"><PrimaryButton onClick={save}>{t("manager.common.save")}</PrimaryButton></div>
      </Card>
    </div>
  );
}
