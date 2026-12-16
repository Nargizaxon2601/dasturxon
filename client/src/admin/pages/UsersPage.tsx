import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight, Building2, Calendar, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, Coins, Eye, MoreHorizontal,
  Pencil, Phone, Plus, Search, ShieldCheck, ShoppingBasket, Star, User, UserCheck, UserX, Users, UsersRound, CircleAlert, CircleUser,
} from "lucide-react";
import { adminApi, ApiError, rolesApi, usersApi, type RoleInfo, type StaffInput, type StaffUser, type UsersList, type LogItem } from "../../lib/api";
import { fmtDateTime, fmtMoney } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { StatRow } from "../components/StatRow";
import { Card } from "../components/Card";
import { Modal } from "../components/Modal";
import { RoleBadge, roleLabel } from "../components/RoleIcon";

type Tab = "list" | "roles" | "permissions" | "activity";
const STATUS_CLS = {
  active: "bg-brand-500/12 text-brand-700",
  blocked: "bg-accent-500/15 text-[#c77700]",
  inactive: "bg-red-500/10 text-red-600",
};
const DOT = { active: "bg-brand-500", blocked: "bg-accent-500", inactive: "bg-red-500" };

export default function UsersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { showToast, reload: reloadDash } = useAdmin();
  const [tab, setTab] = useState<Tab>("list");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [branch, setBranch] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [data, setData] = useState<UsersList | null>(null);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [branches, setBranches] = useState<{ id: number; name: string }[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [editing, setEditing] = useState<StaffUser | "new" | null>(null);
  const [deleting, setDeleting] = useState<StaffUser | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [log, setLog] = useState<LogItem[]>([]);
  const [detailKey, setDetailKey] = useState(0);

  const load = useCallback(async () => {
    const d = await usersApi.list({ q, role, branch, page, limit });
    setData(d);
    if (selected === null && d.items.length) setSelected(d.items.find((u) => u.role === "waiter")?.id ?? d.items[0].id);
  }, [q, role, branch, page, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const id = window.setTimeout(() => load().catch(() => undefined), 200);
    return () => window.clearTimeout(id);
  }, [load]);

  useEffect(() => {
    rolesApi.list().then((r) => setRoles(r.roles.filter((x) => x.code !== "customer"))).catch(() => undefined);
    adminApi.branches().then((r) => setBranches(r.items)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (tab === "activity") usersApi.activity().then((r) => setLog(r.items)).catch(() => undefined);
    if (tab === "roles" || tab === "permissions") navigate("/admin/roles");
  }, [tab, navigate]);

  const refresh = async () => {
    await load();
    setDetailKey((k) => k + 1);
    reloadDash().catch(() => undefined);
  };

  async function setStatus(u: StaffUser, status: StaffUser["status"]) {
    setMenuFor(null);
    try {
      await usersApi.update(u.id, { status });
      await refresh();
    } catch (e) {
      showToast(e instanceof ApiError && e.code === "PLAN_LIMIT" ? t("admin.planLimit") : e instanceof ApiError && e.code === "SELF_LOCK" ? t("admin.usersPage.selfLock") : t("admin.usersPage.forbidden"));
    }
  }

  const s = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;
  const pcs = t("admin.stats.pcs");

  return (
    <>
      <Topbar back title={t("admin.usersPage.title")} subtitle={t("admin.usersPage.subtitle")} />
      <StatRow items={[
        { label: t("admin.usersPage.stats.total"), value: `${s?.total ?? "—"} ${pcs}`, Icon: Users, tone: "green" },
        { label: t("admin.usersPage.stats.active"), value: `${s?.active ?? "—"} ${pcs}`, Icon: User, tone: "blue" },
        { label: t("admin.usersPage.stats.blocked"), value: `${s?.blocked ?? "—"} ${pcs}`, Icon: CircleAlert, tone: "orange" },
        { label: t("admin.usersPage.stats.inactive"), value: `${s?.inactive ?? "—"} ${pcs}`, Icon: UserX, tone: "red" },
        { label: t("admin.usersPage.stats.roles"), value: `${s?.roles ?? "—"} ${pcs}`, Icon: UsersRound, tone: "purple" },
        { label: t("admin.usersPage.stats.permissions"), value: `${s?.permissions ?? "—"} ${pcs}`, Icon: ShieldCheck, tone: "green" },
      ]} />

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_400px] gap-4">
        <Card>
          <div className="mb-4 flex w-fit rounded-xl bg-slate-100 p-1">
            {(["list", "roles", "permissions", "activity"] as Tab[]).map((k) => (
              <button key={k} onClick={() => setTab(k)}
                className={`px-6 py-2.5 text-[16px] font-medium ${tab === k ? "rounded-lg bg-brand-700 text-white shadow" : "text-slate-800"}`}>
                {t(`admin.usersPage.tabs.${k}`)}
              </button>
            ))}
          </div>

          {tab === "activity" ? (
            <ul className="divide-y divide-slate-100">
              {log.length === 0 && <li className="py-10 text-center text-slate-500">{t("admin.usersPage.activityEmpty")}</li>}
              {log.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2.5 text-[14.5px]">
                  <UserCheck className="h-5 w-5 text-brand-600" />
                  <span className="flex-1">{t(`admin.activity.${a.type}`, { ...a.params, roleName: a.params.role ? roleLabel(a.params.role) : "" })}</span>
                  <span className="text-slate-500">{a.actor}</span>
                  <span className="w-28 text-right text-slate-600">{fmtDateTime(a.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <label className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border border-slate-300 px-4 focus-within:border-brand-500">
                  <Search className="h-5 w-5 text-slate-700" />
                  <input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={t("admin.usersPage.search")} className="w-full bg-transparent outline-none placeholder:text-slate-500" />
                </label>
                <Select value={role} onChange={(v) => { setRole(v); setPage(1); }} options={[{ v: "all", l: t("admin.usersPage.allRoles") }, ...roles.map((r) => ({ v: r.code, l: roleLabel(r.code, r.name) }))]} />
                <Select value={branch} onChange={(v) => { setBranch(v); setPage(1); }} options={[{ v: "all", l: t("admin.usersPage.allBranches") }, ...branches.map((b) => ({ v: String(b.id), l: b.name })), { v: "none", l: t("admin.usersPage.noBranch") }]} />
                <button onClick={() => setEditing("new")} className="flex h-12 items-center gap-2 rounded-xl bg-brand-700 px-5 text-[16px] font-semibold whitespace-nowrap text-white shadow hover:bg-brand-600">
                  <Plus className="h-5 w-5" /> {t("admin.usersPage.add")}
                </button>
              </div>

              <table className="mt-4 w-full text-[14px] [&_td]:px-1.5 [&_th]:px-1.5">
                <thead>
                  <tr className="bg-slate-50 text-left font-semibold">
                    <th className="rounded-l-lg py-3">#</th>
                    <th className="py-3">{t("admin.usersPage.cols.staff")}</th>
                    <th className="py-3">{t("admin.usersPage.cols.role")}</th>
                    <th className="py-3">{t("admin.usersPage.cols.branch")}</th>
                    <th className="py-3">{t("admin.usersPage.cols.phone")}</th>
                    <th className="py-3">{t("admin.usersPage.cols.status")}</th>
                    <th className="rounded-r-lg py-3 text-center">{t("admin.usersPage.cols.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data?.items.map((u, i) => (
                    <tr key={u.id} className={selected === u.id ? "bg-brand-500/[0.04]" : ""}>
                      <td className="py-2">{(data.page - 1) * data.limit + i + 1}</td>
                      <td className="py-2">
                        <button onClick={() => setSelected(u.id)} className="flex items-center gap-3 text-left font-semibold whitespace-nowrap hover:text-brand-700">
                          <Avatar name={u.fullName} /> {u.fullName}
                        </button>
                      </td>
                      <td className="py-2"><RoleBadge icon={u.roleIcon} code={u.role} name={u.roleName} /></td>
                      <td className="py-2 whitespace-nowrap">{u.branchName ?? t("admin.usersPage.card.allBranches")}</td>
                      <td className="py-2 whitespace-nowrap">{u.phone}</td>
                      <td className="py-2">
                        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13.5px] font-medium ${STATUS_CLS[u.status]}`}>
                          <span className={`h-2 w-2 rounded-full ${DOT[u.status]}`} />{t(`admin.userStatus.${u.status}`)}
                        </span>
                      </td>
                      <td className="py-2">
                        <div className="relative flex justify-center gap-1.5">
                          <IconBtn label={t("admin.usersPage.view")} onClick={() => setSelected(u.id)}><Eye className="h-[18px] w-[18px]" /></IconBtn>
                          <IconBtn label={t("admin.usersPage.edit")} onClick={() => setEditing(u)}><Pencil className="h-[18px] w-[18px]" /></IconBtn>
                          <IconBtn label={t("admin.usersPage.more")} onClick={() => setMenuFor(menuFor === u.id ? null : u.id)}><MoreHorizontal className="h-[18px] w-[18px]" /></IconBtn>
                          {menuFor === u.id && (
                            <div className="absolute top-10 right-0 z-30 w-52 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/5" onMouseLeave={() => setMenuFor(null)}>
                              {u.status !== "active" && <MenuItem onClick={() => setStatus(u, "active")}>{t("admin.usersPage.activate")}</MenuItem>}
                              {u.status !== "blocked" && <MenuItem onClick={() => setStatus(u, "blocked")}>{t("admin.usersPage.block")}</MenuItem>}
                              {u.status !== "inactive" && <MenuItem onClick={() => setStatus(u, "inactive")}>{t("admin.usersPage.deactivate")}</MenuItem>}
                              <MenuItem danger onClick={() => { setDeleting(u); setMenuFor(null); }}>{t("admin.usersPage.delete")}</MenuItem>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {data && !data.items.length && <tr><td colSpan={7} className="py-10 text-center text-slate-500">{t("admin.usersPage.empty")}</td></tr>}
                </tbody>
              </table>

              <div className="mt-4 flex items-center gap-3">
                <span className="text-[15px]">{t("admin.usersPage.total")}: <b className="text-[17px]">{data?.total ?? 0} {pcs}</b></span>
                <div className="ml-auto">
                  <Select value={String(limit)} onChange={(v) => { setLimit(Number(v)); setPage(1); }} options={[10, 20, 50].map((n) => ({ v: String(n), l: t("admin.usersPage.perPage", { n }) }))} small />
                </div>
                <PageBtn disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft className="h-4 w-4" /></PageBtn>
                {pageList(page, pages).map((p, i) => p === 0
                  ? <span key={`e${i}`} className="px-1">…</span>
                  : <PageBtn key={p} active={p === page} onClick={() => setPage(p)}>{p}</PageBtn>)}
                <PageBtn disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight className="h-4 w-4" /></PageBtn>
              </div>
            </>
          )}
        </Card>

        <UserCard key={`${selected}-${detailKey}`} id={selected} onEdit={(u) => setEditing(u)} onPerms={() => navigate("/admin/roles")} />
      </div>

      {editing && (
        <UserForm
          user={editing === "new" ? null : editing}
          roles={roles}
          branches={branches}
          onClose={() => setEditing(null)}
          onSaved={async (id) => { setEditing(null); if (id) setSelected(id); await refresh(); showToast(t("admin.usersPage.form.saved")); }}
        />
      )}

      {deleting && (
        <Modal title={t("admin.usersPage.delete")} onClose={() => setDeleting(null)} width="max-w-md">
          <p>{t("admin.usersPage.deleteConfirm", { name: deleting.fullName })}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setDeleting(null)} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.usersPage.form.cancel")}</button>
            <button
              onClick={async () => {
                try {
                  await usersApi.remove(deleting.id);
                  if (selected === deleting.id) setSelected(null);
                  await refresh();
                } catch (e) {
                  showToast(e instanceof ApiError && e.code === "PLAN_LIMIT" ? t("admin.planLimit") : e instanceof ApiError && e.code === "SELF_LOCK" ? t("admin.usersPage.selfLock") : t("admin.usersPage.forbidden"));
                }
                setDeleting(null);
              }}
              className="rounded-xl bg-red-600 px-5 py-2.5 font-semibold text-white hover:bg-red-700"
            >
              {t("admin.usersPage.delete")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function pageList(cur: number, total: number): number[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, 2, cur - 1, cur, cur + 1, total - 1, total].filter((p) => p >= 1 && p <= total));
  const arr = [...set].sort((a, b) => a - b);
  const out: number[] = [];
  arr.forEach((p, i) => { if (i && p - arr[i - 1] > 1) out.push(0); out.push(p); });
  return out;
}

export function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "lg" }) {
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const cls = size === "lg" ? "h-[88px] w-[88px] text-3xl" : "h-10 w-10 text-sm";
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${cls}`} style={{ background: `hsl(${hue} 45% 42%)` }}>
      {initials}
    </span>
  );
}

function Select({ value, onChange, options, small }: { value: string; onChange: (v: string) => void; options: { v: string; l: string }[]; small?: boolean }) {
  const label = options.find((o) => o.v === value)?.l ?? "";
  return (
    <label className={`relative flex shrink-0 items-center rounded-xl border border-slate-300 px-3 ${small ? "h-10 w-32 text-[14px]" : "h-12 w-40"}`}>
      <span className="pointer-events-none truncate">{label}</span>
      <ChevronDown className="pointer-events-none ml-auto h-5 w-5 shrink-0" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </label>
  );
}

function PageBtn({ children, active, disabled, onClick }: { children: React.ReactNode; active?: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button disabled={disabled} onClick={onClick}
      className={`flex h-10 min-w-10 items-center justify-center rounded-lg px-2 text-[15px] ring-1 disabled:opacity-40 ${active ? "bg-brand-700 font-semibold text-white ring-brand-700" : "bg-white ring-slate-200 hover:bg-slate-50"}`}>
      {children}
    </button>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button title={label} aria-label={label} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.08)] ring-1 ring-slate-200 hover:bg-slate-50">
      {children}
    </button>
  );
}

function MenuItem({ children, onClick, danger }: { children: React.ReactNode; onClick: () => void; danger?: boolean }) {
  return <button onClick={onClick} className={`block w-full rounded-lg px-3 py-2 text-left ${danger ? "text-red-600 hover:bg-red-50" : "hover:bg-slate-100"}`}>{children}</button>;
}

/** O'ng panel: tanlangan xodim kartasi */
function UserCard({ id, onEdit, onPerms }: { id: number | null; onEdit: (u: StaffUser) => void; onPerms: () => void }) {
  const { t } = useTranslation();
  const [d, setD] = useState<Awaited<ReturnType<typeof usersApi.get>> | null>(null);
  useEffect(() => {
    if (id) usersApi.get(id).then(setD).catch(() => setD(null));
  }, [id]);

  if (!id || !d) return <Card className="flex items-center justify-center text-slate-500">{t("admin.usersPage.card.select")}</Card>;
  const u = d.user;
  const hired = u.hiredAt ? `${u.hiredAt.slice(8, 10)}.${u.hiredAt.slice(5, 7)}.${u.hiredAt.slice(0, 4)}` : "—";
  const rows: [typeof Phone, string, string][] = [
    [Phone, t("admin.usersPage.card.phone"), u.phone ?? "—"],
    [CircleUser, t("admin.usersPage.card.login"), u.username],
    [Building2, t("admin.usersPage.card.branch"), u.branchName ?? t("admin.usersPage.card.allBranches")],
    [Calendar, t("admin.usersPage.card.hired"), hired],
    [CalendarClock, t("admin.usersPage.card.schedule"), u.workStart && u.workEnd ? `${u.workStart} – ${u.workEnd}` : "—"],
    [ShieldCheck, t("admin.usersPage.card.role"), roleLabel(u.role, u.roleName)],
  ];
  const perms = d.permissions.slice(0, 4);

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[20px] font-bold">{t("admin.usersPage.card.title")}</h2>
          <button onClick={() => onEdit(u)} className="flex items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white hover:bg-brand-600">
            <Pencil className="h-4 w-4" /> {t("admin.usersPage.card.edit")}
          </button>
        </div>
        <div className="flex items-center gap-4 rounded-xl bg-slate-50 p-3">
          <Avatar name={u.fullName} size="lg" />
          <div className="flex-1">
            <div className="text-[21px] font-bold">{u.fullName}</div>
            <div className="text-slate-600">{roleLabel(u.role, u.roleName)}</div>
          </div>
          <span className={`inline-flex items-center gap-1.5 self-start rounded-lg px-2.5 py-1 text-[13px] font-medium ${STATUS_CLS[u.status]}`}>
            <span className={`h-2 w-2 rounded-full ${DOT[u.status]}`} />{t(`admin.userStatus.${u.status}`)}
          </span>
        </div>
        <dl className="mt-3 space-y-2 text-[15px]">
          {rows.map(([Icon, k, v]) => (
            <div key={k} className="flex items-center gap-3">
              <Icon className="h-5 w-5 text-slate-500" /><dt className="flex-1">{k}:</dt><dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="mb-2 flex items-center">
            <b className="text-[17px]">{t("admin.usersPage.card.perms")}</b>&nbsp;<span className="text-slate-600">{t("admin.usersPage.card.permsSub")}</span>
            <button onClick={onPerms} className="ml-auto flex items-center gap-1 text-[14px] font-medium text-brand-700 hover:underline">{t("admin.usersPage.card.fullList")} <ArrowRight className="h-4 w-4" /></button>
          </div>
          {perms.length === 0 && <p className="text-slate-500">{t("admin.usersPage.card.noPerms")}</p>}
          <ul className="space-y-1.5">
            {perms.map((p) => (
              <li key={`${p.module}.${p.action}`} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-brand-600 text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>
                {t(`admin.modulesFull.${p.module}`)}: {t(`admin.actions.${p.action}`).toLowerCase()}
              </li>
            ))}
          </ul>
        </div>
      </Card>
      <Card>
        <h3 className="mb-3 text-[17px]"><b>{t("admin.usersPage.card.stats")}</b> {t("admin.usersPage.card.statsSub")}</h3>
        <div className="grid grid-cols-[1fr_1.3fr_0.9fr] gap-3">
          <div className="rounded-xl bg-brand-500/10 p-3">
            <ShoppingBasket className="h-7 w-7 text-brand-600" />
            <div className="mt-1 text-[13.5px] leading-tight">{t("admin.usersPage.card.orders")}</div>
            <div className="text-[20px] font-bold">{d.stats30.orders} {t("admin.stats.pcs")}</div>
          </div>
          <div className="rounded-xl bg-sky-500/10 p-3">
            <Coins className="h-7 w-7 text-sky-600" />
            <div className="mt-1 text-[13.5px] leading-tight">{t("admin.usersPage.card.sales")}</div>
            <div className="text-[16px] leading-tight font-bold">{fmtMoney(d.stats30.sales)}</div>
          </div>
          <div className="rounded-xl bg-violet-500/10 p-3">
            <Star className="h-7 w-7 text-violet-600" />
            <div className="mt-1 text-[13.5px] leading-tight">{t("admin.usersPage.card.rating")}</div>
            <div className="text-[20px] font-bold">{d.stats30.rating ? `${d.stats30.rating} / 5` : "—"}</div>
          </div>
        </div>
      </Card>
    </div>
  );
}

function UserForm({ user, roles, branches, onClose, onSaved }: {
  user: StaffUser | null; roles: RoleInfo[]; branches: { id: number; name: string }[];
  onClose: () => void; onSaved: (id?: number) => void;
}) {
  const { t } = useTranslation();
  const [f, setF] = useState({
    fullName: user?.fullName ?? "", username: user?.username ?? "", phone: user?.phone ?? "", email: user?.email ?? "",
    role: user?.role ?? "waiter", branchId: user?.branchId ? String(user.branchId) : "", status: user?.status ?? "active",
    hiredAt: user?.hiredAt ?? "", workStart: user?.workStart ?? "", workEnd: user?.workEnd ?? "", password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.fullName.trim().length < 3 || !/^[a-z0-9_.]{3,}$/i.test(f.username) || (!user && f.password.length < 6) || (f.password && f.password.length < 6)) {
      setError(t("admin.usersPage.form.invalid"));
      return;
    }
    const body: StaffInput = {
      fullName: f.fullName, username: f.username, phone: f.phone || null, email: f.email || null, role: f.role,
      branchId: f.branchId ? Number(f.branchId) : null, status: f.status as StaffInput["status"],
      hiredAt: f.hiredAt || null, workStart: f.workStart || null, workEnd: f.workEnd || null,
      ...(f.password ? { password: f.password } : {}),
    };
    setSaving(true);
    try {
      if (user) { await usersApi.update(user.id, body); onSaved(user.id); }
      else { const r = await usersApi.create(body); onSaved(r.id); }
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "";
      setError(code === "PLAN_LIMIT" ? t("admin.planLimit") : code.startsWith("PASSWORD_") ? t(`admin.passwordErrors.${code}`) : code === "USERNAME_TAKEN" ? t("admin.usersPage.form.usernameTaken") : code === "SELF_LOCK" ? t("admin.usersPage.selfLock") : code === "FORBIDDEN" ? t("admin.usersPage.forbidden") : t("admin.usersPage.form.invalid"));
    } finally {
      setSaving(false);
    }
  }

  const input = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";
  return (
    <Modal title={user ? t("admin.usersPage.form.editTitle") : t("admin.usersPage.form.newTitle")} onClose={onClose} width="max-w-2xl">
      <form onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
        <label>{t("admin.usersPage.form.fullName")} *<input className={input} value={f.fullName} onChange={set("fullName")} autoFocus /></label>
        <label>{t("admin.usersPage.form.username")} *<input className={input} value={f.username} onChange={set("username")} autoComplete="off" /></label>
        <label>{t("admin.usersPage.form.phone")}<input className={input} value={f.phone} onChange={set("phone")} placeholder="+998" /></label>
        <label>{t("admin.usersPage.form.email")}<input className={input} value={f.email} onChange={set("email")} type="email" /></label>
        <label>{t("admin.usersPage.form.role")} *
          <select className={input} value={f.role} onChange={set("role")}>
            {roles.map((r) => <option key={r.code} value={r.code}>{roleLabel(r.code, r.name)}</option>)}
          </select>
        </label>
        <label>{t("admin.usersPage.form.branch")}
          <select className={input} value={f.branchId} onChange={set("branchId")}>
            <option value="">{t("admin.usersPage.card.allBranches")}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>{t("admin.usersPage.form.hired")}<input className={input} type="date" value={f.hiredAt} onChange={set("hiredAt")} /></label>
        <div className="flex gap-2">
          <label className="flex-1">{t("admin.usersPage.form.workStart")}<input className={input} type="time" value={f.workStart} onChange={set("workStart")} /></label>
          <label className="flex-1">{t("admin.usersPage.form.workEnd")}<input className={input} type="time" value={f.workEnd} onChange={set("workEnd")} /></label>
        </div>
        <label>{t("admin.usersPage.form.status")}
          <select className={input} value={f.status} onChange={set("status")}>
            {(["active", "blocked", "inactive"] as const).map((s) => <option key={s} value={s}>{t(`admin.userStatus.${s}`)}</option>)}
          </select>
        </label>
        <label>{user ? t("admin.usersPage.form.passwordNew") : `${t("admin.usersPage.form.password")} *`}
          <input className={input} type="password" value={f.password} onChange={set("password")} autoComplete="new-password" />
        </label>
        {error && <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-red-700 ring-1 ring-red-200">{error}</p>}
        <div className="col-span-2 mt-2 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.usersPage.form.cancel")}</button>
          <button disabled={saving} className="rounded-xl bg-brand-700 px-6 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-60">{t("admin.usersPage.form.save")}</button>
        </div>
      </form>
    </Modal>
  );
}
