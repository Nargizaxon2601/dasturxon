import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  Bell, Building2, Check, Clock, Coins, CreditCard, Database, FileText, Globe, Info, Link2, MapPin, Phone, Plus, Printer, RotateCcw,
  Server, Settings, SlidersHorizontal, Trash2, Upload, UtensilsCrossed, ArrowRight,
} from "lucide-react";
import { ApiError, settingsApi, type GeneralSettings, type Printer as PrinterT, type SystemInfo } from "../../lib/api";
import { fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card } from "../components/Card";
import { GhostButton, PrimaryButton, Select, Switch, inputCls, td } from "../components/Controls";
import { Modal } from "../components/Modal";
import { LogoMark, Wordmark } from "../../components/Logo";
import { FlagGB, FlagRU, FlagUZ } from "../../components/Flags";
const FLAGS = { uz: FlagUZ, ru: FlagRU, en: FlagGB };

type Tab = "general" | "branches" | "payments" | "receipt" | "notifications" | "integrations" | "system";
const TABS: { key: Tab; Icon: typeof Settings }[] = [
  { key: "general", Icon: Settings }, { key: "branches", Icon: Building2 }, { key: "payments", Icon: CreditCard },
  { key: "receipt", Icon: Printer }, { key: "notifications", Icon: Bell }, { key: "integrations", Icon: Link2 }, { key: "system", Icon: Database },
];
const TIMEZONES = [
  ["Asia/Tashkent", "(UTC+05:00) Toshkent"], ["Asia/Samarkand", "(UTC+05:00) Samarqand"], ["Asia/Almaty", "(UTC+05:00) Almati"],
  ["Europe/Moscow", "(UTC+03:00) Moskva"], ["Asia/Dubai", "(UTC+04:00) Dubay"], ["UTC", "(UTC+00:00) UTC"],
];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

function Section({ title, Icon, children, right, className = "" }: { title: string; Icon: typeof Info; children: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="mb-3 flex items-center gap-3">
        <Icon className="h-7 w-7 text-brand-600" strokeWidth={1.9} />
        <h2 className="text-[19px] font-bold">{title}</h2>
        {right && <div className="ml-auto">{right}</div>}
      </div>
      {children}
    </Card>
  );
}

function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-3 py-1">
      <span className="text-[15px] text-slate-800">{label}</span>
      <div>{children}</div>
    </div>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 py-1 text-[15px]">
      <Switch on={on} onChange={onChange} label={label} />
      <span>{label}</span>
    </label>
  );
}

function Check2({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-[15px]">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-brand-600" />
      {label}
    </label>
  );
}

const fmtSize = (b: number | null) => (b == null ? "—" : b > 1 << 30 ? `${(b / (1 << 30)).toFixed(1)} GB` : `${(b / (1 << 20)).toFixed(1)} MB`);
const fmtUptime = (s: number) => `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m`;

