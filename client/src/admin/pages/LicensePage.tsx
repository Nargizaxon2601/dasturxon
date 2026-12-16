import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, BadgeCheck, BarChart3, Building2, CalendarDays, Check, CircleCheck, Clock, Cloud, Copy, Crown, Info, KeyRound, Layers, Printer, RefreshCw, ShieldCheck, Sprout, Users,
} from "lucide-react";
import { ApiError, licenseApi, type LicenseData, type PlanId } from "../../lib/api";
import { fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, IconTile } from "../components/Card";
import { Pill, PrimaryButton, inputCls, th, td } from "../components/Controls";
import { Modal } from "../components/Modal";

const TABS = ["plans", "mine", "payments", "invoices", "activate", "limits"] as const;
const PLAN_ICON: Record<PlanId, { Icon: typeof Crown; cls: string }> = {
  starter: { Icon: Sprout, cls: "text-brand-600" }, standard: { Icon: BarChart3, cls: "text-sky-600" },
  professional: { Icon: Crown, cls: "fill-accent-500 text-accent-500" }, enterprise: { Icon: Layers, cls: "text-violet-600" },
};
const d10 = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}`;

export default function LicensePage() {
  const { t } = useTranslation();
  const { showToast } = useAdmin();
  const k = "admin.licensePage";
  const [tab, setTab] = useState<(typeof TABS)[number]>("plans");
  const [data, setData] = useState<LicenseData | null>(null);
  const [period, setPeriod] = useState<"monthly" | "yearly">("yearly");
  const [choose, setChoose] = useState<PlanId | null>(null);
  const [key, setKey] = useState("");
  const [invoice, setInvoice] = useState<LicenseData["payments"][number] | null>(null);

  const load = useCallback(async () => setData(await licenseApi.get()), []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const lic = data?.license;
  const plan = (p: PlanId) => t(`${k}.plans.${p}.name`);
  const planOf = (p: PlanId) => data?.plans.find((x) => x.id === p);
  const fail = (e: unknown) => showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));

  const doChoose = async () => {
    if (!choose) return;
    const p = choose;
    setChoose(null);
    try {
      await licenseApi.choose(p, period);
      showToast(t(`${k}.changed`));
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "PLAN_TOO_SMALL") showToast(t(`${k}.tooSmall`, { b: data?.usage.branches, u: data?.usage.users }));
      else fail(e);
    }
  };
  const activate = async () => {
    try {
      const r = await licenseApi.activate(key);
      showToast(t(`${k}.activate.ok`, { plan: plan(r.plan), ends: d10(r.ends) }));
      setKey("");
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "INVALID_KEY") showToast(t(`${k}.activate.invalid`));
      else if (e instanceof ApiError && e.code === "KEY_USED") showToast(t(`${k}.activate.used`));
      else fail(e);
    }
  };

  const lim = (n: number | null | undefined) => (n == null ? t(`${k}.compare.unlimited`) : String(n));
  const cur = lic ? planOf(lic.plan) : null;
  const cards = [
    { label: t(`${k}.stats.plan`), value: lic ? plan(lic.plan) : "—", Icon: Crown, tone: "orange" as const },
    { label: t(`${k}.stats.until`), value: lic ? t(`${k}.stats.untilV`, { d: d10(lic.ends) }) : "—", Icon: CalendarDays, tone: "blue" as const },
    { label: t(`${k}.stats.left`), value: lic ? t(`${k}.stats.leftV`, { n: Math.max(0, lic.daysLeft) }) : "—", Icon: Clock, tone: "orange" as const },
    { label: t(`${k}.stats.branches`), value: `${data?.usage.branches ?? "—"} / ${lim(cur?.branches)}`, Icon: Building2, tone: "green" as const },
    { label: t(`${k}.stats.users`), value: `${data?.usage.users ?? "—"} / ${lim(cur?.users)}`, Icon: Users, tone: "purple" as const },
    { label: t(`${k}.stats.status`), value: <span className={lic?.active ? "text-brand-600" : "text-red-600"}>{t(`${k}.stats.${lic?.active ? "active" : "expired"}`)}</span>, Icon: ShieldCheck, tone: "green" as const },
  ];

  const plansCard = (
    <Card>
      <div className="mb-3 flex items-center gap-3">
        <Crown className="h-9 w-9 fill-accent-500 text-accent-500" />
        <div className="flex-1"><h2 className="text-[20px] font-bold">{t(`${k}.plansTitle`)}</h2><p className="text-[14px] text-slate-700">{t(`${k}.plansSub`)}</p></div>
        <div className="flex rounded-full p-1 ring-1 ring-slate-200">
          <button onClick={() => setPeriod("monthly")} className={`rounded-full px-5 py-1.5 text-[15px] ${period === "monthly" ? "bg-brand-700 text-white" : ""}`}>{t(`${k}.monthly`)}</button>
          <button onClick={() => setPeriod("yearly")} className={`flex items-center gap-1.5 rounded-full px-5 py-1.5 text-[15px] ${period === "yearly" ? "bg-brand-700 text-white" : ""}`}>{t(`${k}.yearly`)} <span className="rounded-full bg-brand-500/80 px-1.5 text-[12px] text-white">-20%</span></button>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-3">
        {data?.plans.map((p) => {
          const isCur = lic?.plan === p.id;
          const { Icon, cls } = PLAN_ICON[p.id];
          const monthlyShown = period === "yearly" ? Math.round(p.yearly / 12 / 1000) * 1000 : p.monthly;
          return (
            <div key={p.id} className={`relative flex flex-col rounded-2xl p-3 ring-1 ${isCur ? "bg-brand-500/5 ring-2 ring-brand-600" : "ring-slate-200"}`}>
              {isCur && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-600 px-3 py-0.5 text-[12.5px] font-medium text-white">{t(`${k}.current`)}</span>}
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-2"><Icon className={`h-8 w-8 ${cls}`} /><div><div className="text-[18px] font-bold">{plan(p.id)}</div><div className="text-[12px] text-slate-600">{t(`${k}.plans.${p.id}.for`)}</div></div></div>
              <div className="mt-2 text-center"><span className={`text-[24px] font-bold ${isCur ? "text-brand-700" : ""}`}>{fmtNum(monthlyShown)}</span> <span className="text-[14px]">{t(`${k}.perMonth`)}</span></div>
              <div className="text-center text-[13px] text-slate-600">{t(`${k}.perYear`, { v: fmtNum(p.yearly) })}</div>
              <ul className="mt-2 flex-1 space-y-1 text-[13.5px]">
                {(t(`${k}.plans.${p.id}.f`, { returnObjects: true }) as string[]).map((f) => <li key={f} className="flex items-start gap-2"><CircleCheck className="mt-0.5 h-4 w-4 shrink-0 fill-brand-600 text-white" />{f}</li>)}
              </ul>
              <button disabled={isCur} onClick={() => setChoose(p.id)} className={`mt-3 flex h-10 items-center justify-center gap-2 rounded-xl text-[15px] font-medium ring-1 ${isCur ? "bg-brand-500/12 text-brand-700 ring-brand-500/30" : "ring-slate-300 hover:bg-slate-50"}`}>
                {isCur ? <><Check className="h-4 w-4" />{t(`${k}.current`)}</> : t(`${k}.choose`)}
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );

  const mineCard = (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-[19px] font-bold"><BadgeCheck className="h-6 w-6 text-brand-600" />{t(`${k}.mine.title`)}</h2>
      {lic ? (
        <dl className="grid grid-cols-[22px_150px_1fr] items-center gap-y-2 text-[14px]">
          <KeyRound className="h-4 w-4" /><dt>{t(`${k}.mine.key`)}</dt><dd className="flex items-center justify-between font-mono text-[13px]">{lic.key}<button onClick={() => navigator.clipboard?.writeText(lic.key).then(() => showToast(t("admin.integrationsPage.api.copied")))} aria-label="copy"><Copy className="h-4 w-4" /></button></dd>
          <Crown className="h-4 w-4" /><dt>{t(`${k}.mine.plan`)}</dt><dd>{plan(lic.plan)}</dd>
          <CalendarDays className="h-4 w-4" /><dt>{t(`${k}.mine.period`)}</dt><dd>{d10(lic.starts)} – {d10(lic.ends)}</dd>
          <Building2 className="h-4 w-4" /><dt>{t(`${k}.mine.branches`)}</dt><dd>{t(`${k}.mine.now`, { l: lim(cur?.branches), n: data?.usage.branches })}</dd>
          <Users className="h-4 w-4" /><dt>{t(`${k}.mine.users`)}</dt><dd>{t(`${k}.mine.now`, { l: lim(cur?.users), n: data?.usage.users })}</dd>
        </dl>
      ) : <p className="text-slate-500">{t(`${k}.mine.none`)}</p>}
      {lic && <PrimaryButton className="mt-3 w-full" onClick={() => { setPeriod("yearly"); setChoose(lic.plan); }}><RefreshCw className="h-5 w-5" />{t(`${k}.mine.renew`)}</PrimaryButton>}
    </Card>
  );

  const activateCard = (
    <Card>
      <h2 className="flex items-center gap-2 text-[19px] font-bold"><KeyRound className="h-6 w-6 text-brand-600" />{t(`${k}.activate.title`)}</h2>
      <p className="mb-2 pl-8 text-[14px] text-slate-700">{t(`${k}.activate.sub`)}</p>
      <input className={`${inputCls} font-mono`} placeholder={t(`${k}.activate.placeholder`)} value={key} onChange={(e) => setKey(e.target.value.toUpperCase())} maxLength={30} />
      <PrimaryButton className="mt-2 w-full" disabled={key.trim().length < 20} onClick={activate}><Check className="h-5 w-5" />{t(`${k}.activate.btn`)}</PrimaryButton>
    </Card>
  );

  const payCard = (all: boolean) => (
    <Card>
      <div className="mb-2 flex items-center gap-2">
        <CalendarDays className="h-6 w-6 text-brand-600" /><h2 className="flex-1 text-[19px] font-bold">{t(`${k}.pay.title`)}</h2>
        {!all && <button onClick={() => setTab("payments")} className="flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:underline">{t("admin.common.viewAll")} <ArrowRight className="h-4 w-4" /></button>}
      </div>
      <table className="w-full">
        <thead className="bg-slate-50"><tr><th className={th}>#</th><th className={th}>{t(`${k}.pay.day`)}</th><th className={th}>{t(`${k}.pay.plan`)}</th><th className={th}>{t(`${k}.pay.months`)}</th><th className={th}>{t(`${k}.pay.amount`)}</th><th className={th}>{t(`${k}.pay.status`)}</th>{all && <th className={th} />}</tr></thead>
        <tbody>
          {(all ? data?.payments : data?.payments.slice(0, 3))?.map((p, i) => (
            <tr key={p.id} className="border-b border-slate-100 last:border-0">
              <td className={td}>{i + 1}</td><td className={td}>{d10(p.day)}</td><td className={td}>{plan(p.plan)}</td><td className={td}>{t(`${k}.pay.monthsV`, { n: p.months })}</td>
              <td className={`${td} whitespace-nowrap`}>{fmtNum(p.amount)} so‘m</td>
              <td className={td}><Pill tone={p.status === "paid" ? "green" : "orange"}>{t(`${k}.pay.${p.status}`)}</Pill></td>
              {all && <td className={td}><button onClick={() => setInvoice(p)} className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[13px] hover:bg-slate-50"><Printer className="h-4 w-4" />{t(`${k}.pay.invoice`)}</button></td>}
            </tr>
          ))}
          {data && !data.payments.length && <tr><td colSpan={7} className="py-6 text-center text-slate-500">{t(`${k}.pay.empty`)}</td></tr>}
        </tbody>
      </table>
    </Card>
  );

  const rows = t(`${k}.compare.rows`, { returnObjects: true }) as string[][];
  const cell = (v: string, hl: boolean) => <td className={`px-2 py-1 text-center text-[13px] ${hl ? "bg-brand-500/10" : ""}`}>{v === "+" ? <Check className="mx-auto h-4 w-4 text-brand-600" /> : v === "-" ? "–" : v === "∞" ? t(`${k}.compare.unlimited`) : v}</td>;
  const compareCard = (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-[19px] font-bold"><Cloud className="h-6 w-6" />{t(`${k}.compare.title`)}</h2>
      <table className="w-full">
        <thead><tr className="bg-slate-50"><th className={th}>{t(`${k}.compare.feature`)}</th>{(["starter", "standard", "professional", "enterprise"] as PlanId[]).map((p) => <th key={p} className={`${th} text-center ${lic?.plan === p ? "bg-brand-500/15" : ""} ${p === "enterprise" ? "text-violet-700" : ""}`}>{plan(p)}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r[0]} className="border-b border-slate-100 last:border-0"><td className="px-2 py-1 text-[13px]">{r[0]}</td>{r.slice(1).map((v, i) => <Fragment2 key={i}>{cell(v, (["starter", "standard", "professional", "enterprise"] as PlanId[])[i] === lic?.plan)}</Fragment2>)}</tr>
        ))}</tbody>
      </table>
    </Card>
  );

  const limitsCard = (
    <Card>
      <h2 className="mb-3 text-[19px] font-bold">{t(`${k}.limits.title`)}</h2>
      {(["branches", "users"] as const).map((x) => {
        const used = data?.usage[x] ?? 0;
        const max = cur?.[x] ?? null;
        const pct = max ? Math.min(100, (used / max) * 100) : 5;
        return (
          <div key={x} className="mb-4">
            <div className="flex justify-between text-[15px]"><span>{t(`${k}.limits.${x}`)}</span><b>{used} / {lim(max)}</b></div>
            <div className="mt-1 h-3 rounded-full bg-slate-200"><div className={`h-3 rounded-full ${max && used >= max ? "bg-red-500" : "bg-brand-600"}`} style={{ width: `${pct}%` }} /></div>
            <div className={`mt-1 text-[13px] ${max && used >= max ? "text-red-600" : "text-slate-600"}`}>{max && used >= max ? t(`${k}.limits.full`) : t(`${k}.limits.ok`)}</div>
          </div>
        );
      })}
    </Card>
  );

  const note = (
    <div className="flex items-start gap-3 rounded-2xl bg-brand-500/8 p-4 ring-1 ring-brand-500/20">
      <Info className="h-7 w-7 shrink-0 fill-brand-600 text-white" />
      <p className="text-[15px]"><b>{t(`${k}.note`)}</b> {t(`${k}.noteText`)}</p>
    </div>
  );

  return (
    <>
      <Topbar icon={<BadgeCheck />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{c.label}</div><div className="text-[21px] font-bold whitespace-nowrap">{c.value}</div></div>
          </div>
        ))}
      </div>
      <div className="mt-4 inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
        {TABS.map((x) => <button key={x} onClick={() => setTab(x)} className={`rounded-xl px-5 py-2.5 text-[15.5px] font-medium ${tab === x ? "bg-brand-600 text-white" : "text-slate-800 hover:bg-slate-50"}`}>{t(`${k}.tabs.${x}`)}</button>)}
      </div>

      <div className="mt-4">
        {tab === "plans" && (
          <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-4">
            <div className="space-y-4">{plansCard}{compareCard}</div>
            <div className="space-y-4">{mineCard}{activateCard}{payCard(false)}{note}</div>
          </div>
        )}
        {tab === "mine" && <div className="grid max-w-4xl grid-cols-2 gap-4">{mineCard}{limitsCard}</div>}
        {(tab === "payments" || tab === "invoices") && payCard(true)}
        {tab === "activate" && <div className="max-w-xl">{activateCard}</div>}
        {tab === "limits" && <div className="max-w-xl space-y-4">{limitsCard}{note}</div>}
      </div>

      {choose && (() => {
        const p = planOf(choose)!;
        return (
          <Modal title={t(`${k}.confirmTitle`)} onClose={() => setChoose(null)} width="max-w-md">
            <p className="text-[15px]">{t(`${k}.confirmText`, { plan: plan(choose), amount: fmtNum(period === "yearly" ? p.yearly : p.monthly), period: t(`${k}.${period}`) })}</p>
            <div className="mt-5 flex justify-end gap-2"><button onClick={() => setChoose(null)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button><PrimaryButton onClick={doChoose}>{t(`${k}.choose`)}</PrimaryButton></div>
          </Modal>
        );
      })()}
      {invoice && (
        <Modal title={`${t(`${k}.pay.invoice`)} ${invoice.invoice}`} onClose={() => setInvoice(null)} width="max-w-lg">
          <div id="invoice" className="space-y-1 text-[14px]">
            <div className="text-[18px] font-bold">DASTURXON</div>
            <div>{t(`${k}.pay.invoice`)}: <b>{invoice.invoice}</b></div>
            <div>{t(`${k}.pay.day`)}: {d10(invoice.day)}</div>
            <div>{t(`${k}.pay.plan`)}: {plan(invoice.plan)} — {t(`${k}.pay.monthsV`, { n: invoice.months })}</div>
            <div className="pt-2 text-[18px]">{t(`${k}.pay.amount`)}: <b>{fmtNum(invoice.amount)} so‘m</b></div>
            <div>{t(`${k}.pay.status`)}: {t(`${k}.pay.${invoice.status}`)}</div>
          </div>
          <div className="mt-5 flex justify-end"><PrimaryButton onClick={() => window.print()}><Printer className="h-4 w-4" />{t(`${k}.pay.print`)}</PrimaryButton></div>
        </Modal>
      )}
    </>
  );
}

function Fragment2({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
