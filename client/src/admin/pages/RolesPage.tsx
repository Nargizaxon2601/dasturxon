import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BarChart3, BookOpen, Building2, Check, Copy, FileText, Home, Info, KeyRound, Lock, MoreHorizontal, Package, Pencil,
  Plug, Plus, RotateCcw, Settings, Settings2, ShieldCheck, ShoppingBag, Trash2, User, UserCog, Users, UsersRound, Armchair, Eye, ListChecks,
} from "lucide-react";
import { ApiError, rolesApi, type LogItem, type RoleInfo, type RolesData } from "../../lib/api";
import { fmtDateTime } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { StatRow } from "../components/StatRow";
import { Card } from "../components/Card";
import { Modal } from "../components/Modal";
import { roleLabel, roleStyle } from "../components/RoleIcon";
import { Avatar } from "./UsersPage";

const MODULE_ICON: Record<string, { Icon: typeof Home; cls: string }> = {
  dashboard: { Icon: Home, cls: "text-brand-600" }, branches: { Icon: Building2, cls: "text-brand-600" },
  orders: { Icon: ShoppingBag, cls: "text-accent-500" }, tables: { Icon: Armchair, cls: "text-brand-600" },
  catalog: { Icon: BookOpen, cls: "text-brand-600" }, stock: { Icon: Package, cls: "text-violet-600" },
  staff: { Icon: Users, cls: "text-brand-600" }, crm: { Icon: UsersRound, cls: "text-brand-600" },
  statistics: { Icon: BarChart3, cls: "text-brand-600" }, reports: { Icon: FileText, cls: "text-brand-600" },
  integrations: { Icon: Plug, cls: "text-brand-600" }, roles: { Icon: ShieldCheck, cls: "text-brand-600" },
  settings: { Icon: Settings, cls: "text-brand-600" },
};
const ACTION_ICON: Record<string, { Icon: typeof Eye; cls?: string }> = {
  view: { Icon: Eye }, create: { Icon: Plus }, edit: { Icon: Pencil }, delete: { Icon: Trash2, cls: "text-red-600" }, configure: { Icon: Settings2 },
};
type Tab = "perms" | "settings" | "users" | "log";

