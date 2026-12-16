import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BarChart3, ChevronDown, ExternalLink, MapPin, MoreHorizontal, Pencil, Plus, RefreshCw, Search, Store,
  Users, FileText, Settings2,
} from "lucide-react";
import { adminApi, ApiError, type Branch, type BranchInput } from "../../lib/api";
import { fmtMoney, fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { StatCards } from "../components/StatCards";
import { Card, CardTitle } from "../components/Card";
import { Donut } from "../components/Donut";
import { BranchMap } from "../components/BranchMap";
import { Modal } from "../components/Modal";

const DONUT_COLORS = ["#22a447", "#f5a01a", "#1f7ae0", "#8b4fd8", "#e11d48"];
type Tab = "list" | "stats" | "compare" | "plan";

export default function BranchesPage() {
  const { t } = useTranslation();
  const { reload, showToast, setBranch } = useAdmin();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [tab, setTab] = useState<Tab>("list");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [items, setItems] = useState<Branch[]>([]);
  const [all, setAll] = useState<Branch[]>([]);
  const [editing, setEditing] = useState<Branch | "new" | null>(params.get("new") ? "new" : null);
  const [deleting, setDeleting] = useState<Branch | null>(null);
  const [menuFor, setMenuFor] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [filtered, everything] = await Promise.all([adminApi.branches(q, status), adminApi.branches()]);
    setItems(filtered.items);
    setAll(everything.items);
  }, [q, status]);

  useEffect(() => {
    const id = window.setTimeout(() => load().catch(() => undefined), 200);
    return () => window.clearTimeout(id);
  }, [load]);

  const refreshAll = async () => {
    await Promise.all([load(), reload()]);
  };

  const total = all.reduce((a, b) => a + b.revenueToday, 0);
  const active = all.filter((b) => b.isActive);

  async function toggleActive(b: Branch) {
    setMenuFor(null);
    try {
      await adminApi.updateBranch(b.id, { is_active: !b.isActive });
    } catch (e) {
      showToast(e instanceof ApiError && e.code === "PLAN_LIMIT" ? t("admin.planLimit") : t("admin.common.error"));
      return;
    }
    await refreshAll();
  }

  const quick = [
    { key: "settings", Icon: Store, cls: "text-brand-600" },
    { key: "syncMenu", Icon: FileText, cls: "text-violet-600" },
    { key: "staff", Icon: Users, cls: "text-accent-500" },
    { key: "reports", Icon: BarChart3, cls: "text-sky-600" },
    { key: "refresh", Icon: RefreshCw, cls: "text-brand-500" },
  ];

  const mapsUrl = active.length
    ? `https://www.openstreetmap.org/?mlat=${active[0].lat}&mlon=${active[0].lng}#map=6/${active[0].lat}/${active[0].lng}`
    : "https://www.openstreetmap.org";

  return (
    <>
      <Topbar back title={t("admin.branchesPage.title")} subtitle={t("admin.branchesPage.subtitle")} />
      <StatCards branchesLabel="branchesTotal" />

      <div className="mt-4 grid grid-cols-[1.95fr_1fr] gap-4">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="mb-4 flex w-fit rounded-xl bg-slate-100 p-1">
              {(["list", "stats", "compare", "plan"] as Tab[]).map((k, i) => (
                <button key={k} onClick={() => setTab(k)}
                  className={`px-6 py-2.5 text-[16px] font-medium ${tab === k ? "rounded-lg bg-brand-700 text-white shadow" : "text-slate-800"} ${i > 0 && tab !== k && tab !== (["list", "stats", "compare", "plan"] as Tab[])[i - 1] ? "border-l border-slate-300" : ""}`}>
                  {t(`admin.branchesPage.tabs.${k}`)}
                </button>
              ))}
            </div>

            {tab !== "list" ? (
              <div className="flex h-64 items-center justify-center text-slate-500">{t("admin.soon")}</div>
            ) : (
              <>
                <div className="flex items-center gap-4">
                  <label className="flex h-12 w-[400px] items-center gap-3 rounded-xl border border-slate-300 px-4 focus-within:border-brand-500">
                    <Search className="h-5 w-5 text-slate-700" />
                    <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("admin.branchesPage.search")} className="w-full bg-transparent outline-none placeholder:text-slate-500" />
                  </label>
                  <label className="relative flex h-12 w-[200px] items-center rounded-xl border border-slate-300 px-4">
                    <span className="pointer-events-none whitespace-nowrap">{t("admin.branchesPage.statusFilter")}: {t(`admin.branchesPage.${status}`)}</span>
                    <ChevronDown className="pointer-events-none ml-auto h-5 w-5" />
                    <select value={status} onChange={(e) => setStatus(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={t("admin.branchesPage.statusFilter")}>
                      <option value="all">{t("admin.branchesPage.all")}</option>
                      <option value="active">{t("admin.branchesPage.active")}</option>
                      <option value="inactive">{t("admin.branchesPage.inactive")}</option>
                    </select>
                  </label>
                  <button onClick={() => setEditing("new")} className="ml-auto flex h-12 items-center gap-2 rounded-xl bg-brand-700 px-5 text-[17px] font-semibold text-white shadow hover:bg-brand-600">
                    <Plus className="h-5 w-5" /> {t("admin.branchesPage.add")}
                  </button>
                </div>

                <table className="mt-4 w-full text-[14.5px] [&_td]:px-2 [&_th]:px-2">
                  <thead>
                    <tr className="bg-slate-50 text-left font-semibold">
                      <th className="rounded-l-lg px-3 py-3">#</th>
                      <th className="px-3 py-3">{t("admin.branchesPage.cols.name")}</th>
                      <th className="px-3 py-3">{t("admin.branchesPage.cols.address")}</th>
                      <th className="px-3 py-3">{t("admin.branchesPage.cols.staff")}</th>
                      <th className="px-3 py-3 whitespace-nowrap">{t("admin.branchesPage.cols.revenue")}</th>
                      <th className="px-3 py-3">{t("admin.branchesPage.cols.status")}</th>
                      <th className="rounded-r-lg px-3 py-3 text-center">{t("admin.branchesPage.cols.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((b, i) => (
                      <tr key={b.id}>
                        <td className="px-3 py-3">{i + 1}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-3">
                            {b.image ? (
                              <img src={b.image} alt="" className="h-14 w-[66px] shrink-0 rounded-lg object-cover" />
                            ) : (
                              <span className="flex h-14 w-[70px] items-center justify-center rounded-lg bg-slate-100"><Store className="h-7 w-7 text-slate-400" /></span>
                            )}
                            <div>
                              <div className="font-semibold whitespace-nowrap">{b.name}</div>
                              {b.isMain && <div className="text-[14px] text-slate-600">{t("admin.branchesPage.main")}</div>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex min-w-[170px] items-start gap-2 text-[14px] leading-snug">
                            <MapPin className="mt-0.5 h-5 w-5 shrink-0 fill-brand-600 text-white" />
                            <span>
                              {t("admin.branchesPage.city", { city: b.city })},{b.district ? <><br />{b.district},</> : null}
                              <br />{b.address}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span className="flex items-center gap-2"><Users className="h-5 w-5 text-brand-600" />{t("admin.branchesPage.people", { n: b.staff })}</span>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">{fmtMoney(b.revenueToday)}</td>
                        <td className="px-3 py-3">
                          <span className={`rounded-full px-4 py-1.5 text-[14px] font-medium ${b.isActive ? "bg-brand-500/12 text-brand-700" : "bg-slate-200 text-slate-600"}`}>
                            {b.isActive ? t("admin.branchesPage.active") : t("admin.branchesPage.inactive")}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="relative flex justify-center gap-1.5">
                            <IconBtn label={t("admin.branchesPage.showStats")} onClick={() => { setBranch(String(b.id)); navigate("/admin"); }}><BarChart3 className="h-5 w-5 text-brand-600" /></IconBtn>
                            <IconBtn label={t("admin.branchesPage.edit")} onClick={() => setEditing(b)}><Pencil className="h-5 w-5" /></IconBtn>
                            <IconBtn label={t("admin.branchesPage.more")} onClick={() => setMenuFor(menuFor === b.id ? null : b.id)}><MoreHorizontal className="h-5 w-5" /></IconBtn>
                            {menuFor === b.id && (
                              <div className="absolute top-11 right-0 z-30 w-48 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-black/5" onMouseLeave={() => setMenuFor(null)}>
                                <button onClick={() => toggleActive(b)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100">
                                  {b.isActive ? t("admin.branchesPage.deactivate") : t("admin.branchesPage.activate")}
                                </button>
                                <button onClick={() => { setDeleting(b); setMenuFor(null); }} className="block w-full rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50">
                                  {t("admin.branchesPage.delete")}
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!items.length && (
                      <tr><td colSpan={7} className="py-10 text-center text-slate-500">{t("admin.branchesPage.empty")}</td></tr>
                    )}
                  </tbody>
                </table>
              </>
            )}
          </Card>

          <Card>
            <CardTitle>{t("admin.quick.title")}</CardTitle>
            <div className="grid grid-cols-5 gap-3">
              {quick.map((x) => (
                <button key={x.key}
                  onClick={async () => {
                    if (x.key === "refresh") { await refreshAll(); showToast(t("admin.branchesPage.refreshed")); }
                    else showToast(t("admin.soonAction"));
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl bg-white px-2 py-4 text-[16px] font-medium shadow-[0_2px_10px_rgba(0,0,0,0.06)] ring-1 ring-slate-200/70 transition hover:-translate-y-0.5">
                  <x.Icon className={`h-9 w-9 ${x.cls}`} strokeWidth={2} />
                  {t(`admin.branchesPage.quick.${x.key}`)}
                </button>
              ))}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardTitle extra={t("admin.status.today")}>{t("admin.branchRevenue")}</CardTitle>
            <div className="flex items-center gap-4 py-2">
              <Donut size={176} thickness={26} segments={all.map((b, i) => ({ value: b.revenueToday, color: DONUT_COLORS[i % DONUT_COLORS.length] }))}>
                <span className="text-[20px] leading-tight font-bold">{fmtNum(total)}</span>
                <span className="text-[18px] font-semibold">{t("admin.currency")}</span>
              </Donut>
              <ul className="flex-1 space-y-4">
                {all.map((b, i) => (
                  <li key={b.id} className="flex gap-3">
                    <span className="mt-1 h-4 w-4 shrink-0 rounded-full" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                    <div className="flex-1 leading-snug">
                      <div className="font-medium">{b.name}</div>
                      <div className="flex justify-between gap-2 whitespace-nowrap"><span>{fmtMoney(b.revenueToday)}</span><span>({total ? Math.round((b.revenueToday / total) * 100) : 0}%)</span></div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </Card>

          <Card className="flex flex-1 flex-col">
            <CardTitle right={<a href={mapsUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[15px] font-medium text-brand-700 hover:underline">{t("admin.branchesPage.openMap")} <ExternalLink className="h-4 w-4" /></a>}>
              {t("admin.branchesPage.location")}
            </CardTitle>
            <div className="flex-1"><BranchMap branches={active} /></div>
          </Card>
        </div>
      </div>

      {editing && (
        <BranchForm
          branch={editing === "new" ? null : editing}
          onClose={() => { setEditing(null); if (params.get("new")) setParams({}); }}
          onSaved={async () => { setEditing(null); if (params.get("new")) setParams({}); await refreshAll(); showToast(t("admin.branchesPage.form.saved")); }}
        />
      )}

      {deleting && (
        <Modal title={t("admin.branchesPage.delete")} onClose={() => setDeleting(null)} width="max-w-md">
          <p>{t("admin.branchesPage.deleteConfirm", { name: deleting.name })}</p>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setDeleting(null)} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.branchesPage.form.cancel")}</button>
            <button
              onClick={async () => {
                try {
                  await adminApi.deleteBranch(deleting.id);
                  await refreshAll();
                } catch (e) {
                  if (e instanceof ApiError && e.code === "HAS_ORDERS") showToast(t("admin.branchesPage.hasOrders"));
                }
                setDeleting(null);
              }}
              className="rounded-xl bg-red-600 px-5 py-2.5 font-semibold text-white hover:bg-red-700"
            >
              {t("admin.branchesPage.delete")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button title={label} aria-label={label} onClick={onClick} className="flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-[0_1px_6px_rgba(0,0,0,0.08)] ring-1 ring-slate-200 hover:bg-slate-50">
      {children}
    </button>
  );
}

/** Rasmni brauzerda kichraytirib data URL qiladi (serverga yuborish uchun) */
function resizeImage(file: File, max = 480): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function BranchForm({ branch, onClose, onSaved }: { branch: Branch | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement>(null);
  const [f, setF] = useState({
    name: branch?.name ?? "", city: branch?.city ?? "", district: branch?.district ?? "", address: branch?.address ?? "",
    phone: branch?.phone ?? "", lat: branch?.lat?.toString() ?? "", lng: branch?.lng?.toString() ?? "",
    is_main: branch?.isMain ?? false, is_active: branch?.isActive ?? true,
  });
  const [imageData, setImageData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.name.trim().length < 2 || f.city.trim().length < 2 || f.address.trim().length < 2) {
      setError(t("admin.branchesPage.form.invalid"));
      return;
    }
    const body: BranchInput = {
      name: f.name, city: f.city, district: f.district || null, address: f.address, phone: f.phone || null,
      lat: f.lat ? Number(f.lat) : null, lng: f.lng ? Number(f.lng) : null, is_main: f.is_main, is_active: f.is_active,
      ...(imageData ? { imageData } : {}),
    };
    setSaving(true);
    try {
      if (branch) await adminApi.updateBranch(branch.id, body);
      else await adminApi.createBranch(body);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.code === "PLAN_LIMIT" ? t("admin.planLimit") : err instanceof ApiError && err.code === "NAME_TAKEN" ? t("admin.branchesPage.form.nameTaken") : t("admin.branchesPage.form.invalid"));
    } finally {
      setSaving(false);
    }
  }

  const input = "mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";
  const preview = imageData ?? branch?.image ?? null;

  return (
    <Modal title={branch ? t("admin.branchesPage.form.editTitle") : t("admin.branchesPage.form.newTitle")} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-3 text-[15px]">
        <label className="col-span-2">{t("admin.branchesPage.form.name")} *<input className={input} value={f.name} onChange={set("name")} autoFocus /></label>
        <label>{t("admin.branchesPage.form.city")} *<input className={input} value={f.city} onChange={set("city")} /></label>
        <label>{t("admin.branchesPage.form.district")}<input className={input} value={f.district} onChange={set("district")} /></label>
        <label className="col-span-2">{t("admin.branchesPage.form.address")} *<input className={input} value={f.address} onChange={set("address")} /></label>
        <label>{t("admin.branchesPage.form.phone")}<input className={input} value={f.phone} onChange={set("phone")} placeholder="+998" /></label>
        <div className="flex items-end gap-2">
          <label className="flex-1">{t("admin.branchesPage.form.lat")}<input className={input} value={f.lat} onChange={set("lat")} inputMode="decimal" /></label>
          <label className="flex-1">{t("admin.branchesPage.form.lng")}<input className={input} value={f.lng} onChange={set("lng")} inputMode="decimal" /></label>
        </div>
        <div className="col-span-2 flex items-center gap-4">
          {preview ? <img src={preview} alt="" className="h-16 w-20 rounded-lg object-cover" /> : <span className="flex h-16 w-20 items-center justify-center rounded-lg bg-slate-100"><Store className="h-7 w-7 text-slate-400" /></span>}
          <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 hover:bg-slate-50">
            <Settings2 className="h-4 w-4" /> {t("admin.branchesPage.form.chooseImage")}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
            onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImageData(await resizeImage(file)); }} />
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_main} onChange={set("is_main")} className="h-5 w-5 accent-brand-600" />{t("admin.branchesPage.form.isMain")}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.is_active} onChange={set("is_active")} className="h-5 w-5 accent-brand-600" />{t("admin.branchesPage.form.isActive")}</label>
        {error && <p className="col-span-2 rounded-lg bg-red-50 px-3 py-2 text-red-700 ring-1 ring-red-200">{error}</p>}
        <div className="col-span-2 mt-2 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-2.5 font-medium hover:bg-slate-100">{t("admin.branchesPage.form.cancel")}</button>
          <button disabled={saving} className="rounded-xl bg-brand-700 px-6 py-2.5 font-semibold text-white hover:bg-brand-600 disabled:opacity-60">{t("admin.branchesPage.form.save")}</button>
        </div>
      </form>
    </Modal>
  );
}
