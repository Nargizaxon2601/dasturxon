import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays, CheckCircle2, Clock, Cloud, CloudUpload, Database, DatabaseBackup, Download, FileText, HardDrive, RefreshCw, Settings,
  ShieldCheck, Timer, Trash2, UploadCloud, Users, User, Package, Utensils, Zap, ArrowRight, CircleCheck,
} from "lucide-react";
import { ApiError, backupApi, type BackupConfig, type BackupData, type BackupItem, type BackupPart } from "../../lib/api";
import { fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, IconTile } from "../components/Card";
import { GhostButton, Pill, PrimaryButton, Select, Switch, inputCls, th, td } from "../components/Controls";
import { Modal } from "../components/Modal";

const TABS = ["overview", "history", "recovery", "settings", "storage", "contents"] as const;
const PARTS: BackupPart[] = ["db", "files", "settings", "logs"];
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)} ${s.slice(11, 16)}`;
const size = (b: number) => (b >= 1 << 30 ? `${(b / (1 << 30)).toFixed(1)} GB` : b >= 1 << 20 ? `${(b / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const secs = (a: string, b: string | null) => (b ? Math.max(0, Math.round((new Date(b.replace(" ", "T")).getTime() - new Date(a.replace(" ", "T")).getTime()) / 1000)) : 0);

export default function BackupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast } = useAdmin();
  const k = "admin.backupPage";
  const [tab, setTab] = useState<(typeof TABS)[number]>("overview");
  const [data, setData] = useState<BackupData | null>(null);
  const [cfg, setCfg] = useState<BackupConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [restoreFor, setRestoreFor] = useState<BackupItem | null>(null);
  const [deleteFor, setDeleteFor] = useState<BackupItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const d = await backupApi.get();
    setData(d);
    setCfg(d.config);
  }, []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const fail = (e: unknown) => showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));
  const ok = data?.items.filter((b) => b.status === "ok") ?? [];
  const last = ok[0] ?? null;
  const fmtLast = (s: string) => (s.slice(0, 10) === new Date().toISOString().slice(0, 10) ? `${t("admin.common.today")}, ${s.slice(11, 16)}` : dt(s));

  const createNow = async () => {
    setBusy(true);
    showToast(t(`${k}.quick.creating`));
    try {
      const r = await backupApi.create();
      showToast(t(`${k}.quick.created`, { size: size(r.size) }));
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };
  const afterRestore = () => {
    showToast(t(`${k}.restore.done`));
    setTimeout(() => location.reload(), 1500);
  };
  const doRestore = async () => {
    if (!restoreFor) return;
    const id = restoreFor.id;
    setRestoreFor(null);
    setBusy(true);
    try {
      await backupApi.restore(id);
      afterRestore();
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) showToast(t(`${k}.restore.failed`));
      else fail(e);
    } finally {
      setBusy(false);
    }
  };
  const onUpload = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      await backupApi.restoreUpload(f);
      afterRestore();
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) showToast(t(`${k}.restore.failed`));
      else fail(e);
    } finally {
      setBusy(false);
    }
  };
  const doDelete = async () => {
    if (!deleteFor) return;
    const id = deleteFor.id;
    setDeleteFor(null);
    try {
      await backupApi.remove(id);
      showToast(t(`${k}.deleted`));
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const saveCfg = async () => {
    if (!cfg) return;
    try {
      await backupApi.saveConfig(cfg);
      showToast(t("admin.common.saved"));
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const download = (id: number) => backupApi.download(id).catch(fail);

  const dur = (b: BackupItem) => {
    const s = secs(b.startedAt, b.finishedAt);
    return s >= 60 ? t(`${k}.dur`, { m: Math.floor(s / 60), s: s % 60 }) : t(`${k}.durS`, { s });
  };

  const statCards = [
    { label: t(`${k}.stats.last`), value: last ? fmtLast(last.startedAt) : t(`${k}.stats.none`), Icon: Database, extra: last && <CheckCircle2 className="ml-auto h-8 w-8 fill-brand-600 text-white" /> },
    { label: t(`${k}.stats.auto`), value: <span className={data?.config.enabled ? "text-brand-600" : "text-slate-500"}>{data ? t(`${k}.stats.${data.config.enabled ? "on" : "off"}`) : "—"}</span>, Icon: CalendarDays },
    { label: t(`${k}.stats.count`), value: `${data?.stats.count ?? "—"} ${t("admin.common.pcs")}`, Icon: DatabaseBackup },
    { label: t(`${k}.stats.size`), value: data ? size(data.stats.totalSize) : "—", Icon: HardDrive },
  ];

  const statusCard = (
    <Card className="flex-1">
      <div className="mb-3 flex items-center gap-3">
        <DatabaseBackup className="h-7 w-7 text-brand-600" />
        <h2 className="text-[19px] font-bold">{t(`${k}.status.title`)}</h2>
        {last && <Pill tone="green" dot>{t(`${k}.status.ok`)}</Pill>}
      </div>
      {last ? (
        <div className="flex gap-6">
          <div className="flex h-40 w-48 shrink-0 items-center justify-center rounded-2xl bg-brand-500/10">
            <div className="relative"><Database className="h-24 w-24 text-brand-600" strokeWidth={1.5} /><ShieldCheck className="absolute -right-3 -bottom-2 h-12 w-12 fill-brand-600 text-white" /></div>
          </div>
          <dl className="grid flex-1 grid-cols-[22px_220px_1fr] items-center gap-y-1.5 text-[15px]">
            <Database className="h-4 w-4" /><dt>{t(`${k}.status.data`)}:</dt><dd>{last.parts.map((p, i) => (i === 0 ? t(`${k}.partsShort.${p}`) : t(`${k}.partsShort.${p}`))).join(", ")}</dd>
            <HardDrive className="h-4 w-4" /><dt>{t(`${k}.status.size`)}:</dt><dd>{size(last.size)}</dd>
            <Clock className="h-4 w-4" /><dt>{t(`${k}.status.start`)}:</dt><dd>{last.startedAt.slice(11)} ({last.startedAt.slice(0, 10).split("-").reverse().join(".")})</dd>
            <Clock className="h-4 w-4" /><dt>{t(`${k}.status.end`)}:</dt><dd>{last.finishedAt?.slice(11) ?? "—"}</dd>
            <Timer className="h-4 w-4" /><dt>{t(`${k}.status.duration`)}:</dt><dd>{dur(last)}</dd>
            <Database className="h-4 w-4" /><dt>{t(`${k}.status.where`)}:</dt><dd>{t(`${k}.status.${last.storage === "cloud" ? "cloud" : "local"}`)}</dd>
          </dl>
        </div>
      ) : <p className="py-8 text-center text-slate-500">{t(`${k}.status.empty`)}</p>}
    </Card>
  );

  const quickCard = (
    <Card className="w-[420px] shrink-0">
      <h2 className="mb-3 flex items-center gap-2 text-[19px] font-bold"><Zap className="h-6 w-6" />{t(`${k}.quick.title`)}</h2>
      <div className="space-y-2.5">
        <PrimaryButton className="w-full" disabled={busy} onClick={createNow}><Database className="h-5 w-5" />{busy ? t(`${k}.quick.creating`) : t(`${k}.quick.now`)}</PrimaryButton>
        <GhostButton className="h-11 w-full" onClick={() => setTab("recovery")}><RefreshCw className="h-5 w-5" />{t(`${k}.quick.restore`)}</GhostButton>
        <GhostButton className="h-11 w-full" onClick={() => showToast(t(`${k}.quick.cloudOff`))}><CloudUpload className="h-5 w-5" />{t(`${k}.quick.cloud`)}</GhostButton>
        <GhostButton className="h-11 w-full" disabled={!last} onClick={() => last && download(last.id)}><Download className="h-5 w-5" />{t(`${k}.quick.download`)}</GhostButton>
      </div>
    </Card>
  );

  const settingsCard = cfg && (
    <Card>
      <div className="mb-2 flex items-center gap-3">
        <Settings className="h-6 w-6 text-brand-600" />
        <h2 className="flex-1 text-[18px] font-bold">{t(`${k}.settings.title`)}</h2>
        <Switch on={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} label={t(`${k}.stats.auto`)} />
        <span className="text-[14px] text-brand-700">{t(`${k}.stats.${cfg.enabled ? "on" : "off"}`)}</span>
      </div>
      <div className="grid grid-cols-[170px_1fr] items-center gap-y-2 text-[15px]">
        <span>{t(`${k}.settings.frequency`)}</span>
        <Select value={cfg.frequency} onChange={(e) => setCfg({ ...cfg, frequency: e.target.value as BackupConfig["frequency"] })}>
          {(["hourly", "daily", "weekly", "monthly"] as const).map((f) => <option key={f} value={f}>{t(`admin.settingsPage.features.freq.${f}`)}</option>)}
        </Select>
        <span>{t(`${k}.settings.time`)}</span>
        <input type="time" className={`${inputCls} w-36`} value={cfg.time} disabled={cfg.frequency === "hourly"} onChange={(e) => setCfg({ ...cfg, time: e.target.value })} />
        <span>{t(`${k}.settings.retention`)}</span>
        <Select value={cfg.retentionDays} onChange={(e) => setCfg({ ...cfg, retentionDays: Number(e.target.value) })}>
          {[7, 14, 30, 60, 90, 180, 365].map((n) => <option key={n} value={n}>{t("admin.common.days", { n })}</option>)}
        </Select>
        <span className="self-start pt-1">{t(`${k}.settings.parts`)}</span>
        <div className="space-y-1">
          {PARTS.map((p) => (
            <label key={p} className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" className="h-4.5 w-4.5 accent-brand-600" checked={cfg.parts.includes(p)}
                onChange={(e) => {
                  const next = e.target.checked ? [...cfg.parts, p] : cfg.parts.filter((x) => x !== p);
                  if (next.length) setCfg({ ...cfg, parts: next });
                }} />
              {t(`${k}.parts.${p}`)}
            </label>
          ))}
        </div>
      </div>
      <button onClick={saveCfg} className="mx-auto mt-3 flex items-center gap-2 rounded-xl border border-brand-600 bg-brand-500/5 px-6 py-2 text-[15px] font-semibold text-brand-700 hover:bg-brand-500/10"><HardDrive className="h-4 w-4" />{t(`${k}.settings.save`)}</button>
    </Card>
  );

  const historyTable = (rows: BackupItem[], full = false) => (
    <Card>
      <div className="mb-2 flex items-center gap-3">
        <Database className="h-6 w-6 text-brand-600" />
        <h2 className="flex-1 text-[18px] font-bold">{t(`${k}.history.title`)}</h2>
        {!full && <button onClick={() => setTab("history")} className="flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:underline">{t("admin.common.viewAll")} <ArrowRight className="h-4 w-4" /></button>}
      </div>
      <table className="w-full">
        <thead className="bg-slate-50"><tr><th className={th}>#</th><th className={th}>{t(`${k}.history.at`)}</th><th className={th}>{t(`${k}.history.size`)}</th><th className={th}>{t(`${k}.history.type`)}</th><th className={th}>{t(`${k}.history.status`)}</th><th className={`${th} text-center`}>{t(`${k}.history.actions`)}</th></tr></thead>
        <tbody>
          {rows.map((b, i) => (
            <tr key={b.id} className="border-b border-slate-100 last:border-0">
              <td className={td}>{i + 1}</td>
              <td className={td}>{dt(b.startedAt)}</td>
              <td className={td}>{b.status === "ok" ? size(b.size) : "—"}</td>
              <td className={td}>{b.type === "auto" ? <Pill tone="slate">{t(`${k}.history.auto`)}</Pill> : <Pill tone="purple">{t(`${k}.history.manual`)}</Pill>}</td>
              <td className={td}>{b.status === "ok" ? <Pill tone="green"><CircleCheck className="h-3.5 w-3.5" />{t(`${k}.status.ok`)}</Pill> : <Pill tone={b.status === "failed" ? "red" : "orange"}>{t(`${k}.status.${b.status}`)}</Pill>}</td>
              <td className={td}>
                <div className="flex justify-center gap-1.5">
                  <button disabled={b.status !== "ok"} onClick={() => download(b.id)} title={t(`${k}.history.download`)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"><Download className="h-4 w-4" /></button>
                  <button disabled={b.status !== "ok"} onClick={() => setRestoreFor(b)} title={t(`${k}.history.restore`)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"><RefreshCw className="h-4 w-4" /></button>
                  <button onClick={() => setDeleteFor(b)} title={t(`${k}.history.delete`)} className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6} className="py-6 text-center text-slate-500">{t(`${k}.history.empty`)}</td></tr>}
        </tbody>
      </table>
    </Card>
  );

  const disk = data?.disk;
  const usedLocal = data?.stats.totalSize ?? 0;
  const storageCard = (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-[18px] font-bold"><Cloud className="h-6 w-6" />{t(`${k}.storage.title`)}</h2>
      {[
        { key: "cloud", Icon: Cloud, on: !!cfg?.cloud, used: 0, total: 0 },
        { key: "local", Icon: HardDrive, on: true, used: disk ? disk.total - disk.free : usedLocal, total: disk?.total ?? 0 },
      ].map((s) => (
        <div key={s.key} className="flex items-center gap-3 border-b border-slate-100 py-2 last:border-0">
          <s.Icon className="h-8 w-8 text-sky-600" />
          <div className="w-52"><div className="font-semibold">{t(`${k}.storage.${s.key}`)}</div><div className="text-[12.5px] text-slate-600">{t(`${k}.storage.${s.key}Hint`)}</div></div>
          <Pill tone={s.on ? "green" : "slate"}>{t(`${k}.storage.${s.on ? "on" : "off"}`)}</Pill>
          <div className="flex-1">
            {s.total > 0 && (
              <>
                <div className="text-center text-[13px]">{t(`${k}.storage.used`, { used: size(s.used), total: size(s.total), pct: Math.round((s.used / s.total) * 100) })}</div>
                <div className="mt-1 h-2 rounded-full bg-slate-200"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(2, (s.used / s.total) * 100)}%` }} /></div>
              </>
            )}
          </div>
          <button onClick={() => (s.key === "cloud" ? navigate("/admin/integrations") : setTab("settings"))} aria-label={t(`${k}.storage.configure`)} className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50"><Settings className="h-4 w-4" /></button>
        </div>
      ))}
    </Card>
  );

  const c = data?.contents;
  const contentsCard = (
    <Card>
      <h2 className="mb-3 flex items-center gap-2 text-[18px] font-bold"><Database className="h-6 w-6 text-brand-600" />{t(`${k}.contents.title`)} <span className="font-normal">{t(`${k}.contents.hint`)}</span></h2>
      <div className="grid grid-cols-7 gap-2">
        {[
          { key: "dishes", Icon: Utensils, v: c?.dishes }, { key: "orders", Icon: FileText, v: c?.orders }, { key: "customers", Icon: Users, v: c?.customers },
          { key: "staff", Icon: User, v: c?.staff }, { key: "products", Icon: Package, v: c?.products }, { key: "settings", Icon: Settings, v: null }, { key: "logs", Icon: FileText, v: c?.logs },
        ].map((x) => (
          <div key={x.key} className="relative flex flex-col items-center rounded-xl p-2 text-center ring-1 ring-slate-200">
            <x.Icon className="h-8 w-8 text-brand-600" strokeWidth={1.6} />
            <CircleCheck className="absolute top-6 right-3 h-5 w-5 fill-brand-600 text-white" />
            <div className="mt-1 text-[13px] font-medium">{t(`${k}.contents.${x.key}`)}</div>
            <div className="text-[12.5px] text-slate-600">({x.key === "settings" ? t(`${k}.contents.general`) : x.v == null ? "—" : `${fmtNum(x.v)} ${t("admin.common.pcs")}`})</div>
          </div>
        ))}
      </div>
    </Card>
  );

  const recovery = (
    <Card>
      <h2 className="mb-2 flex items-center gap-2 text-[19px] font-bold"><RefreshCw className="h-6 w-6 text-brand-600" />{t(`${k}.restore.title`)}</h2>
      <p className="mb-3 text-[14px] text-amber-700">{t(`${k}.restore.note`)}</p>
      <GhostButton className="h-11" disabled={busy} onClick={() => fileRef.current?.click()}><UploadCloud className="h-5 w-5" />{t(`${k}.restore.upload`)}</GhostButton>
      <input ref={fileRef} type="file" accept=".gz,application/gzip" hidden onChange={(e) => { onUpload(e.target.files?.[0]); e.target.value = ""; }} />
      <p className="mt-4 mb-2 text-[15px] font-medium">{t(`${k}.restore.pick`)}</p>
      {historyTable(ok, true)}
    </Card>
  );

  return (
    <>
      <Topbar icon={<Database />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-4 gap-4">
        {statCards.map((s) => (
          <div key={s.label} className="flex items-center gap-4 rounded-2xl bg-white px-5 py-4 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone="green" size="lg"><s.Icon className="h-8 w-8" /></IconTile>
            <div><div className="text-[14px] text-slate-700">{s.label}</div><div className="text-[24px] font-bold whitespace-nowrap">{s.value}</div></div>
            {s.extra}
          </div>
        ))}
      </div>

      <div className="mt-4 inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
        {TABS.map((x) => (
          <button key={x} onClick={() => setTab(x)} className={`rounded-xl px-4 py-2.5 text-[15px] font-medium ${tab === x ? "bg-brand-600 text-white" : "text-slate-800 hover:bg-slate-50"}`}>{t(`${k}.tabs.${x}`)}</button>
        ))}
      </div>

      <div className="mt-4 space-y-4">
        {tab === "overview" && (
          <>
            <div className="flex gap-4">{statusCard}{quickCard}</div>
            <div className="grid grid-cols-[0.9fr_1.1fr] gap-4">{settingsCard}{historyTable(data?.items.slice(0, 5) ?? [])}</div>
            <div className="grid grid-cols-[0.9fr_1.1fr] gap-4">{storageCard}{contentsCard}</div>
          </>
        )}
        {tab === "history" && historyTable(data?.items ?? [], true)}
        {tab === "recovery" && recovery}
        {tab === "settings" && <div className="max-w-2xl">{settingsCard}</div>}
        {tab === "storage" && storageCard}
        {tab === "contents" && contentsCard}
      </div>

      {restoreFor && (
        <Modal title={t(`${k}.restore.title`)} onClose={() => setRestoreFor(null)} width="max-w-md">
          <p className="text-[15px] text-slate-700">{t(`${k}.restore.confirm`, { date: dt(restoreFor.startedAt) })}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setRestoreFor(null)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button>
            <button onClick={doRestore} className="rounded-xl bg-amber-600 px-4 py-2 font-semibold text-white">{t(`${k}.history.restore`)}</button>
          </div>
        </Modal>
      )}
      {deleteFor && (
        <Modal title={t(`${k}.history.delete`)} onClose={() => setDeleteFor(null)} width="max-w-md">
          <p className="text-[15px] text-slate-700">{t(`${k}.deleteConfirm`, { date: dt(deleteFor.startedAt) })}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setDeleteFor(null)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button>
            <button onClick={doDelete} className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white">{t("admin.common.delete")}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