export default function RolesPage() {
  const { t } = useTranslation();
  const { showToast } = useAdmin();
  const [data, setData] = useState<RolesData | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("perms");
  const [perms, setPerms] = useState<Set<string>>(new Set());
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [dirty, setDirty] = useState(false);
  const [modal, setModal] = useState<null | "new" | "edit" | "copy" | "reset" | "delete">(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);

  const load = useCallback(async () => {
    const d = await rolesApi.list();
    setData(d);
    return d;
  }, []);

  useEffect(() => {
    load().then((d) => setSelectedId((cur) => cur ?? d.roles.find((r) => r.code === "manager")?.id ?? d.roles[0]?.id ?? null)).catch(() => undefined);
  }, [load]);

  const role = useMemo(() => data?.roles.find((r) => r.id === selectedId) ?? null, [data, selectedId]);

  // Tanlangan rol o'zgarganda tahrir nusxasini qayta o'rnatish
  useEffect(() => {
    if (!role) return;
    setPerms(new Set(role.permissions));
    setFlags({ ...role.flags });
    setDirty(false);
  }, [role]);

  const toggle = (key: string) => {
    if (!role || role.locked) return;
    const n = new Set(perms);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    // Ko'rish huquqisiz boshqa amal bo'lmaydi
    const [m, a] = key.split(".");
    if (a !== "view" && n.has(key)) n.add(`${m}.view`);
    if (a === "view" && !n.has(key)) data?.actions.forEach((x) => n.delete(`${m}.${x}`));
    setPerms(n);
    setDirty(true);
  };

  async function save() {
    if (!role) return;
    try {
      await rolesApi.update(role.id, { permissions: [...perms], flags });
      await load();
      showToast(t("admin.rolesPage.saved"));
    } catch (e) {
      showToast(e instanceof ApiError && e.code === "LOCKED" ? t("admin.rolesPage.locked") : t("admin.usersPage.forbidden"));
    }
  }

  async function act(fn: () => Promise<unknown>, onOk?: () => void) {
    try {
      await fn();
      await load();
      onOk?.();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : "";
      showToast(code === "HAS_USERS" ? t("admin.rolesPage.hasUsers") : code === "SYSTEM_ROLE" ? t("admin.rolesPage.systemNoDelete") : code === "LOCKED" ? t("admin.rolesPage.locked") : t("admin.usersPage.forbidden"));
    }
  }

  const s = data?.stats;
  const pcs = t("admin.stats.pcs");

  return (
    <>
      <Topbar back title={t("admin.rolesPage.title")} subtitle={t("admin.rolesPage.subtitle")} />
      <StatRow items={[
        { label: t("admin.rolesPage.stats.roles"), value: `${s?.roles ?? "—"} ${pcs}`, Icon: Users, tone: "green" },
        { label: t("admin.rolesPage.stats.users"), value: `${s?.users ?? "—"} ${pcs}`, Icon: UsersRound, tone: "blue" },
        { label: t("admin.rolesPage.stats.permissions"), value: `${s?.permissions ?? "—"} ${pcs}`, Icon: KeyRound, tone: "purple" },
        { label: t("admin.rolesPage.stats.active"), value: `${s?.active ?? "—"} ${pcs}`, Icon: ShieldCheck, tone: "green" },
        { label: t("admin.rolesPage.stats.system"), value: `${s?.system ?? "—"} ${pcs}`, Icon: Lock, tone: "orange" },
        { label: t("admin.rolesPage.stats.custom"), value: `${s?.custom ?? "—"} ${pcs}`, Icon: Settings, tone: "slate" },
      ]} />

      <div className="mt-4 grid grid-cols-[390px_minmax(0,1fr)] gap-4">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[20px] font-bold">{t("admin.rolesPage.list")}</h2>
            <button onClick={() => setModal("new")} className="flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 font-semibold text-white hover:bg-brand-600">
              <Plus className="h-5 w-5" /> {t("admin.rolesPage.add")}
            </button>
          </div>
          <ul className="space-y-2">
            {data?.roles.map((r) => {
              const st = roleStyle(r.icon);
              return (
                <li key={r.id} className="relative">
                  <button onClick={() => { setSelectedId(r.id); setTab("perms"); }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ring-1 transition ${selectedId === r.id ? "bg-brand-500/10 ring-brand-500/30" : "bg-white ring-slate-200/80 hover:bg-slate-50"} ${r.isActive ? "" : "opacity-60"}`}>
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${st.bg}`}><st.Icon className={`h-6 w-6 ${st.cls}`} /></span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[16px]">{roleLabel(r.code, r.name)}</b>
                      <span className="block truncate text-[13px] text-slate-600">{r.description}</span>
                    </span>
                    <span className="flex items-center gap-1 rounded-lg bg-brand-500/10 px-2 py-1 text-[14px] font-semibold text-brand-700"><User className="h-4 w-4" />{r.users}</span>
                    <span className="w-8" />
                  </button>
                  <button aria-label="more" onClick={() => setMenuFor(menuFor === r.id ? null : r.id)} className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow ring-1 ring-slate-200">
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menuFor === r.id && (
                    <div className="absolute top-12 right-0 z-30 w-48 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/5" onMouseLeave={() => setMenuFor(null)}>
                      {!r.locked && (
                        <button onClick={() => { setMenuFor(null); act(() => rolesApi.update(r.id, { isActive: !r.isActive })); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100">
                          {r.isActive ? t("admin.rolesPage.deactivate") : t("admin.rolesPage.activate")}
                        </button>
                      )}
                      <button onClick={() => { setMenuFor(null); setSelectedId(r.id); setModal("edit"); }} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100">{t("admin.rolesPage.edit")}</button>
                      {!r.isSystem && (
                        <button onClick={() => { setMenuFor(null); setSelectedId(r.id); setModal("delete"); }} className="block w-full rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50">{t("admin.rolesPage.delete")}</button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>

        {role && data && (
          <Card className="flex flex-col">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
              <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${roleStyle(role.icon).bg}`}>
                {(() => { const S = roleStyle(role.icon); return <S.Icon className={`h-8 w-8 ${S.cls}`} />; })()}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[22px] font-bold">{roleLabel(role.code, role.name)}</h2>
                <p className="truncate text-[14.5px] text-slate-600">{role.description}</p>
              </div>
              <span className="rounded-lg bg-brand-500/10 px-3 py-1.5 text-[14px] font-medium text-brand-700">{role.isSystem ? t("admin.rolesPage.systemRole") : t("admin.rolesPage.customRole")}</span>
              {!role.isActive && <span className="rounded-lg bg-slate-200 px-3 py-1.5 text-[14px]">{t("admin.rolesPage.inactive")}</span>}
              <button onClick={() => setModal("edit")} className="flex items-center gap-2 rounded-xl px-4 py-2 font-medium ring-1 ring-slate-200 hover:bg-slate-50"><Pencil className="h-4 w-4" />{t("admin.rolesPage.edit")}</button>
              <button onClick={() => setModal("delete")} disabled={role.isSystem} title={role.isSystem ? t("admin.rolesPage.systemNoDelete") : ""}
                className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 font-medium text-red-600 ring-1 ring-red-200 hover:bg-red-100 disabled:opacity-50">
                <Trash2 className="h-4 w-4" />{t("admin.rolesPage.delete")}
              </button>
            </div>

            <div className="mt-4 flex w-fit rounded-xl bg-slate-100 p-1">
              {(["perms", "settings", "users", "log"] as Tab[]).map((k) => (
                <button key={k} onClick={() => setTab(k)} className={`px-5 py-2 text-[15.5px] font-medium ${tab === k ? "rounded-lg bg-brand-700 text-white shadow" : "text-slate-800"}`}>
                  {t(`admin.rolesPage.tabs.${k}`, { n: role.users })}
                </button>
              ))}
            </div>

            {tab === "perms" && (
              <>
                {role.locked && <p className="mt-3 flex items-center gap-2 rounded-lg bg-accent-500/10 px-3 py-2 text-[14px] text-[#9a5b00]"><Lock className="h-4 w-4" />{t("admin.rolesPage.locked")}</p>}
                <div className="mt-3 grid grid-cols-[minmax(0,1fr)_280px] gap-4">
                  <div className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                    <table className="w-full text-[14.5px]">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-4 py-2 text-left font-semibold">{t("admin.rolesPage.module")}</th>
                          {data.actions.map((a) => {
                            const A = ACTION_ICON[a];
                            return (
                              <th key={a} className="border-l border-slate-200 px-2 py-2 text-center font-semibold">
                                <A.Icon className={`mx-auto h-5 w-5 ${A.cls ?? ""}`} />
                                <span className="text-[13px]">{t(`admin.actions.${a}`)}</span>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.modules.map((m) => {
                          const M = MODULE_ICON[m];
                          return (
                            <tr key={m}>
                              <td className="px-4 py-1.5 font-medium whitespace-nowrap"><M.Icon className={`mr-2.5 inline h-5 w-5 -translate-y-0.5 ${M.cls}`} />{t(`admin.modulesFull.${m}`)}</td>
                              {data.actions.map((a) => {
                                const key = `${m}.${a}`;
                                const on = perms.has(key);
                                return (
                                  <td key={a} className="border-l border-slate-100 text-center">
                                    <button role="checkbox" aria-checked={on} aria-label={`${m} ${a}`} disabled={role.locked} onClick={() => toggle(key)}
                                      className={`inline-flex h-[22px] w-[22px] items-center justify-center rounded-md border-2 transition ${on ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"} ${role.locked ? "cursor-not-allowed" : "hover:border-brand-500"}`}>
                                      {on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
                                    </button>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="rounded-xl p-4 ring-1 ring-slate-200">
                      <h3 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><ListChecks className="h-5 w-5 text-brand-600" />{t("admin.rolesPage.quick")}</h3>
                      <ul className="space-y-2.5">
                        {data.flags.map((f) => (
                          <li key={f} className="flex items-center gap-3 text-[14.5px]">
                            <button role="switch" aria-checked={!!flags[f]} disabled={role.locked}
                              onClick={() => { setFlags({ ...flags, [f]: !flags[f] }); setDirty(true); }}
                              className={`relative h-6 w-11 shrink-0 rounded-full transition ${flags[f] ? "bg-brand-600" : "bg-slate-300"} disabled:opacity-70`}>
                              <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${flags[f] ? "left-[22px]" : "left-0.5"}`} />
                            </button>
                            {t(`admin.rolesPage.flags.${f}`)}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl p-4 ring-1 ring-slate-200">
                      <h3 className="mb-3 flex items-center gap-2 text-[16px] font-bold"><Info className="h-5 w-5 text-brand-600" />{t("admin.rolesPage.about")}</h3>
                      <dl className="space-y-1.5 text-[14px]">
                        {[
                          [t("admin.rolesPage.name"), roleLabel(role.code, role.name)],
                          [t("admin.rolesPage.type"), role.isSystem ? t("admin.rolesPage.systemRole") : t("admin.rolesPage.customRole")],
                          [t("admin.rolesPage.users"), t("admin.rolesPage.people", { n: role.users })],
                          [t("admin.rolesPage.created"), fmtDateTime(role.createdAt)],
                          [t("admin.rolesPage.updated"), fmtDateTime(role.updatedAt)],
                        ].map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt>{k}:</dt><dd className="text-right font-medium">{v}</dd></div>)}
                      </dl>
                    </div>
                  </div>
                </div>

                <div className="mt-auto flex items-center gap-3 border-t border-slate-100 pt-4">
                  <button disabled={role.locked} onClick={() => setModal("copy")} className="flex items-center gap-2 rounded-xl px-4 py-3 font-medium ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50"><Copy className="h-5 w-5 text-brand-600" />{t("admin.rolesPage.copy")}</button>
                  <button disabled={role.locked} onClick={() => setModal("reset")} className="flex items-center gap-2 rounded-xl px-4 py-3 font-medium ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50"><RotateCcw className="h-5 w-5 text-brand-600" />{t("admin.rolesPage.reset")}</button>
                  {dirty && <span className="text-[14px] text-accent-500">{t("admin.rolesPage.unsaved")}</span>}
                  <button disabled={role.locked || !dirty} onClick={save} className="ml-auto flex items-center gap-2 rounded-xl bg-brand-700 px-6 py-3 text-[16px] font-semibold text-white shadow hover:bg-brand-600 disabled:opacity-50">
                    <Check className="h-5 w-5" strokeWidth={3} />{t("admin.rolesPage.save")}
                  </button>
                </div>
              </>
            )}

            {tab === "settings" && <RoleSettings key={role.id} role={role} onSaved={() => load().then(() => showToast(t("admin.rolesPage.saved")))} onError={(c) => showToast(c === "LOCKED" ? t("admin.rolesPage.locked") : t("admin.usersPage.forbidden"))} />}
            {tab === "users" && <RoleUsers id={role.id} />}
            {tab === "log" && <RoleLog id={role.id} />}
          </Card>
        )}
      </div>

      {(modal === "new" || modal === "edit") && data && (
        <RoleForm role={modal === "edit" ? role : null} roles={data.roles} onClose={() => setModal(null)}
          onSaved={async (id) => { setModal(null); await load(); if (id) setSelectedId(id); showToast(t("admin.rolesPage.saved")); }} />
      )}
      {modal === "copy" && data && role && (
        <Modal title={t("admin.rolesPage.copyTitle")} onClose={() => setModal(null)} width="max-w-md">
          <ul className="space-y-1.5">
            {data.roles.filter((r) => r.id !== role.id).map((r) => (
              <li key={r.id}>
                <button onClick={() => { setPerms(new Set(r.permissions)); setFlags({ ...r.flags }); setDirty(true); setModal(null); showToast(t("admin.rolesPage.copied")); }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-slate-100">
                  {roleLabel(r.code, r.name)} <span className="text-sm text-slate-500">{r.permissions.length}</span>
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
      {modal === "reset" && role && (
        <Confirm text={t("admin.rolesPage.resetConfirm", { name: roleLabel(role.code, role.name) })} ok={t("admin.rolesPage.reset")}
          onClose={() => setModal(null)} onOk={() => act(() => rolesApi.reset(role.id), () => { setModal(null); showToast(t("admin.rolesPage.saved")); })} />
      )}
      {modal === "delete" && role && (
        <Confirm danger text={t("admin.rolesPage.deleteConfirm", { name: roleLabel(role.code, role.name) })} ok={t("admin.rolesPage.delete")}
          onClose={() => setModal(null)}
          onOk={() => act(() => rolesApi.remove(role.id), () => { setModal(null); setSelectedId(data?.roles[0]?.id ?? null); })} />
      )}
    </>
  );
}

function Confirm({ text, ok, onOk, onClose, danger }: { text: string; ok: string; onOk: () => void; onClose: () => void; danger?: boolean }) {
  const { t } = useTranslation();
  return (
    <Modal title={ok} onClose={onClose} width="max-w-md">
      <p>{text}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.rolesPage.form.cancel")}</button>
        <button onClick={onOk} className={`rounded-xl px-5 py-2.5 font-semibold text-white ${danger ? "bg-red-600 hover:bg-red-700" : "bg-brand-700 hover:bg-brand-600"}`}>{ok}</button>
      </div>
    </Modal>
  );
}

function RoleForm({ role, roles, onClose, onSaved }: { role: RoleInfo | null; roles: RoleInfo[]; onClose: () => void; onSaved: (id?: number) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [copyFrom, setCopyFrom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const input = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (role) { await rolesApi.update(role.id, { name, description }); onSaved(role.id); }
      else { const r = await rolesApi.create({ name, description, copyFrom: copyFrom ? Number(copyFrom) : null }); onSaved(r.id); }
    } catch (err) {
      setError(err instanceof ApiError && err.code === "NAME_TAKEN" ? t("admin.rolesPage.form.nameTaken") : t("admin.usersPage.forbidden"));
    }
  }
  return (
    <Modal title={role ? t("admin.rolesPage.form.editTitle") : t("admin.rolesPage.form.newTitle")} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-[15px]">
        <label className="block">{t("admin.rolesPage.form.name")} *<input className={input} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} autoFocus /></label>
        <label className="block">{t("admin.rolesPage.form.description")}<input className={input} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} /></label>
        {!role && (
          <label className="block">{t("admin.rolesPage.form.copyFrom")}
            <select className={input} value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
              <option value="">{t("admin.rolesPage.form.none")}</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{roleLabel(r.code, r.name)}</option>)}
            </select>
          </label>
        )}
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700 ring-1 ring-red-200">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.rolesPage.form.cancel")}</button>
          <button className="rounded-xl bg-brand-700 px-6 py-2.5 font-semibold text-white hover:bg-brand-600">{t("admin.rolesPage.form.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function RoleSettings({ role, onSaved, onError }: { role: RoleInfo; onSaved: () => void; onError: (code: string) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description);
  const [isActive, setIsActive] = useState(role.isActive);
  const input = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-500";
  return (
    <form className="mt-4 max-w-xl space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      try { await rolesApi.update(role.id, { name, description, ...(role.locked ? {} : { isActive }) }); onSaved(); }
      catch (err) { onError(err instanceof ApiError ? err.code : ""); }
    }}>
      <label className="block">{t("admin.rolesPage.form.name")}<input className={input} value={name} onChange={(e) => setName(e.target.value)} minLength={2} required /></label>
      <label className="block">{t("admin.rolesPage.form.description")}<input className={input} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="flex items-center gap-2"><input type="checkbox" disabled={role.locked} checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-5 w-5 accent-brand-600" />{t("admin.rolesPage.form.active")}</label>
      <button className="rounded-xl bg-brand-700 px-6 py-2.5 font-semibold text-white hover:bg-brand-600">{t("admin.rolesPage.form.save")}</button>
    </form>
  );
}

function RoleUsers({ id }: { id: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<Awaited<ReturnType<typeof rolesApi.users>>["items"] | null>(null);
  useEffect(() => { rolesApi.users(id).then((r) => setItems(r.items)).catch(() => setItems([])); }, [id]);
  if (items && !items.length) return <p className="py-10 text-center text-slate-500">{t("admin.rolesPage.noUsers")}</p>;
  return (
    <ul className="mt-4 grid max-h-[520px] grid-cols-2 gap-2 overflow-y-auto">
      {items?.map((u) => (
        <li key={u.id} className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-slate-200">
          <Avatar name={u.fullName} />
          <div className="min-w-0 flex-1"><b className="block truncate">{u.fullName}</b><span className="text-[13px] text-slate-600">{u.branch ?? t("admin.usersPage.card.allBranches")} · {u.phone}</span></div>
          <span className="text-[13px]">{t(`admin.userStatus.${u.status}`)}</span>
        </li>
      ))}
    </ul>
  );
}

function RoleLog({ id }: { id: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<LogItem[] | null>(null);
  useEffect(() => { rolesApi.activity(id).then((r) => setItems(r.items)).catch(() => setItems([])); }, [id]);
  if (items && !items.length) return <p className="py-10 text-center text-slate-500">{t("admin.rolesPage.noLog")}</p>;
  return (
    <ul className="mt-4 divide-y divide-slate-100">
      {items?.map((a) => (
        <li key={a.id} className="flex items-center gap-3 py-2.5 text-[14.5px]">
          <UserCog className="h-5 w-5 text-brand-600" />
          <span className="flex-1">{t(`admin.activity.${a.type}`, a.params)}</span>
          <span className="text-slate-500">{a.actor}</span>
          <span className="w-28 text-right text-slate-600">{fmtDateTime(a.at)}</span>
        </li>
      ))}
    </ul>
  );
}


