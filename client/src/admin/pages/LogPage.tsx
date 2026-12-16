import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import {
  AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, ClipboardList, Copy, CreditCard, Database, Download, FileText, Layers, LayoutGrid,
  LogIn, LogOut, MapPin, Monitor, Pencil, Plus, Search, Settings, ShieldCheck, Trash2, User, KeyRound, Ban, Info, BarChart3,
} from "lucide-react";
import { ApiError, logsApi, type LogRow, type LogsData } from "../../lib/api";
import { activityText } from "../../lib/activity";
import { fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, IconTile } from "../components/Card";
import { Pill, Select, inputCls, th } from "../components/Controls";
import { Donut } from "../components/Donut";
import { Modal } from "../components/Modal";
import { roleLabel } from "../components/RoleIcon";
import { Avatar } from "./UsersPage";

const TABS = ["all", "logins", "changes", "deletes", "settings", "security", "audit"] as const;
const dt = (s: string) => `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)} ${s.slice(11, 16)}`;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Hodisa turini ko'rinadigan "amal" belgisiga aylantirish */
function eventOf(r: LogRow): { key: string; Icon: typeof LogIn; tone: "green" | "blue" | "red" | "purple" | "slate" | "orange" } {
  if (r.type === "login") return { key: "login", Icon: LogIn, tone: "green" };
  if (r.type === "logout") return { key: "logout", Icon: LogOut, tone: "slate" };
  if (r.type === "login_failed") return { key: "login_failed", Icon: Ban, tone: "red" };
  if (r.type === "account_locked") return { key: "account_locked", Icon: Ban, tone: "red" };
  if (r.type === "new_device_login") return { key: "new_device_login", Icon: Monitor, tone: "orange" };
  if (r.module === "backup") return { key: "backup", Icon: Database, tone: "green" };
  if (r.type === "payment_received") return { key: "payment", Icon: CreditCard, tone: "green" };
  if (r.module === "roles") return { key: "permission", Icon: KeyRound, tone: "purple" };
  if (r.action === "delete") return { key: "delete", Icon: Trash2, tone: "red" };
  if (r.action === "create") return { key: "create", Icon: Plus, tone: "green" };
  if (r.action === "edit") return { key: "edit", Icon: Pencil, tone: "blue" };
  if (r.action === "configure") return { key: "configure", Icon: Settings, tone: "purple" };
  return { key: "other", Icon: Info, tone: "slate" };
}
const isLocalIp = (ip: string | null) => !!ip && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|127\.|::1)/.test(ip);

