import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight, Ban, CalendarDays, Check, Clock, Database, Globe, LockKeyhole, LockOpen, Mail, Monitor, MoreVertical, Phone,
  QrCode, ShieldCheck, ShieldX, Smartphone, Apple, Compass, Lightbulb, LogOut, Users, CircleCheck, CircleAlert,
} from "lucide-react";
import { ApiError, securityApi, type SecurityData, type SecuritySettings } from "../../lib/api";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, CardTitle, IconTile } from "../components/Card";
import { Pill, PrimaryButton, Row, Select, Switch, td, th } from "../components/Controls";
import { Modal } from "../components/Modal";
import { Avatar } from "./UsersPage";

/** "26.01.2025 14:32" ko'rinishi */
const dt = (s: string | null) => (s ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)} ${s.slice(11, 16)}` : "—");

function DeviceIcon({ device }: { device: string | null }) {
  const d = device ?? "";
  if (/iOS|macOS/.test(d) && /Safari/.test(d)) return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500/12 text-sky-600"><Compass className="h-5 w-5" /></span>;
  if (/macOS/.test(d)) return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/90 text-white"><Apple className="h-4.5 w-4.5" /></span>;
  if (/Android/.test(d)) return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/12 text-brand-600"><Smartphone className="h-5 w-5" /></span>;
  if (/Edge/.test(d)) return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-600/12 text-sky-700"><Globe className="h-5 w-5" /></span>;
  return <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-500/15 text-amber-600"><Monitor className="h-5 w-5" /></span>;
}

/** "Chrome · Windows" -> ["Chrome", "(Windows)"] */
const deviceLines = (d: string | null) => {
  const [b, os] = (d ?? "—").split(" · ");
  return [b, os ? `(${os === "iOS" ? "iPhone" : os === "macOS" ? "Mac" : os})` : ""];
};

export default function SecurityPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast } = useAdmin();
  const [data, setData] = useState<SecurityData | null>(null);
  const [form, setForm] = useState<SecuritySettings | null>(null);
  const [ips, setIps] = useState("");
  const [saving, setSaving] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const k = "admin.securityPage";
  const pcs = t("admin.common.pcs");

  const load = useCallback(async () => {
    const d = await securityApi.get();
    setData(d);
    setForm(d.settings);
    setIps(d.settings.allowedIps.join("\n"));
  }, []);
  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const set = <K extends keyof SecuritySettings>(key: K, v: SecuritySettings[K]) => setForm((f) => (f ? { ...f, [key]: v } : f));

  const fail = (e: unknown) => showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));

  const save = async () => {
    if (!form) return;
    const allowedIps = ips.split(/\s+/).map((s) => s.trim()).filter(Boolean);
    if (form.ipRestriction && !allowedIps.length) return showToast(t(`${k}.settings.ipEmpty`));
    if (!form.recovery.email && !form.recovery.sms && !form.recovery.qr) form.recovery.email = true;
    setSaving(true);
    try {
      await securityApi.save({ ...form, allowedIps });
      showToast(t("admin.common.saved"));
      await load();
    } catch (e) {
      fail(e);
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (id: string) => {
    setMenuFor(null);
    try {
      await securityApi.revoke(id);
      showToast(t(`${k}.sessions.ended1`));
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const revokeAll = async () => {
    setConfirmAll(false);
    try {
      const r = await securityApi.revokeAll();
      showToast(t(`${k}.sessions.endedAll`, { n: r.count }));
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const unblock = async (id: number) => {
    try {
      await securityApi.unblock(id);
      showToast(t(`${k}.blocked.opened`));
      await load();
    } catch (e) {
      fail(e);
    }
  };

  const s = data?.stats;
  const backupLabel = (() => {
    if (!s?.lastBackupAt) return "—";
    const today = new Date().toISOString().slice(0, 10);
    const d = s.lastBackupAt.slice(0, 10);
    return d === today ? `${t("admin.common.today")}, ${s.lastBackupAt.slice(11, 16)}` : dt(s.lastBackupAt);
  })();
  const allOk = data?.tips.every((x) => x.ok);

  const cards = [
    { label: t(`${k}.stats.status`), value: <span className={s?.status === "warning" ? "text-amber-600" : "text-brand-600"}>{s ? t(`${k}.stats.${s.status}`) : "—"} <span className={`inline-block h-2.5 w-2.5 rounded-full ${s?.status === "warning" ? "bg-amber-500" : "bg-brand-500"}`} /></span>, Icon: ShieldCheck, tone: "green" as const },
    { label: t(`${k}.stats.sessions`), value: `${s?.activeSessions ?? "—"} ${pcs}`, Icon: Users, tone: "blue" as const },
    { label: t(`${k}.stats.logins`), value: `${s?.todayLogins ?? "—"} ${pcs}`, Icon: CalendarDays, tone: "orange" as const },
    { label: t(`${k}.stats.blocked`), value: `${s?.blocked ?? "—"} ${pcs}`, Icon: Ban, tone: "red" as const },
    { label: t(`${k}.stats.backup`), value: backupLabel, Icon: Database, tone: "green" as const },
  ];

  return (
    <>
      <Topbar back icon={<ShieldCheck className="text-brand-600" />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />

      <div className="grid grid-cols-5 gap-4">
        {cards.map((c) => (
          <div key={c.label} className="flex items-center gap-4 rounded-2xl bg-white px-4 py-4 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" /></IconTile>
            <div className="min-w-0">
              <div className="text-[14px] text-slate-700">{c.label}</div>
              <div className="text-[23px] leading-tight font-bold whitespace-nowrap">{c.value}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-[1fr_1.2fr_1.1fr] gap-4">
        {/* Parollarni boshqarish */}
        <Card>
          <CardTitle><LockKeyhole className="mr-2 inline h-6 w-6 -translate-y-0.5 text-brand-600" />{t(`${k}.passwords.title`)}</CardTitle>
          {form && (
            <div className="space-y-1.5">
              <Row label={t(`${k}.passwords.minLength`)}>
                <Select className="w-44" value={form.minLength} onChange={(e) => set("minLength", Number(e.target.value))}>
                  {[6, 8, 10, 12, 14, 16].map((n) => <option key={n} value={n}>{t(`${k}.passwords.minLengthOpt`, { n })}</option>)}
                </Select>
              </Row>
              <Row label={t(`${k}.passwords.complexity`)} hint={t(`${k}.passwords.complexityHint`)}>
                <Switch on={form.complexity} onChange={(v) => set("complexity", v)} label={t(`${k}.passwords.complexity`)} />
              </Row>
              <Row label={t(`${k}.passwords.expiry`)}>
                <Select className="w-44" value={form.expiryDays} onChange={(e) => set("expiryDays", Number(e.target.value))}>
                  {[30, 60, 90, 180, 365].map((n) => <option key={n} value={n}>{t("admin.common.days", { n })}</option>)}
                  <option value={0}>{t(`${k}.passwords.never`)}</option>
                </Select>
              </Row>
              <Row label={t(`${k}.passwords.history`)}>
                <Select className="w-44" value={form.historyCount} onChange={(e) => set("historyCount", Number(e.target.value))}>
                  <option value={0}>{t(`${k}.passwords.historyOff`)}</option>
                  {[3, 5, 10].map((n) => <option key={n} value={n}>{t(`${k}.passwords.historyOpt`, { n })}</option>)}
                </Select>
              </Row>
              <Row label={t(`${k}.passwords.recovery`)}>
                <div className="flex gap-1.5">
                  {([["email", Mail], ["sms", Phone], ["qr", QrCode]] as const).map(([key, Icon]) => {
                    const on = form.recovery[key];
                    return (
                      <button key={key} type="button" aria-pressed={on} onClick={() => set("recovery", { ...form.recovery, [key]: !on })}
                        className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium ${on ? "border-brand-500/30 bg-brand-500/12 text-brand-700" : "border-slate-200 text-slate-700 hover:bg-slate-50"}`}>
                        <Icon className="h-4 w-4" />{t(`${k}.passwords.${key}`)}
                      </button>
                    );
                  })}
                </div>
              </Row>
              <PrimaryButton className="mt-3 w-full" disabled={saving} onClick={save}><Check className="h-5 w-5" />{t(`${k}.saveSettings`)}</PrimaryButton>
            </div>
          )}
        </Card>

        {/* Faol seanslar */}
        <Card>
          <CardTitle><Monitor className="mr-2 inline h-6 w-6 -translate-y-0.5 text-brand-600" />{t(`${k}.sessions.title`)}</CardTitle>
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr><th className={th}>{t(`${k}.sessions.device`)}</th><th className={th}>{t(`${k}.sessions.ip`)}</th><th className={th}>{t(`${k}.sessions.time`)}</th><th className={th}>{t(`${k}.sessions.status`)}</th><th /></tr>
            </thead>
            <tbody>
              {data?.sessions.map((x) => {
                const [b, os] = deviceLines(x.device);
                return (
                  <tr key={x.id} className="border-b border-slate-100 last:border-0" title={x.user}>
                    <td className={td}><div className="flex items-center gap-2"><DeviceIcon device={x.device} /><span className="text-[13px] leading-tight">{b}<br />{os}</span></div></td>
                    <td className={`${td} text-[13.5px]`}>{x.ip ?? "—"}</td>
                    <td className={`${td} text-[13px] leading-tight`}>{dt(x.createdAt).slice(0, 10)}<br />{x.createdAt.slice(11, 16)}</td>
                    <td className={td}>{x.active ? <Pill tone="green" dot>{x.current ? t(`${k}.sessions.current`) : t(`${k}.sessions.active`)}</Pill> : <Pill tone="slate">{t(`${k}.sessions.ended`)}</Pill>}</td>
                    <td className="relative w-8">
                      {x.active && !x.current && (
                        <>
                          <button onClick={() => setMenuFor(menuFor === x.id ? null : x.id)} className="rounded-lg p-1 hover:bg-slate-100" aria-label={t(`${k}.sessions.end`)}><MoreVertical className="h-5 w-5" /></button>
                          {menuFor === x.id && (
                            <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/10">
                              <button onClick={() => revoke(x.id)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[14px] text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" />{t(`${k}.sessions.end`)}</button>
                            </div>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
              {data && !data.sessions.length && <tr><td colSpan={5} className="py-6 text-center text-slate-500">{t(`${k}.sessions.empty`)}</td></tr>}
            </tbody>
          </table>
          <div className="mt-2 flex justify-center">
            <button onClick={() => setConfirmAll(true)} className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-[14px] font-medium text-red-600 hover:bg-red-100">
              <LogOut className="h-4 w-4" />{t(`${k}.sessions.endAll`)}
            </button>
          </div>
        </Card>

        {/* Kirish tarixi */}
        <Card>
          <CardTitle right={<button onClick={() => navigate("/admin/log?tab=logins")} className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-[14px] font-medium hover:bg-slate-50">{t("admin.common.viewAll")} <ArrowRight className="h-4 w-4" /></button>}>
            <Clock className="mr-2 inline h-6 w-6 -translate-y-0.5 text-brand-600" />{t(`${k}.logins.title`)}
          </CardTitle>
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr><th className={th}>{t(`${k}.logins.user`)}</th><th className={th}>{t(`${k}.logins.ip`)}</th><th className={th}>{t(`${k}.logins.time`)}</th><th className={`${th} text-center`}>{t(`${k}.logins.status`)}</th></tr>
            </thead>
            <tbody>
              {data?.logins.slice(0, 6).map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className={`${td} text-[13.5px]`}>{l.user}</td>
                  <td className={`${td} text-[13.5px]`}>{l.ip ?? "—"}</td>
                  <td className={`${td} text-[13px] leading-tight`}>{dt(l.at).slice(0, 10)}<br />{l.at.slice(11, 16)}</td>
                  <td className={`${td} text-center`}>{l.ok ? <Pill tone="green">{t(`${k}.logins.ok`)}</Pill> : <Pill tone="red"><LockKeyhole className="h-3.5 w-3.5" />{t(`${k}.logins.fail`)}</Pill>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        {/* Xavfsizlik sozlamalari */}
        <Card>
          <CardTitle><ShieldCheck className="mr-2 inline h-6 w-6 -translate-y-0.5 text-brand-600" />{t(`${k}.settings.title`)}</CardTitle>
          {form && (
            <div className="space-y-1">
              {(["twoFactor", "monitoring", "blockSuspicious"] as const).map((key) => (
                <Row key={key} label={t(`${k}.settings.${key}`)}>
                  <Switch on={form[key]} onChange={(v) => set(key, v)} label={t(`${k}.settings.${key}`)} />
                </Row>
              ))}
              {form.blockSuspicious && (
                <Row label={t(`${k}.settings.maxAttempts`)}>
                  <Select className="w-40" value={form.maxAttempts} onChange={(e) => set("maxAttempts", Number(e.target.value))}>
                    {[3, 5, 7, 10].map((n) => <option key={n} value={n}>{t(`${k}.settings.attemptsOpt`, { n })}</option>)}
                  </Select>
                </Row>
              )}
              <Row label={t(`${k}.settings.ipRestriction`)}>
                <Switch on={form.ipRestriction} onChange={(v) => set("ipRestriction", v)} label={t(`${k}.settings.ipRestriction`)} />
              </Row>
              {form.ipRestriction && (
                <label className="block text-[12.5px] text-slate-600">
                  {t(`${k}.settings.allowedIps`)}
                  <textarea value={ips} onChange={(e) => setIps(e.target.value)} rows={3}
                    className="mt-1 w-full rounded-xl border border-slate-200 p-2 font-mono text-[13px] outline-none focus:border-brand-500" />
                </label>
              )}
              <Row label={t(`${k}.settings.autoLogout`)}>
                <Select className="w-40" value={form.autoLogoutMinutes} onChange={(e) => set("autoLogoutMinutes", Number(e.target.value))}>
                  {[15, 30, 60, 120].map((n) => <option key={n} value={n}>{t("admin.common.minutes", { n })}</option>)}
                  <option value={0}>{t(`${k}.settings.autoLogoutOff`)}</option>
                </Select>
              </Row>
              <PrimaryButton className="mt-3 w-full" disabled={saving} onClick={save}><Check className="h-5 w-5" />{t(`${k}.saveSettings`)}</PrimaryButton>
            </div>
          )}
        </Card>

        {/* Bloklangan hisoblar */}
        <Card>
          <CardTitle right={<button onClick={() => navigate("/admin/users")} className="flex items-center gap-1 rounded-xl bg-brand-500/10 px-3 py-1.5 text-[14px] font-medium text-brand-700 hover:bg-brand-500/15">{t("admin.common.viewAll")} <ArrowRight className="h-4 w-4" /></button>}>
            <ShieldX className="mr-2 inline h-6 w-6 -translate-y-0.5 text-red-600" />{t(`${k}.blocked.title`)}
          </CardTitle>
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr><th className={th}>{t(`${k}.blocked.user`)}</th><th className={th}>{t(`${k}.blocked.reason`)}</th><th className={th}>{t(`${k}.blocked.time`)}</th><th className={`${th} text-center`}>{t(`${k}.blocked.action`)}</th></tr>
            </thead>
            <tbody>
              {data?.blocked.map((b) => (
                <tr key={b.id} className="border-b border-slate-100 last:border-0">
                  <td className={td}><div className="flex items-center gap-2"><Avatar name={b.name} /><span className="text-[14px] leading-tight font-medium">{b.name}</span></div></td>
                  <td className={`${td} text-[13.5px] leading-tight`}>{t(`${k}.blocked.reasons.${b.reason}`, { defaultValue: b.reason })}</td>
                  <td className={`${td} text-[13px] leading-tight`}>{dt(b.at).slice(0, 10)}<br />{b.at?.slice(11, 16)}</td>
                  <td className={`${td} text-center`}>
                    <button onClick={() => unblock(b.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500/12 px-3 py-2 text-[14px] font-medium text-brand-700 hover:bg-brand-500/20"><LockOpen className="h-4 w-4" />{t(`${k}.blocked.open`)}</button>
                  </td>
                </tr>
              ))}
              {data && !data.blocked.length && <tr><td colSpan={4} className="py-6 text-center text-slate-500">{t(`${k}.blocked.empty`)}</td></tr>}
            </tbody>
          </table>
        </Card>

        {/* Himoya tavsiyalari */}
        <Card>
          <CardTitle><Lightbulb className="mr-2 inline h-6 w-6 -translate-y-0.5 text-accent-500" />{t(`${k}.tips.title`)}</CardTitle>
          <ul className="space-y-2">
            {data?.tips.map((tip) => (
              <li key={tip.key} className="flex items-center gap-3 text-[15px]">
                {tip.ok ? <CircleCheck className="h-5 w-5 shrink-0 fill-brand-600 text-white" /> : <CircleAlert className="h-5 w-5 shrink-0 fill-amber-500 text-white" />}
                <span className={tip.ok ? "" : "font-medium text-amber-700"}>{t(`${k}.tips.${tip.key}`)}</span>
              </li>
            ))}
          </ul>
          {data && (
            <div className={`mt-4 flex items-center gap-3 rounded-xl px-4 py-3 ${allOk ? "bg-brand-500/10" : "bg-amber-50"}`}>
              <ShieldCheck className={`h-10 w-10 ${allOk ? "fill-brand-600 text-white" : "fill-amber-500 text-white"}`} />
              <div>
                <div className={`text-[16px] font-bold ${allOk ? "text-brand-700" : "text-amber-700"}`}>{allOk ? t(`${k}.tips.safe`) : t(`${k}.tips.unsafe`)}</div>
                <div className="text-[13.5px] text-slate-700">{t(`${k}.tips.checked`, { at: dt(data.checkedAt) })}</div>
              </div>
            </div>
          )}
        </Card>
      </div>

      {confirmAll && (
        <Modal title={t(`${k}.sessions.endAll`)} onClose={() => setConfirmAll(false)} width="max-w-md">
          <p className="text-[15px] text-slate-700">{t(`${k}.sessions.endAllConfirm`)}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setConfirmAll(false)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button>
            <button onClick={revokeAll} className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white">{t(`${k}.sessions.endAll`)}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