export default function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast, data: dash } = useAdmin();
  const k = "admin.settingsPage";
  const [tab, setTab] = useState<Tab>("general");
  const [orig, setOrig] = useState<GeneralSettings | null>(null);
  const [g, setG] = useState<GeneralSettings | null>(null);
  const [main, setMain] = useState<{ city: string; district: string | null; address: string; phone: string | null } | null>(null);
  const [sys, setSys] = useState<SystemInfo | null>(null);
  const [rTab, setRTab] = useState<"preview" | "printers" | "params">("preview");
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await settingsApi.get();
    setOrig(r.general);
    setG(r.general);
    setMain(r.mainBranch);
  }, []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);
  useEffect(() => {
    if (tab === "system" && !sys) settingsApi.system().then(setSys).catch(() => undefined);
  }, [tab, sys]);

  const dirty = useMemo(() => JSON.stringify(orig) !== JSON.stringify(g), [orig, g]);
  const set = <K extends keyof GeneralSettings>(key: K, v: GeneralSettings[K]) => setG((x) => (x ? { ...x, [key]: v } : x));
  const setPay = (key: keyof GeneralSettings["payments"], v: boolean | number) => setG((x) => (x ? { ...x, payments: { ...x.payments, [key]: v } } : x));
  const setRec = (key: keyof GeneralSettings["receipt"], v: boolean | number | string) => setG((x) => (x ? { ...x, receipt: { ...x.receipt, [key]: v } } : x));
  const fail = (e: unknown) => showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));

  const save = async () => {
    if (!g) return;
    if (!g.dineIn && !g.delivery && !g.takeaway) return showToast(t(`${k}.orders.oneType`));
    const p = g.payments;
    if (!p.cash && !p.card && !p.click && !p.payme && !p.uzum) return showToast(t(`${k}.payments.oneMethod`));
    setSaving(true);
    try {
      const r = await settingsApi.save(g);
      setOrig(r.general);
      setG(r.general);
      showToast(t("admin.common.saved"));
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION") showToast(t(`${k}.invalid`, { fields: "" }));
      else fail(e);
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setConfirmReset(false);
    try {
      const r = await settingsApi.reset();
      setOrig(r.general);
      setG(r.general);
      showToast(t(`${k}.resetDone`));
    } catch (e) {
      fail(e);
    }
  };

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) return showToast(t(`${k}.basic.tooLarge`));
    const data = await new Promise<string>((res) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.readAsDataURL(file);
    });
    try {
      const r = await settingsApi.uploadLogo(data);
      setOrig((o) => (o ? { ...o, logo: r.logo } : o));
      set("logo", r.logo);
      showToast(t("admin.common.saved"));
    } catch (e) {
      fail(e);
    }
  };
  const removeLogo = async () => {
    try {
      await settingsApi.deleteLogo();
      setOrig((o) => (o ? { ...o, logo: null } : o));
      set("logo", null);
    } catch (e) {
      fail(e);
    }
  };

  const onTab = (key: Tab) => {
    if (key === "integrations") return navigate("/admin/integrations");
    setTab(key);
  };

  if (!g) return <Topbar icon={<Settings />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />;

  const receiptCard = (
    <Section title={t(`${k}.receipt.title`)} Icon={Printer} className="h-full">
      <div className="mb-3 flex rounded-xl bg-slate-50 p-1">
        {(["preview", "printers", "params"] as const).map((r) => (
          <button key={r} onClick={() => setRTab(r)} className={`flex-1 rounded-lg px-2 py-1.5 text-[14px] font-medium ${rTab === r ? "bg-brand-600 text-white" : "text-slate-700 hover:bg-white"}`}>
            {t(`${k}.receipt.tabs.${r}`)}
          </button>
        ))}
      </div>
      {rTab === "preview" && <Receipt g={g} main={main} />}
      {rTab === "params" && <ReceiptParams g={g} setRec={setRec} />}
      {rTab === "printers" && <Printers g={g} set={(p) => set("printers", p)} branches={dash?.branches ?? []} />}
    </Section>
  );

  return (
    <div className="pb-20">
      <Topbar icon={<Settings />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />

      <div className="flex flex-wrap gap-2">
        {TABS.map(({ key, Icon }) => (
          <button key={key} onClick={() => onTab(key)}
            className={`flex h-12 items-center gap-2 rounded-xl px-4 text-[16px] font-medium shadow-sm ring-1 ${tab === key ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-800 ring-black/5 hover:bg-slate-50"}`}>
            <Icon className="h-5 w-5" />{t(`${k}.tabs.${key}`)}
          </button>
        ))}
      </div>

      {tab === "general" && (
        <div className="mt-4 grid grid-cols-[1fr_1fr_1fr] gap-4">
          <div className="space-y-4">
            <Section title={t(`${k}.basic.title`)} Icon={Info}>
              <Field label={t(`${k}.basic.systemName`)}><input className={inputCls} value={g.systemName} maxLength={60} onChange={(e) => set("systemName", e.target.value)} /></Field>
              <Field label={t(`${k}.basic.restaurantName`)}><input className={inputCls} value={g.restaurantName} maxLength={120} onChange={(e) => set("restaurantName", e.target.value)} /></Field>
              <Field label={t(`${k}.basic.logo`)}>
                <div className="flex items-start gap-3">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl ring-1 ring-slate-200">
                    {g.logo ? <img src={g.logo} alt="" className="max-h-20 max-w-20 object-contain" /> : <LogoMark className="h-16 w-20" />}
                  </div>
                  <div>
                    <div className="flex gap-2">
                      <GhostButton onClick={() => fileRef.current?.click()} className="text-[13px]"><Upload className="h-4 w-4" />{t(`${k}.basic.change`)}</GhostButton>
                      {g.logo && <button onClick={removeLogo} aria-label={t(`${k}.basic.removeLogo`)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                    <p className="mt-1.5 text-[12px] text-slate-500">{t(`${k}.basic.hint`)}</p>
                    <input ref={fileRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onLogo(e.target.files?.[0])} />
                  </div>
                </div>
              </Field>
            </Section>

            <Section title={t(`${k}.region.title`)} Icon={Globe}>
              <Field label={t(`${k}.region.language`)}>
                <div className="flex items-center gap-2">
                  {(() => { const F = FLAGS[g.language]; return <span className="h-5 w-7 overflow-hidden rounded-sm [&>svg]:h-full [&>svg]:w-full"><F /></span>; })()}
                  <Select className="flex-1" value={g.language} onChange={(e) => set("language", e.target.value as GeneralSettings["language"])}>
                    {g.languages.map((l) => <option key={l} value={l}>{t(`${k}.region.langs.${l}`)}</option>)}
                  </Select>
                </div>
              </Field>
              <Field label={t(`${k}.region.extra`)}>
                <div className="flex flex-wrap gap-4">
                  {(["uz", "ru", "en"] as const).map((l) => (
                    <Check2 key={l} label={t(`${k}.region.langs.${l}`)} on={g.languages.includes(l)}
                      onChange={(v) => {
                        const next = v ? [...g.languages, l] : g.languages.filter((x) => x !== l);
                        if (!next.length) return;
                        setG({ ...g, languages: next, language: next.includes(g.language) ? g.language : next[0] });
                      }} />
                  ))}
                </div>
              </Field>
              <Field label={t(`${k}.region.timezone`)}>
                <Select className="w-full" value={g.timezone} onChange={(e) => set("timezone", e.target.value)}>
                  {TIMEZONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <Field label={t(`${k}.region.dateFormat`)}>
                <Select className="w-full" value={g.dateFormat} onChange={(e) => set("dateFormat", e.target.value as GeneralSettings["dateFormat"])}>
                  <option value="DD.MM.YYYY">DD.MM.YYYY (26.01.2025)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (2025-01-26)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (01/26/2025)</option>
                </Select>
              </Field>
              <Field label={t(`${k}.region.timeFormat`)}>
                <Select className="w-full" value={g.timeFormat} onChange={(e) => set("timeFormat", e.target.value as GeneralSettings["timeFormat"])}>
                  <option value="24h">{t(`${k}.region.h24`)}</option>
                  <option value="12h">{t(`${k}.region.h12`)}</option>
                </Select>
              </Field>
            </Section>

            <Section title={t(`${k}.money.title`)} Icon={Coins}>
              <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-x-4">
                <div>
                  <div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 py-1">
                    <span className="text-[15px]">{t(`${k}.money.currency`)}</span>
                    <Select value={g.currency} onChange={(e) => set("currency", e.target.value as GeneralSettings["currency"])}>
                      {(["UZS", "USD", "RUB"] as const).map((c) => <option key={c} value={c}>{t(`${k}.money.currencies.${c}`)}</option>)}
                    </Select>
                  </div>
                  <div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 py-1">
                    <span className="text-[15px]">{t(`${k}.money.symbol`)}</span>
                    <input className={inputCls} value={g.currencySymbol} maxLength={8} onChange={(e) => set("currencySymbol", e.target.value)} />
                  </div>
                  <div className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 py-1">
                    <span className="text-[15px]">{t(`${k}.money.precision`)}</span>
                    <Select value={g.pricePrecision} onChange={(e) => set("pricePrecision", Number(e.target.value))}>
                      {[0, 1, 2].map((n) => <option key={n} value={n}>{t(`${k}.money.prec${n}`)}</option>)}
                    </Select>
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-2 py-1 text-[14px] leading-tight">
                    <Switch on={g.vatEnabled} onChange={(v) => set("vatEnabled", v)} label={t(`${k}.money.vat`)} />
                    {t(`${k}.money.vat`)}
                  </label>
                  <div className="mt-3 text-center text-[15px]">{t(`${k}.money.vatRate`)}</div>
                  <div className="relative mt-1">
                    <input type="number" min={0} max={50} step={0.5} disabled={!g.vatEnabled} className={`${inputCls} pr-8 text-center`} value={g.vatRate}
                      onChange={(e) => set("vatRate", Math.min(50, Math.max(0, Number(e.target.value))))} />
                    <span className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-500">%</span>
                  </div>
                </div>
              </div>
            </Section>
          </div>

          <div className="space-y-4">
            <Section title={t(`${k}.work.title`)} Icon={Clock}>
              <div className="flex items-center gap-2">
                <span className="flex-1 text-[15px]">{t(`${k}.work.hours`)}</span>
                <input type="time" className={`${inputCls} w-32`} value={g.openTime} onChange={(e) => set("openTime", e.target.value)} />
                <span>–</span>
                <input type="time" className={`${inputCls} w-32`} value={g.closeTime} onChange={(e) => set("closeTime", e.target.value)} />
              </div>
              <div className="mt-3 text-[15px]">{t(`${k}.work.days`)}</div>
              <div className="mt-2 flex flex-wrap gap-3">
                {DAY_ORDER.map((d) => (
                  <Check2 key={d} label={(t(`${k}.work.dayNames`, { returnObjects: true }) as string[])[d]} on={g.workDays.includes(d)}
                    onChange={(v) => set("workDays", v ? [...g.workDays, d] : g.workDays.filter((x) => x !== d))} />
                ))}
              </div>
              <div className="mt-3"><Toggle label={t(`${k}.work.holidays`)} on={g.workOnHolidays} onChange={(v) => set("workOnHolidays", v)} /></div>
            </Section>

            <Section title={t(`${k}.orders.title`)} Icon={UtensilsCrossed}>
              {(["dineIn", "delivery", "takeaway", "preorder"] as const).map((key) => (
                <Toggle key={key} label={t(`${k}.orders.${key}`)} on={g[key]} onChange={(v) => set(key, v)} />
              ))}
              <div className="mt-2 flex items-center gap-3">
                <span className="flex-1 text-[15px]">{t(`${k}.orders.numberFormat`)}</span>
                <Select className="w-44" value={g.orderNumberFormat} onChange={(e) => set("orderNumberFormat", e.target.value as GeneralSettings["orderNumberFormat"])}>
                  {(["#0001", "#A-0001", "#YYMMDD-001"] as const).map((f) => <option key={f} value={f}>{f}</option>)}
                </Select>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="flex-1 text-[15px]">{t(`${k}.orders.minAmount`)}</span>
                <div className="flex w-44 overflow-hidden rounded-xl border border-slate-200">
                  <input type="number" min={0} className="h-10 w-full px-3 text-[14.5px] outline-none" value={g.minOrderAmount} onChange={(e) => set("minOrderAmount", Math.max(0, Number(e.target.value)))} />
                  <span className="flex items-center border-l border-slate-200 bg-slate-50 px-3 text-[14px] text-slate-600">{g.currencySymbol}</span>
                </div>
              </div>
            </Section>

            <Section title={t(`${k}.features.title`)} Icon={SlidersHorizontal}>
              <Toggle label={t(`${k}.features.sound`)} on={g.soundNotifications} onChange={(v) => set("soundNotifications", v)} />
              <Toggle label={t(`${k}.features.late`)} on={g.lateOrderReminder} onChange={(v) => set("lateOrderReminder", v)} />
              <Toggle label={t(`${k}.features.customer`)} on={g.customerNotify} onChange={(v) => set("customerNotify", v)} />
              <Toggle label={t(`${k}.features.autoBackup`)} on={g.autoBackup} onChange={(v) => set("autoBackup", v)} />
              <div className="mt-2 flex items-center gap-3">
                <span className="flex-1 text-[15px]">{t(`${k}.features.frequency`)}</span>
                <Select className="w-44" disabled={!g.autoBackup} value={g.backupFrequency} onChange={(e) => set("backupFrequency", e.target.value as GeneralSettings["backupFrequency"])}>
                  {(["hourly", "daily", "weekly", "monthly"] as const).map((f) => <option key={f} value={f}>{t(`${k}.features.freq.${f}`)}</option>)}
                </Select>
              </div>
            </Section>
          </div>

          <div>{receiptCard}</div>
        </div>
      )}

      {tab === "branches" && (
        <Card className="mt-4 flex items-center gap-4">
          <Building2 className="h-10 w-10 text-brand-600" />
          <p className="flex-1 text-[16px]">{t(`${k}.branchesHint`)}</p>
          <PrimaryButton onClick={() => navigate("/admin/branches")}>{t(`${k}.openBranches`)} <ArrowRight className="h-5 w-5" /></PrimaryButton>
        </Card>
      )}

      {tab === "payments" && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Section title={t(`${k}.payments.title`)} Icon={CreditCard}>
            {(["cash", "card", "click", "payme", "uzum"] as const).map((m) => (
              <Toggle key={m} label={t(`${k}.payments.${m}`)} on={g.payments[m]} onChange={(v) => setPay(m, v)} />
            ))}
            <p className="mt-3 rounded-xl bg-sky-50 px-3 py-2 text-[14px] text-sky-800">{t(`${k}.payments.online`)}</p>
          </Section>
          <Section title={t(`${k}.payments.rules`)} Icon={SlidersHorizontal}>
            <Toggle label={t(`${k}.payments.split`)} on={g.payments.split} onChange={(v) => setPay("split", v)} />
            <Toggle label={t(`${k}.payments.tips`)} on={g.payments.tips} onChange={(v) => setPay("tips", v)} />
            <Toggle label={t(`${k}.payments.requireShift`)} on={g.payments.requireShift} onChange={(v) => setPay("requireShift", v)} />
            <div className="mt-2 flex items-center gap-3">
              <span className="flex-1 text-[15px]">{t(`${k}.payments.serviceFee`)}</span>
              <input type="number" min={0} max={30} className={`${inputCls} w-28 text-center`} value={g.payments.serviceFee} onChange={(e) => setPay("serviceFee", Math.min(30, Math.max(0, Number(e.target.value))))} />
            </div>
          </Section>
        </div>
      )}

      {tab === "receipt" && (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_420px] gap-4">
          <div className="space-y-4">
            <Section title={t(`${k}.receipt.tabs.params`)} Icon={FileText}><ReceiptParams g={g} setRec={setRec} /></Section>
            <Section title={t(`${k}.receipt.tabs.printers`)} Icon={Printer}><Printers g={g} set={(p) => set("printers", p)} branches={dash?.branches ?? []} /></Section>
          </div>
          <Card><Receipt g={g} main={main} /></Card>
        </div>
      )}

      {tab === "notifications" && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Section title={t(`${k}.notify.title`)} Icon={Bell}>
            <Toggle label={t(`${k}.notify.newOrder`)} on={g.notifyNewOrder} onChange={(v) => set("notifyNewOrder", v)} />
            <Toggle label={t(`${k}.notify.lowStock`)} on={g.notifyLowStock} onChange={(v) => set("notifyLowStock", v)} />
            <Toggle label={t(`${k}.features.sound`)} on={g.soundNotifications} onChange={(v) => set("soundNotifications", v)} />
            <Toggle label={t(`${k}.features.late`)} on={g.lateOrderReminder} onChange={(v) => set("lateOrderReminder", v)} />
            <div className="mt-2 flex items-center gap-3">
              <span className="flex-1 text-[15px]">{t(`${k}.notify.lateMinutes`)}</span>
              <Select className="w-40" disabled={!g.lateOrderReminder} value={g.lateMinutes} onChange={(e) => set("lateMinutes", Number(e.target.value))}>
                {[10, 15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{t("admin.common.minutes", { n })}</option>)}
              </Select>
            </div>
            <Toggle label={t(`${k}.features.customer`)} on={g.customerNotify} onChange={(v) => set("customerNotify", v)} />
          </Section>
          <Card className="flex items-start gap-3">
            <Link2 className="h-8 w-8 text-brand-600" />
            <div>
              <p className="text-[15px]">{t(`${k}.notify.channels`)}</p>
              <GhostButton className="mt-3" onClick={() => navigate("/admin/integrations")}>{t(`${k}.tabs.integrations`)} <ArrowRight className="h-4 w-4" /></GhostButton>
            </div>
          </Card>
        </div>
      )}

      {tab === "system" && (
        <div className="mt-4 grid grid-cols-2 gap-4">
          <Section title={t(`${k}.system.title`)} Icon={Server}>
            {sys ? (
              <dl className="grid grid-cols-[200px_1fr] gap-y-2 text-[15px]">
                <dt className="text-slate-600">{t(`${k}.system.version`)}</dt><dd className="font-medium">DASTURXON v{sys.version}</dd>
                <dt className="text-slate-600">{t(`${k}.system.node`)}</dt><dd>{sys.node}</dd>
                <dt className="text-slate-600">{t(`${k}.system.db`)}</dt><dd>{sys.db}</dd>
                <dt className="text-slate-600">{t(`${k}.system.dbSize`)}</dt><dd>{fmtSize(sys.dbSize)}</dd>
                <dt className="text-slate-600">{t(`${k}.system.started`)}</dt><dd>{sys.startedAt}</dd>
                <dt className="text-slate-600">{t(`${k}.system.uptime`)}</dt><dd>{fmtUptime(sys.uptimeSec)}</dd>
                <dt className="text-slate-600">{t(`${k}.system.memory`)}</dt><dd>{sys.memoryMb} MB</dd>
                <dt className="text-slate-600">{t(`${k}.system.timezone`)}</dt><dd>{sys.timezone}</dd>
              </dl>
            ) : <p className="text-slate-500">…</p>}
          </Section>
          <Section title={t(`${k}.system.tables`)} Icon={Database}>
            {sys && (
              <table className="w-full">
                <tbody>
                  {Object.entries(sys.tables).map(([name, n]) => (
                    <tr key={name} className="border-b border-slate-100 last:border-0"><td className={td}>{t(`${k}.system.t.${name}`)}</td><td className={`${td} text-right font-semibold`}>{fmtNum(n)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-4 flex gap-2">
              <GhostButton onClick={() => navigate("/admin/backup")}><Database className="h-4 w-4" />{t(`${k}.system.backup`)}</GhostButton>
              <GhostButton onClick={() => navigate("/admin/log")}><FileText className="h-4 w-4" />{t(`${k}.system.log`)}</GhostButton>
            </div>
          </Section>
        </div>
      )}

      {/* Pastki amallar paneli */}
      {tab !== "branches" && tab !== "system" && (
        <div className="mt-4 flex items-center justify-between">
          <GhostButton onClick={() => setConfirmReset(true)} className="h-12 px-5 text-[15.5px] font-semibold shadow-sm"><RotateCcw className="h-5 w-5" />{t(`${k}.reset`)}</GhostButton>
          <div className="flex items-center gap-4">
            {dirty && <span className="text-[14px] font-medium text-amber-600">{t(`${k}.unsaved`)}</span>}
            <PrimaryButton className="h-12 px-8 text-[17px]" disabled={saving || !dirty} onClick={save}><Check className="h-6 w-6" />{t(`${k}.save`)}</PrimaryButton>
          </div>
        </div>
      )}

      {confirmReset && (
        <Modal title={t(`${k}.reset`)} onClose={() => setConfirmReset(false)} width="max-w-md">
          <p className="text-[15px] text-slate-700">{t(`${k}.resetConfirm`)}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setConfirmReset(false)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button>
            <button onClick={reset} className="rounded-xl bg-brand-600 px-4 py-2 font-semibold text-white">{t(`${k}.reset`)}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Chek namunasi: barcha qiymatlar joriy sozlamalardan hisoblanadi */
function Receipt({ g, main }: { g: GeneralSettings; main: { city: string; district: string | null; address: string; phone: string | null } | null }) {
  const { t } = useTranslation();
  const k = "admin.settingsPage.receipt";
  const items = t(`${k}.items`, { returnObjects: true }) as [string, number, number][];
  const money = (n: number) => `${n.toLocaleString("ru-RU", { minimumFractionDigits: g.pricePrecision, maximumFractionDigits: g.pricePrecision }).replace(/ /g, " ")}`;
  const subtotal = items.reduce((a, [, q, p]) => a + q * p, 0);
  const discount = Math.round(subtotal * 0.1);
  const service = Math.round((subtotal - discount) * (g.payments.serviceFee / 100));
  const vat = g.vatEnabled ? Math.round((subtotal - discount + service) * (g.vatRate / 100)) : 0;
  const pay = subtotal - discount + service + vat;
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = g.dateFormat === "YYYY-MM-DD" ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` : g.dateFormat === "MM/DD/YYYY" ? `${pad(now.getMonth() + 1)}/${pad(now.getDate())}/${now.getFullYear()}` : `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;
  const h = now.getHours();
  const time = g.timeFormat === "12h" ? `${h % 12 || 12}:${pad(now.getMinutes())} ${h < 12 ? "AM" : "PM"}` : `${pad(h)}:${pad(now.getMinutes())}`;
  const num = g.orderNumberFormat === "#A-0001" ? "#A-0158" : g.orderNumberFormat === "#YYMMDD-001" ? `#${String(now.getFullYear()).slice(2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-158` : "#0158";
  const cur = g.currencySymbol;

  const print = () => {
    const el = document.getElementById("receipt-preview");
    const w = window.open("", "_blank", "width=420,height=700");
    if (!el || !w) return;
    w.document.write(`<html><head><title>${t(`${k}.sample`)}</title>${[...document.querySelectorAll("style,link[rel=stylesheet]")].map((n) => n.outerHTML).join("")}</head><body style="margin:0">${el.outerHTML}</body></html>`);
    w.document.close();
    w.onload = () => w.print();
  };

  return (
    <div>
      <div id="receipt-preview" className={`mx-auto bg-white px-4 py-4 font-mono text-[12.5px] shadow-[0_2px_10px_rgba(0,0,0,0.12)] ${g.receipt.paperWidth === 58 ? "max-w-[280px]" : "max-w-[360px]"}`}
        style={{ fontFamily: "ui-sans-serif, system-ui" }}>
        {g.receipt.showLogo && (
          <div className="flex flex-col items-center">
            {g.logo ? <img src={g.logo} alt="" className="h-14 object-contain" /> : <LogoMark className="h-12 w-14" />}
            <Wordmark className="text-[22px] leading-none !text-slate-900" />
          </div>
        )}
        <div className="text-center text-[15px]">{g.restaurantName}</div>
        {g.receipt.showAddress && main && (
          <div className="mt-1 space-y-0.5 text-[12.5px]">
            <div className="flex gap-1.5"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{[main.city, main.district, main.address].filter(Boolean).join(", ")}</div>
            {main.phone && <div className="flex gap-1.5"><Phone className="mt-0.5 h-3.5 w-3.5 shrink-0" />{main.phone}</div>}
          </div>
        )}
        <div className="my-2 border-t border-dashed border-slate-400" />
        <div className="font-bold">{t(`${k}.order`)}: {num}</div>
        <div>{t(`${k}.date`)}: {date} {time}</div>
        <div className="flex justify-between">
          {g.receipt.showWaiter && <span>{t(`${k}.waiter`)}: Zarina Aliyeva</span>}
          {g.receipt.showTable && g.dineIn && <span>{t(`${k}.table`)}: 7</span>}
        </div>
        <table className="mt-2 w-full">
          <thead><tr className="border-b border-slate-300 text-left"><th>{t(`${k}.no`)}</th><th>{t(`${k}.dish`)}</th><th className="text-right">{t(`${k}.qty`)}</th><th className="text-right">{t(`${k}.price`)}</th><th className="text-right">{t(`${k}.sum`)}</th></tr></thead>
          <tbody>
            {items.map(([n, q, p], i) => (
              <tr key={i}><td>{i + 1}</td><td>{n}</td><td className="text-right">{q} ×</td><td className="text-right">{money(p)}</td><td className="text-right">{money(q * p)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="my-2 border-t border-dashed border-slate-400" />
        <div className="flex justify-between"><span>{t(`${k}.total`)}:</span><b>{money(subtotal)} {cur}</b></div>
        <div className="flex justify-between"><span>{t(`${k}.discount`)} (10%):</span><b>-{money(discount)} {cur}</b></div>
        {service > 0 && <div className="flex justify-between"><span>{t(`${k}.service`, { rate: g.payments.serviceFee })}:</span><b>{money(service)} {cur}</b></div>}
        {vat > 0 && <div className="flex justify-between"><span>{t(`${k}.vat`, { rate: g.vatRate })}:</span><b>{money(vat)} {cur}</b></div>}
        <div className="mt-1 flex justify-between text-[16px] font-bold"><span>{t(`${k}.pay`)}:</span><span>{money(pay)} {cur}</span></div>
        <div className="my-2 border-t border-dashed border-slate-400" />
        <div className="text-center text-[14px] whitespace-pre-line">{g.receipt.footer || t(`${k}.thanks`)}</div>
        {g.receipt.showBarcode && (
          <div className="mt-2 flex h-10 justify-center gap-[2px]">
            {Array.from({ length: 46 }, (_, i) => <span key={i} className="bg-slate-900" style={{ width: (i * 7) % 3 === 0 ? 3 : 1 }} />)}
          </div>
        )}
      </div>
      <GhostButton className="mx-auto mt-3" onClick={print}><Printer className="h-4 w-4" />{t(`${k}.print`)}</GhostButton>
    </div>
  );
}

function ReceiptParams({ g, setRec }: { g: GeneralSettings; setRec: (key: keyof GeneralSettings["receipt"], v: boolean | number | string) => void }) {
  const { t } = useTranslation();
  const k = "admin.settingsPage.receipt";
  return (
    <div>
      {(["showLogo", "showAddress", "showWaiter", "showTable", "showBarcode"] as const).map((key) => (
        <Toggle key={key} label={t(`${k}.${key}`)} on={g.receipt[key]} onChange={(v) => setRec(key, v)} />
      ))}
      <div className="mt-2 flex items-center gap-3">
        <span className="flex-1 text-[15px]">{t(`${k}.paperWidth`)}</span>
        <Select className="w-32" value={g.receipt.paperWidth} onChange={(e) => setRec("paperWidth", Number(e.target.value))}>
          <option value={58}>58 mm</option><option value={80}>80 mm</option>
        </Select>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <span className="flex-1 text-[15px]">{t(`${k}.copies`)}</span>
        <Select className="w-32" value={g.receipt.copies} onChange={(e) => setRec("copies", Number(e.target.value))}>
          {[1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}
        </Select>
      </div>
      <label className="mt-2 block text-[15px]">
        {t(`${k}.footer`)}
        <textarea rows={2} maxLength={160} value={g.receipt.footer} onChange={(e) => setRec("footer", e.target.value)} className="mt-1 w-full rounded-xl border border-slate-200 p-2 text-[14px] outline-none focus:border-brand-500" />
      </label>
    </div>
  );
}

function Printers({ g, set, branches }: { g: GeneralSettings; set: (p: PrinterT[]) => void; branches: { id: number; name: string }[] }) {
  const { t } = useTranslation();
  const k = "admin.settingsPage.receipt.printers";
  const upd = (id: string, patch: Partial<PrinterT>) => set(g.printers.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const add = () => set([...g.printers, { id: `p${Date.now()}`, name: `Printer ${g.printers.length + 1}`, kind: "receipt", connection: "usb", address: "", branchId: null, active: true }]);
  return (
    <div>
      {!g.printers.length && <p className="py-4 text-center text-slate-500">{t(`${k}.empty`)}</p>}
      <div className="space-y-3">
        {g.printers.map((p) => (
          <div key={p.id} className="rounded-xl p-3 ring-1 ring-slate-200">
            <div className="flex items-center gap-2">
              <Printer className="h-5 w-5 text-brand-600" />
              <input className={`${inputCls} h-9 flex-1 font-medium`} value={p.name} maxLength={60} onChange={(e) => upd(p.id, { name: e.target.value })} aria-label={t(`${k}.name`)} />
              <Switch on={p.active} onChange={(v) => upd(p.id, { active: v })} label={t(`${k}.active`)} />
              <button onClick={() => set(g.printers.filter((x) => x.id !== p.id))} aria-label={t(`${k}.remove`)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Select value={p.kind} onChange={(e) => upd(p.id, { kind: e.target.value as PrinterT["kind"] })} aria-label={t(`${k}.kind`)}>
                {(["receipt", "kitchen", "bar"] as const).map((x) => <option key={x} value={x}>{t(`${k}.kinds.${x}`)}</option>)}
              </Select>
              <Select value={p.connection} onChange={(e) => upd(p.id, { connection: e.target.value as PrinterT["connection"] })} aria-label={t(`${k}.connection`)}>
                {(["usb", "network", "bluetooth"] as const).map((x) => <option key={x} value={x}>{t(`${k}.conns.${x}`)}</option>)}
              </Select>
              <input className={inputCls} placeholder={t(`${k}.address`)} value={p.address} maxLength={60} onChange={(e) => upd(p.id, { address: e.target.value })} />
              <Select value={p.branchId ?? ""} onChange={(e) => upd(p.id, { branchId: e.target.value ? Number(e.target.value) : null })} aria-label={t(`${k}.branch`)}>
                <option value="">{t(`${k}.allBranches`)}</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </Select>
            </div>
          </div>
        ))}
      </div>
      <GhostButton className="mt-3 w-full" onClick={add}><Plus className="h-4 w-4" />{t(`${k}.add`)}</GhostButton>
    </div>
  );
}

