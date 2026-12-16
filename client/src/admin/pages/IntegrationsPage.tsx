import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3, Bike, Check, CheckCircle2, Clock, Cloud, Code2, Copy, FileText, LayoutGrid, Link2, MapPin, MessageCircle, Send, Settings, ShieldCheck, Users, Zap,
} from "lucide-react";
import { ApiError, integrationsApi, type Integration, type IntegrationsData } from "../../lib/api";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, IconTile } from "../components/Card";
import { GhostButton, Pill, PrimaryButton, Select, Switch, inputCls } from "../components/Controls";
import { Modal } from "../components/Modal";

const TABS = ["all", "payments", "maps", "messaging", "analytics", "other"] as const;
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)} ${s.slice(11, 16)}`;

function Logo({ code, size = "lg" }: { code: string; size?: "lg" | "sm" }) {
  const box = size === "lg" ? "h-12 w-12 text-[22px]" : "h-7 w-7 text-[13px]";
  const ic = size === "lg" ? "h-8 w-8" : "h-4.5 w-4.5";
  const letter = (ch: string, cls: string) => <span className={`flex ${box} shrink-0 items-center justify-center rounded-full font-black ${cls}`}>{ch}</span>;
  const icon = (node: ReactNode, cls: string) => <span className={`flex ${box} shrink-0 items-center justify-center rounded-full ${cls}`}>{node}</span>;
  switch (code) {
    case "google_maps": return icon(<MapPin className={`${ic} fill-red-500 text-amber-400`} />, "");
    case "yandex_maps": return icon(<MapPin className={`${ic} fill-red-600 text-white`} />, "");
    case "click": return letter("C", "bg-sky-500 text-white");
    case "payme": return letter("P", "rounded-xl bg-teal-400 text-white");
    case "uzum": return letter("U", "bg-violet-600 text-white");
    case "telegram": return icon(<Send className={`${ic} -translate-x-0.5 fill-white text-white`} />, "bg-sky-500");
    case "sms": return icon(<MessageCircle className={`${ic} fill-white text-white`} />, "bg-green-500");
    case "courier": return icon(<Bike className={`${ic}`} />, "rounded-xl bg-accent-500/15 text-amber-600");
    case "onec": return letter("1C", "rounded-xl bg-red-50 text-red-600");
    case "crm": return icon(<Users className={`${ic} fill-sky-600 text-sky-600`} />, "rounded-xl bg-sky-50");
    case "google_analytics": return icon(<BarChart3 className={ic} />, "rounded-xl bg-amber-50 text-amber-600");
    default: return icon(<Cloud className={ic} />, "rounded-xl bg-sky-50 text-sky-600");
  }
}

export default function IntegrationsPage() {
  const { t } = useTranslation();
  const { showToast } = useAdmin();
  const k = "admin.integrationsPage";
  const [data, setData] = useState<IntegrationsData | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("all");
  const [edit, setEdit] = useState<Integration | null>(null);
  const [vals, setVals] = useState<Record<string, unknown>>({});
  const [enabled, setEnabled] = useState(false);
  const [testMsg, setTestMsg] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [confirmKey, setConfirmKey] = useState(false);
  const [docs, setDocs] = useState(false);
  const [webhook, setWebhook] = useState("");

  const load = useCallback(async () => {
    const d = await integrationsApi.list();
    setData(d);
    setWebhook(d.api.webhook);
  }, []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.code === "MISSING_FIELDS") return showToast(t(`${k}.modal.missing`, { f: "" }));
    showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));
  };
  const open = (i: Integration) => {
    setEdit(i);
    setVals({ ...i.values });
    setEnabled(i.enabled || !i.connected);
    setTestMsg(null);
  };
  const toggle = async (i: Integration, v: boolean) => {
    if (v && !i.connected) return open(i);
    try {
      await integrationsApi.save(i.code, { enabled: v, values: i.values });
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const save = async () => {
    if (!edit) return;
    try {
      await integrationsApi.save(edit.code, { enabled, values: vals });
      showToast(t(`${k}.modal.saved`));
      setEdit(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "MISSING_FIELDS") {
        const missing = edit.fields.filter((f) => f.required && !vals[f.key]).map((f) => t(`${k}.fields.${f.key}`)).join(", ");
        setTestMsg(t(`${k}.modal.missing`, { f: missing }));
      } else fail(e);
    }
  };
  const test = async () => {
    if (!edit) return;
    try {
      await integrationsApi.save(edit.code, { enabled, values: vals });
      const r = await integrationsApi.test(edit.code);
      setTestMsg(r.demo ? t(`${k}.modal.testDemo`) : r.ok ? `${t(`${k}.modal.testOk`)}${r.info ? ` (${r.info})` : ""}` : r.fields ? t(`${k}.modal.missing`, { f: r.fields.map((f) => t(`${k}.fields.${f}`)).join(", ") }) : `${t(`${k}.modal.testFail`)} (${r.error})`);
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "MISSING_FIELDS") setTestMsg(t(`${k}.modal.missing`, { f: edit.fields.filter((f) => f.required && !vals[f.key]).map((f) => t(`${k}.fields.${f.key}`)).join(", ") }));
      else fail(e);
    }
  };
  const genKey = async () => {
    setConfirmKey(false);
    try {
      const r = await integrationsApi.newKey();
      setNewKey(r.key);
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const saveWebhook = async () => {
    try {
      await integrationsApi.webhook(webhook);
      showToast(t("admin.common.saved"));
    } catch (e) {
      if (e instanceof ApiError && e.code === "VALIDATION") showToast(t(`${k}.api.badUrl`));
      else fail(e);
    }
  };
  const copy = (s: string) => navigator.clipboard?.writeText(s).then(() => showToast(t(`${k}.api.copied`)));

  const s = data?.stats;
  const items = (data?.items ?? []).filter((i) => tab === "all" || i.group === tab);
  const off = (data?.items ?? []).filter((i) => !i.connected).length;
  const lastLabel = s?.lastAt ? (s.lastAt.slice(0, 10) === new Date().toISOString().slice(0, 10) ? `${t("admin.common.today")}, ${s.lastAt.slice(11, 16)}` : dt(s.lastAt)) : "—";
  const cards = [
    { label: t(`${k}.stats.connected`), value: `${s?.connected ?? "—"} ${t("admin.common.pcs")}`, Icon: Link2, tone: "green" as const },
    { label: t(`${k}.stats.available`), value: `${s?.available ?? "—"} ${t("admin.common.pcs")}`, Icon: LayoutGrid, tone: "blue" as const },
    { label: t(`${k}.stats.active`), value: `${s?.active ?? "—"} ${t("admin.common.pcs")}`, Icon: ShieldCheck, tone: "green" as const },
    { label: t(`${k}.stats.lastAt`), value: lastLabel, Icon: Clock, tone: "orange" as const },
    { label: t(`${k}.stats.payments`), value: <span className={s?.payments ? "text-brand-600" : "text-slate-500"}>{t(`${k}.stats.${s?.payments ? "on" : "off"}`)}</span>, Icon: Zap, tone: "purple" as const },
    { label: t(`${k}.stats.messaging`), value: <span className={s?.messaging ? "text-brand-600" : "text-slate-500"}>{t(`${k}.stats.${s?.messaging ? "on" : "off"}`)}</span>, Icon: Send, tone: "blue" as const },
  ];

  return (
    <>
      <Topbar icon={<Link2 />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{c.label}</div><div className="text-[22px] font-bold whitespace-nowrap">{c.value}</div></div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_400px] items-start gap-4">
        <div>
          <div className="inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
            {TABS.map((x) => <button key={x} onClick={() => setTab(x)} className={`rounded-xl px-5 py-2.5 text-[15.5px] font-medium ${tab === x ? "bg-brand-600 text-white" : "text-slate-800 hover:bg-slate-50"}`}>{t(`${k}.tabs.${x}`)}</button>)}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {items.map((i) => (
              <Card key={i.code} className="flex gap-4">
                <Logo code={i.code} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start gap-2">
                    <h3 className="flex-1 text-[18px] font-bold">{i.name}</h3>
                    {i.connected ? <Pill tone="green">{t(`${k}.connected`)}</Pill> : <Pill tone="slate">{t(`${k}.notConnected`)}</Pill>}
                  </div>
                  <p className="mt-0.5 text-[14px] text-slate-700">{t(`${k}.desc.${i.code}`)}</p>
                  <div className="mt-2 flex items-center justify-end gap-3">
                    {i.demo && <span className="mr-auto text-[12px] text-amber-600">{t(`${k}.demo`)}</span>}
                    <GhostButton onClick={() => open(i)}><Settings className="h-4 w-4" />{t(`${k}.configure`)}</GhostButton>
                    <Switch on={i.enabled && i.connected} onChange={(v) => toggle(i, v)} label={i.name} />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <Card className="!bg-brand-500/8">
            <h2 className="mb-3 flex items-center gap-2 text-[18px] font-bold"><Link2 className="h-6 w-6 text-brand-600" />{t(`${k}.status.title`)}</h2>
            <div className="flex items-center justify-center gap-4">
              <CheckCircle2 className={`h-14 w-14 ${s?.errors ? "fill-amber-500" : "fill-brand-500"} text-white`} />
              <p className="text-[18px] leading-tight font-medium">{t(`${k}.status.${s?.errors ? "warn" : "ok"}`)}</p>
            </div>
            <p className="mt-3 text-center text-[14px] text-slate-700">{t(`${k}.status.active`, { n: s?.active ?? 0 })} &nbsp;|&nbsp; {t(`${k}.status.off`, { n: off })} &nbsp;|&nbsp; {t(`${k}.status.errors`, { n: s?.errors ?? 0 })}</p>
          </Card>

          <Card>
            <h2 className="mb-2 flex items-center gap-2 text-[18px] font-bold"><Zap className="h-5 w-5" />{t(`${k}.quick.title`)}</h2>
            {data?.items.filter((i) => ["click", "payme", "telegram", "sms"].includes(i.code)).map((i) => (
              <div key={i.code} className="flex items-center gap-3 py-1.5">
                <Logo code={i.code} size="sm" />
                <span className="flex-1 text-[15.5px]">{i.name}</span>
                <button onClick={() => open(i)} className={`rounded-lg px-5 py-1.5 text-[14px] font-medium ${i.connected && i.enabled ? "bg-brand-500/12 text-brand-700" : "bg-brand-700 text-white hover:bg-brand-800"}`}>
                  {i.connected && i.enabled ? <span className="flex items-center gap-1"><Check className="h-4 w-4" />{t(`${k}.quick.done`)}</span> : t(`${k}.quick.connect`)}
                </button>
              </div>
            ))}
          </Card>

          <Card>
            <h2 className="mb-2 flex items-center gap-2 text-[18px] font-bold"><Code2 className="h-5 w-5" />{t(`${k}.api.title`)}</h2>
            <label className="block text-[14px]">{t(`${k}.api.key`)}
              <div className="mt-1 flex gap-2">
                <input readOnly className={`${inputCls} font-mono`} value={data?.api.keyPrefix ? `${data.api.keyPrefix}${"*".repeat(30)}` : t(`${k}.api.none`)} />
              </div>
            </label>
            <label className="mt-3 block text-[14px]">{t(`${k}.api.webhook`)}
              <div className="mt-1 flex gap-2">
                <input className={inputCls} placeholder="https://..." value={webhook} onChange={(e) => setWebhook(e.target.value)} />
                <button onClick={() => copy(webhook)} className="rounded-xl border border-slate-200 px-2.5 hover:bg-slate-50" aria-label={t(`${k}.api.copy`)}><Copy className="h-4 w-4" /></button>
              </div>
            </label>
            {webhook !== (data?.api.webhook ?? "") && <GhostButton className="mt-2" onClick={saveWebhook}>{t(`${k}.api.saveWebhook`)}</GhostButton>}
            <div className="mt-4 flex gap-2">
              <GhostButton className="h-11 flex-1" onClick={() => setDocs(true)}><FileText className="h-4 w-4" />{t(`${k}.api.docs`)}</GhostButton>
              <PrimaryButton className="flex-1 text-[14px]" onClick={() => setConfirmKey(true)}><Link2 className="h-4 w-4" />{t(`${k}.api.newKey`)}</PrimaryButton>
            </div>
          </Card>
        </div>
      </div>

      {edit && (
        <Modal title={t(`${k}.modal.title`, { name: edit.name })} onClose={() => setEdit(null)}>
          {edit.demo && <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-[14px] text-amber-800">{t(`${k}.modal.demoNote`)}</p>}
          <label className="mb-3 flex items-center gap-3 text-[15px]"><Switch on={enabled} onChange={setEnabled} label={t(`${k}.modal.enabled`)} />{t(`${k}.modal.enabled`)}</label>
          <div className="space-y-3">
            {edit.fields.map((f) => (
              <label key={f.key} className="block text-[14px]">
                {t(`${k}.fields.${f.key}`)}{f.required && <span className="text-red-600"> *</span>}
                <div className="mt-1">
                  {f.type === "bool" ? <Switch on={!!vals[f.key]} onChange={(v) => setVals({ ...vals, [f.key]: v })} label={f.key} />
                    : f.type === "select" ? (
                      <Select className="w-full" value={String(vals[f.key] ?? "")} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}>
                        <option value="">—</option>{f.options?.map((o) => <option key={o} value={o}>{t(`${k}.options.${o}`)}</option>)}
                      </Select>
                    ) : (
                      <input className={`${inputCls} ${f.type === "secret" ? "font-mono" : ""}`} type={f.type === "number" ? "number" : f.type === "secret" ? "password" : "text"} autoComplete="off"
                        value={String(vals[f.key] ?? "")} onFocus={(e) => f.type === "secret" && vals[f.key] === "••••••••" && e.target.select()} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
                    )}
                </div>
                {f.type === "secret" && edit.values[f.key] === "••••••••" && <span className="text-[12px] text-slate-500">{t(`${k}.modal.secretHint`)}</span>}
              </label>
            ))}
          </div>
          {testMsg && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[14px]">{testMsg}</p>}
          <div className="mt-5 flex justify-between gap-2">
            <GhostButton onClick={test}><ShieldCheck className="h-4 w-4" />{t(`${k}.modal.test`)}</GhostButton>
            <div className="flex gap-2"><button onClick={() => setEdit(null)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button><PrimaryButton onClick={save}>{t("admin.common.save")}</PrimaryButton></div>
          </div>
        </Modal>
      )}
      {confirmKey && (
        <Modal title={t(`${k}.api.newKey`)} onClose={() => setConfirmKey(false)} width="max-w-md">
          <p>{t(`${k}.api.confirm`)}</p>
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setConfirmKey(false)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button><PrimaryButton onClick={genKey}>{t(`${k}.api.newKey`)}</PrimaryButton></div>
        </Modal>
      )}
      {newKey && (
        <Modal title={t(`${k}.api.newTitle`)} onClose={() => setNewKey(null)} width="max-w-lg">
          <p className="text-[14px] text-amber-700">{t(`${k}.api.newText`)}</p>
          <div className="mt-3 flex gap-2"><input readOnly className={`${inputCls} font-mono text-[13px]`} value={newKey} /><GhostButton onClick={() => copy(newKey)}><Copy className="h-4 w-4" /></GhostButton></div>
        </Modal>
      )}
      {docs && (
        <Modal title={t(`${k}.api.docs`)} onClose={() => setDocs(false)} width="max-w-lg">
          <p className="text-[14px]">{t(`${k}.api.docsText`)}</p>
          <h3 className="mt-3 font-semibold">{t(`${k}.api.endpoints`)}</h3>
          <pre className="mt-2 rounded-xl bg-slate-900 p-3 text-[12.5px] text-green-200">{`GET ${location.origin}/api/public/menu
X-API-Key: dtrx_...

200 OK
{ "items": [ { "id", "code", "name", "price", "image", "category" } ] }`}</pre>
        </Modal>
      )}
    </>
  );
}