export default function LogPage() {
  const { t } = useTranslation();
  const { showToast } = useAdmin();
  const [sp] = useSearchParams();
  const k = "admin.logsPage";
  const today = new Date();
  const [tab, setTab] = useState<string>(TABS.includes(sp.get("tab") as never) ? String(sp.get("tab")) : "all");
  const [from, setFrom] = useState(iso(new Date(today.getFullYear(), today.getMonth(), 1)));
  const [to, setTo] = useState(iso(today));
  const [user, setUser] = useState("");
  const [action, setAction] = useState("");
  const [module, setModule] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState<LogsData | null>(null);
  const [sel, setSel] = useState<LogRow | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearDays, setClearDays] = useState(90);

  const params = { tab, from, to, user, action, module, q, page, limit };
  const load = useCallback(async () => {
    const d = await logsApi.list({ tab, from, to, user, action, module, q, page, limit });
    setData(d);
    setSel((s) => (s && d.items.some((x) => x.id === s.id) ? s : d.items[0] ?? null));
  }, [tab, from, to, user, action, module, q, page, limit]);
  useEffect(() => {
    const h = setTimeout(() => load().catch(() => undefined), q ? 300 : 0);
    return () => clearTimeout(h);
  }, [load, q]);
  useEffect(() => setPage(1), [tab, from, to, user, action, module, q, limit]);

  const s = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const text = (r: LogRow) => activityText(t, r.type, r.params);
  const modName = (m: string) => t(`${k}.modules.${m}`, { defaultValue: m });

  const doClear = async () => {
    setClearOpen(false);
    try {
      const r = await logsApi.clear(clearDays);
      showToast(t(`${k}.cleared`, { n: fmtNum(r.count) }));
      await load();
    } catch (e) {
      showToast(e instanceof ApiError && e.status === 403 ? t("admin.common.forbidden") : t("admin.common.error"));
    }
  };
  const exportCsv = () => logsApi.download({ ...params, page: undefined, limit: undefined }).catch(() => showToast(t("admin.common.error")));

  const cards = [
    { key: "all", Icon: ClipboardList, tone: "green" as const }, { key: "logins", Icon: User, tone: "blue" as const },
    { key: "changes", Icon: Pencil, tone: "purple" as const }, { key: "deletes", Icon: Trash2, tone: "red" as const },
    { key: "settings", Icon: Settings, tone: "orange" as const }, { key: "security", Icon: ShieldCheck, tone: "blue" as const },
  ];
  const seg = s ? [
    { key: "logins", value: s.logins, color: "#16a34a" }, { key: "changes", value: s.changes, color: "#2563eb" },
    { key: "deletes", value: s.deletes, color: "#dc2626" }, { key: "settings", value: s.settings, color: "#eab308" }, { key: "other", value: s.other, color: "#c084fc" },
  ] : [];
  const pageNums = (() => {
    const out: (number | "…")[] = [];
    for (let i = 1; i <= Math.min(5, pages); i++) out.push(i);
    if (page > 5 && page < pages) out.push("…", page);
    if (pages > 5) out.push("…", pages);
    return out.filter((x, i, a) => !(x === "…" && a[i - 1] === "…"));
  })();

  return (
    <>
      <Topbar icon={<FileText />} title={t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.key} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" /></IconTile>
            <div className="min-w-0">
              <div className="truncate text-[13.5px] text-slate-700">{t(`${k}.stats.${c.key}`)}</div>
              <div className="text-[23px] font-bold whitespace-nowrap">{s ? fmtNum(s[c.key as keyof typeof s]) : "—"} {t("admin.common.pcs")}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_360px] gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
            {TABS.map((x) => (
              <button key={x} onClick={() => setTab(x)} className={`rounded-xl px-4 py-2.5 text-[15px] font-medium ${tab === x ? "bg-brand-600 text-white" : "text-slate-800 hover:bg-slate-50"}`}>{t(`${k}.tabs.${x}`)}</button>
            ))}
          </div>

          <Card className="mt-3">
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 px-2">
                <CalendarDays className="h-4 w-4 text-slate-600" />
                <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="h-10 text-[13.5px] outline-none" />
                –<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="h-10 text-[13.5px] outline-none" />
              </div>
              <Select className="w-52" value={user} onChange={(e) => setUser(e.target.value)} aria-label={t(`${k}.allUsers`)}>
                <option value="">{t(`${k}.allUsers`)}</option>
                <option value="system">{t(`${k}.system`)}</option>
                {data?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Select>
              <Select className="w-40" value={action} onChange={(e) => setAction(e.target.value)} aria-label={t(`${k}.allActions`)}>
                <option value="">{t(`${k}.allActions`)}</option>
                {["login", "logout", "create", "edit", "delete", "configure", "block"].map((a) => <option key={a} value={a}>{t(`${k}.actions.${a}`)}</option>)}
              </Select>
              <Select className="w-44" value={module} onChange={(e) => setModule(e.target.value)} aria-label={t(`${k}.allModules`)}>
                <option value="">{t(`${k}.allModules`)}</option>
                {["auth", "orders", "catalog", "branches", "staff", "roles", "settings", "security", "backup", "integrations", "license", "logs"].map((m) => <option key={m} value={m}>{modName(m)}</option>)}
              </Select>
              <label className="relative min-w-52 flex-1">
                <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input className={`${inputCls} pl-9`} placeholder={t(`${k}.search`)} value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>{(["n", "at", "user", "role", "event", "module", "details", "ip"] as const).map((c) => <th key={c} className={th}>{t(`${k}.cols.${c}`)}</th>)}</tr>
                </thead>
                <tbody>
                  {data?.items.map((r, i) => {
                    const ev = eventOf(r);
                    return (
                      <tr key={r.id} onClick={() => setSel(r)} className={`cursor-pointer border-b border-slate-100 text-[13.5px] ${sel?.id === r.id ? "bg-brand-500/5" : "hover:bg-slate-50"}`}>
                        <td className="px-2 py-2">{(page - 1) * limit + i + 1}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{dt(r.at)}</td>
                        <td className="px-2 py-2"><div className="flex items-center gap-2 font-medium whitespace-nowrap">{r.user ? <><Avatar name={r.user.name} />{r.user.name}</> : <><Monitor className="h-6 w-6 text-slate-500" />{t(`${k}.system`)}</>}</div></td>
                        <td className="px-2 py-2">{r.user ? <Pill tone="green">{roleLabel(r.user.role)}</Pill> : <Pill tone="slate">{t(`${k}.modules.system`)}</Pill>}</td>
                        <td className="px-2 py-2"><Pill tone={ev.tone}><ev.Icon className="h-3.5 w-3.5" />{t(`${k}.events.${ev.key}`)}</Pill></td>
                        <td className="px-2 py-2">{modName(r.module)}</td>
                        <td className="max-w-[260px] px-2 py-2 leading-tight">{text(r)}</td>
                        <td className="px-2 py-2 whitespace-nowrap">{r.ip ?? "—"}</td>
                      </tr>
                    );
                  })}
                  {data && !data.items.length && <tr><td colSpan={8} className="py-10 text-center text-slate-500">{t(`${k}.empty`)}</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="text-[15px]">{t(`${k}.total`)}: <b className="text-[17px]">{fmtNum(data?.total ?? 0)} {t("admin.common.pcs")}</b></span>
              <Select className="ml-auto w-32" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
                {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{t(`${k}.perPage`, { n })}</option>)}
              </Select>
              <div className="flex items-center gap-1">
                <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40" aria-label="prev"><ChevronLeft className="h-5 w-5" /></button>
                {pageNums.map((n, i) => n === "…" ? <span key={`e${i}`} className="px-1">…</span> : (
                  <button key={n} onClick={() => setPage(n)} className={`h-8 min-w-8 rounded-lg px-2 text-[14px] ${n === page ? "bg-brand-600 text-white" : "hover:bg-slate-100"}`}>{fmtNum(n)}</button>
                ))}
                <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-40" aria-label="next"><ChevronRight className="h-5 w-5" /></button>
              </div>
              <button onClick={exportCsv} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[14px] font-medium hover:bg-slate-50"><Download className="h-4 w-4" />{t(`${k}.export`)}</button>
              <button onClick={() => setClearOpen(true)} className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[14px] font-medium text-red-600 hover:bg-red-100"><Trash2 className="h-4 w-4" />{t(`${k}.clear`)}</button>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-[18px] font-bold"><FileText className="h-5 w-5 text-brand-600" />{t(`${k}.detail.title`)}</h2>
            {sel ? (() => {
              const ev = eventOf(sel);
              return (
                <div className="text-[14px]">
                  <div className="mb-3 flex items-center gap-3">
                    {sel.user ? <Avatar name={sel.user.name} size="lg" /> : <Monitor className="h-10 w-10 text-slate-500" />}
                    <div className="flex-1"><div className="font-bold">{sel.user?.name ?? t(`${k}.system`)}</div><div className="text-slate-600">{sel.user ? roleLabel(sel.user.role) : ""}</div></div>
                    <Pill tone={ev.tone}><ev.Icon className="h-3.5 w-3.5" />{t(`${k}.events.${ev.key}`)}</Pill>
                  </div>
                  <dl className="grid grid-cols-[22px_110px_1fr] items-start gap-y-1.5">
                    <CalendarDays className="h-4 w-4" /><dt>{t(`${k}.detail.at`)}:</dt><dd>{dt(sel.at)}</dd>
                    <Layers className="h-4 w-4" /><dt>{t(`${k}.detail.module`)}:</dt><dd>{modName(sel.module)}</dd>
                    <Info className="h-4 w-4" /><dt>{t(`${k}.detail.details`)}:</dt><dd>{text(sel)}</dd>
                    <Monitor className="h-4 w-4" /><dt>{t(`${k}.detail.ip`)}:</dt>
                    <dd className="flex items-center justify-between">{sel.ip ?? "—"}
                      {sel.ip && <button onClick={() => navigator.clipboard?.writeText(sel.ip!).then(() => showToast(t(`${k}.detail.copied`)))} aria-label={t(`${k}.detail.copy`)}><Copy className="h-4 w-4" /></button>}
                    </dd>
                    <LayoutGrid className="h-4 w-4" /><dt>{t(`${k}.detail.device`)}:</dt><dd>{sel.device ?? "—"}</dd>
                    <MapPin className="h-4 w-4" /><dt>{t(`${k}.detail.location`)}:</dt><dd>{isLocalIp(sel.ip) ? t(`${k}.detail.local`) : "—"}</dd>
                  </dl>
                  {sel.details && (
                    <details className="mt-3 rounded-xl bg-slate-50 p-2">
                      <summary className="cursor-pointer font-medium">{t(`${k}.detail.changes`)}</summary>
                      <pre className="mt-2 max-h-48 overflow-auto text-[11.5px]">{JSON.stringify(sel.details, null, 2)}</pre>
                    </details>
                  )}
                </div>
              );
            })() : <p className="text-slate-500">{t(`${k}.detail.empty`)}</p>}
          </Card>

          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-[18px] font-bold"><BarChart3 className="h-5 w-5 text-brand-600" />{t(`${k}.chart.title`)} <span className="text-[13px] font-normal">{t(`${k}.chart.period`)}</span></h2>
            <div className="flex items-center gap-4">
              <Donut segments={seg} size={140} thickness={20}>
                <div className="text-[20px] font-bold">{fmtNum(s?.all ?? 0)}</div><div className="text-[13px]">{t(`${k}.chart.total`)}</div>
              </Donut>
              <ul className="flex-1 space-y-1.5 text-[13.5px]">
                {seg.map((x) => (
                  <li key={x.key} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} />
                    <span className="flex-1">{t(`${k}.stats.${x.key}`)}</span>
                    <span>{fmtNum(x.value)} ({s && s.all ? ((x.value / s.all) * 100).toFixed(1) : 0}%)</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card className="!bg-red-50/40">
            <h2 className="mb-2 flex items-center gap-2 text-[18px] font-bold"><AlertTriangle className="h-6 w-6 fill-red-600 text-white" />{t(`${k}.alerts.title`)}</h2>
            {data?.alerts.map((a) => (
              <button key={a.id} onClick={() => setSel(a)} className="mb-1.5 flex w-full items-center gap-2 rounded-xl bg-white px-3 py-2 text-left text-[13.5px] ring-1 ring-black/5 hover:bg-slate-50">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${a.level === "critical" ? "bg-red-600" : "bg-amber-500"}`} />
                <span className="flex-1">{text(a)} — {dt(a.at)}</span><ChevronRight className="h-4 w-4" />
              </button>
            ))}
            {data && !data.alerts.length && <p className="text-[14px] text-slate-500">{t(`${k}.alerts.empty`)}</p>}
          </Card>
        </div>
      </div>

      {clearOpen && (
        <Modal title={t(`${k}.clearTitle`)} onClose={() => setClearOpen(false)} width="max-w-md">
          <p className="text-[15px] text-slate-700">{t(`${k}.clearText`)}</p>
          <Select className="mt-3 w-full" value={clearDays} onChange={(e) => setClearDays(Number(e.target.value))}>
            {[30, 90, 180, 365, 0].map((n) => <option key={n} value={n}>{t(`${k}.clearOpts.${n}`)}</option>)}
          </Select>
          <div className="mt-5 flex justify-end gap-2">
            <button onClick={() => setClearOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button>
            <button onClick={doClear} className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white">{t(`${k}.clear`)}</button>
          </div>
        </Modal>
      )}
    </>
  );
}
