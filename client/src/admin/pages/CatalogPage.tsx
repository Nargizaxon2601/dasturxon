import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import {
  BarChart3, BookOpen, Cake, ChefHat, ChevronLeft, ChevronRight, Clock, Coffee, Copy, Croissant, Droplet, Egg, Eye, Flame, Hash, LayoutGrid, Layers,
  List, MoreHorizontal, Pencil, Percent, Pizza, Plus, Salad, Search, Soup, Trash2, Upload, Utensils, Baby, Beef, Check, Scale, FileText, X,
} from "lucide-react";
import { ApiError, catalogApi, type CatalogData, type CatalogRefs, type Category, type Dish, type DishInput } from "../../lib/api";
import { fmtNum } from "../../lib/format";
import { useAdmin } from "../AdminContext";
import { Topbar } from "../components/Topbar";
import { Card, IconTile } from "../components/Card";
import { GhostButton, Pill, PrimaryButton, Select, Switch, inputCls, th, td } from "../components/Controls";
import { Modal } from "../components/Modal";

const TABS = ["dishes", "categories", "recipes", "combos", "promos", "modifiers", "preview"] as const;
const CAT_ICONS: Record<string, typeof Utensils> = { utensils: Utensils, beef: Beef, salad: Salad, dumpling: ChefHat, croissant: Croissant, cup: Coffee, soup: Soup, cake: Cake, egg: Egg, baby: Baby, pizza: Pizza, droplet: Droplet };
const CAT_COLORS: Record<string, string> = { orange: "bg-accent-500/15 text-amber-700", red: "bg-red-500/10 text-red-600", green: "bg-brand-500/12 text-brand-700", purple: "bg-violet-500/12 text-violet-700", blue: "bg-sky-500/12 text-sky-700" };
const money = (n: number) => `${fmtNum(n)} so‘m`;
const qtyFmt = (q: number) => q.toLocaleString("ru-RU", { minimumFractionDigits: q < 1 ? 3 : 0, maximumFractionDigits: 3 });

function CatBadge({ icon, color, name }: { icon: string; color: string; name: string }) {
  const Icon = CAT_ICONS[icon] ?? Utensils;
  return <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] whitespace-nowrap ${CAT_COLORS[color] ?? CAT_COLORS.orange}`}><Icon className="h-4 w-4" />{name}</span>;
}
function DishImg({ src, className = "h-11 w-16" }: { src: string | null; className?: string }) {
  return src ? <img src={src} alt="" className={`${className} rounded-lg object-cover`} /> : <span className={`${className} flex items-center justify-center rounded-lg bg-slate-100 text-slate-400`}><Utensils className="h-5 w-5" /></span>;
}

type Draft = DishInput & { id: number | null; image: string | null; recipeView: { productId: number; qty: number }[] };
const emptyDraft = (cat: number, branches: number[]): Draft => ({
  id: null, code: "", name: "", subtitle: null, categoryId: cat, price: 0, unit: "1 porsiya", prepMinutes: 15, calories: null, description: null,
  isActive: true, available: true, delivery: true, dineIn: true, mobile: true, tempDisabled: false, seasonal: false,
  recipe: [], recipeView: [], modifiers: [], branches, image: null,
});

export default function CatalogPage({ initialTab = "dishes", title, icon }: { initialTab?: (typeof TABS)[number]; title?: string; icon?: ReactNode } = {}) {
  const { t } = useTranslation();
  const { showToast, branch, data: dash } = useAdmin();
  const k = "admin.catalogPage";
  const [tab, setTab] = useState<(typeof TABS)[number]>(initialTab);
  const [data, setData] = useState<CatalogData | null>(null);
  const [refs, setRefs] = useState<CatalogRefs | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("all");
  const [view, setView] = useState<"table" | "grid">("table");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cardTab, setCardTab] = useState<"info" | "recipe" | "modifiers" | "branches">("info");
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [form, setForm] = useState<null | { kind: "categories" | "modifiers" | "combos" | "promos"; id: number | null; v: Record<string, unknown> }>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fail = useCallback((e: unknown) => {
    const code = e instanceof ApiError ? e.code : "";
    showToast(code === "FORBIDDEN" ? t("admin.common.forbidden") : code === "CODE_TAKEN" ? t(`${k}.card.codeTaken`) : code === "HAS_DISHES" ? t(`${k}.cat.hasDishes`) : code === "NAME_TAKEN" ? t(`${k}.cat.taken`) : code === "VALIDATION" ? t(`${k}.card.invalid`) : t("admin.common.error"));
  }, [showToast, t]);

  const load = useCallback(async () => {
    const [d, r] = await Promise.all([catalogApi.list({ q, category: cat, status, branch }), catalogApi.refs()]);
    setData(d);
    setRefs(r);
    return d;
  }, [q, cat, status, branch]);

  const openDish = useCallback(async (id: number) => {
    const d = await catalogApi.dish(id);
    const { dish } = d;
    setDraft({
      id: dish.id, code: dish.code, name: dish.name, subtitle: dish.subtitle, categoryId: dish.categoryId, price: dish.price, unit: dish.unit,
      prepMinutes: dish.prepMinutes, calories: dish.calories, description: dish.description, isActive: dish.isActive, available: dish.available,
      delivery: dish.delivery, dineIn: dish.dineIn, mobile: dish.mobile, tempDisabled: dish.tempDisabled, seasonal: dish.seasonal,
      recipe: d.recipe.map((r) => ({ productId: r.productId, qty: r.qty })), recipeView: d.recipe.map((r) => ({ productId: r.productId, qty: r.qty })),
      modifiers: d.modifiers, branches: d.branches, image: dish.image,
    });
    setEditing(false);
  }, []);

  useEffect(() => {
    const h = setTimeout(() => load().then((d) => { if (!draft && d.dishes[0]) openDish(d.dishes[0].id); }).catch(() => undefined), q ? 300 : 0);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);
  useEffect(() => setPage(1), [q, cat, status, limit, branch]);

  const dishes = data?.dishes ?? [];
  const pages = Math.max(1, Math.ceil(dishes.length / limit));
  const shown = dishes.slice((page - 1) * limit, page * limit);
  const products = useMemo(() => new Map((refs?.products ?? []).map((p) => [p.id, p])), [refs]);
  const draftCost = draft ? draft.recipe.reduce((a, r) => a + r.qty * (products.get(r.productId)?.cost ?? 0), 0) : 0;
  const draftMargin = draft && draft.price > 0 ? Math.round(((draft.price - draftCost) / draft.price) * 100) : 0;
  const s = data?.stats;
  const upd = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const saveDish = async () => {
    if (!draft) return;
    try {
      const { id, image: _i, recipeView: _r, ...body } = draft;
      const r = await catalogApi.saveDish(id, body);
      showToast(t(`${k}.card.saved`));
      await load();
      await openDish(r.id);
    } catch (e) {
      fail(e);
    }
  };
  const copyDish = async () => {
    if (!draft?.id) return;
    try {
      const r = await catalogApi.copyDish(draft.id);
      showToast(t(`${k}.card.copied`));
      await load();
      await openDish(r.id);
    } catch (e) {
      fail(e);
    }
  };
  const deleteDish = async () => {
    setConfirmDel(false);
    if (!draft?.id) return;
    try {
      await catalogApi.deleteDish(draft.id);
      showToast(t(`${k}.card.deleted`));
      setDraft(null);
      const d = await load();
      if (d.dishes[0]) openDish(d.dishes[0].id);
    } catch (e) {
      fail(e);
    }
  };
  const quickToggle = async (d: Dish) => {
    setMenuFor(null);
    try {
      const det = await catalogApi.dish(d.id);
      await catalogApi.saveDish(d.id, { ...det.dish, recipe: det.recipe.map((r) => ({ productId: r.productId, qty: r.qty })), modifiers: det.modifiers, branches: det.branches, available: !d.available });
      await load();
      if (draft?.id === d.id) openDish(d.id);
    } catch (e) {
      fail(e);
    }
  };
  const onImage = (f: File | undefined) => {
    if (!f) return;
    const fr = new FileReader();
    fr.onload = () => upd({ imageData: String(fr.result), image: String(fr.result) });
    fr.readAsDataURL(f);
  };
  const saveForm = async () => {
    if (!form) return;
    try {
      await catalogApi.save(form.kind, form.id, form.v);
      setForm(null);
      showToast(t("admin.common.saved"));
      await load();
    } catch (e) {
      fail(e);
    }
  };
  const removeItem = async (kind: "categories" | "modifiers" | "combos" | "promos", id: number) => {
    try {
      await catalogApi.remove(kind, id);
      showToast(t("admin.common.saved"));
      await load();
    } catch (e) {
      fail(e);
    }
  };

  const statCards = [
    { key: "dishes", Icon: Utensils, tone: "green" as const }, { key: "categories", Icon: LayoutGrid, tone: "blue" as const }, { key: "recipes", Icon: ChefHat, tone: "orange" as const },
    { key: "combos", Icon: Layers, tone: "green" as const }, { key: "promos", Icon: Percent, tone: "red" as const }, { key: "active", Icon: Eye, tone: "blue" as const },
  ];
  const statusPill = (d: Dish) => !d.isActive ? <Pill tone="slate">{t(`${k}.inactive`)}</Pill> : !d.available || d.tempDisabled ? <Pill tone="red" dot>{t(`${k}.unavailable`)}</Pill> : <Pill tone="green" dot>{t(`${k}.active`)}</Pill>;
  const today = new Date().toISOString().slice(0, 10);

  const dishCard = draft ? (
    <Card className="sticky top-4">
      <div className="flex gap-3">
        <button onClick={() => editing && fileRef.current?.click()} className="relative shrink-0">
          <DishImg src={draft.image} className="h-32 w-44" />
          {editing && <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/40 text-white"><Upload className="h-6 w-6" /></span>}
        </button>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => onImage(e.target.files?.[0])} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            {editing ? <input className={`${inputCls} text-[18px] font-bold`} placeholder={t(`${k}.card.name`)} value={draft.name} onChange={(e) => upd({ name: e.target.value })} />
              : <h2 className="flex-1 truncate text-[24px] font-bold">{draft.name}</h2>}
            <button onClick={() => setEditing(!editing)} className={`rounded-lg border p-2 ${editing ? "border-brand-600 bg-brand-500/10" : "border-slate-200"}`} aria-label={t("admin.common.edit")}><Pencil className="h-4 w-4" /></button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            {editing ? (
              <Select className="flex-1" value={draft.categoryId} onChange={(e) => upd({ categoryId: Number(e.target.value) })}>
                {data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            ) : (() => { const c = data?.categories.find((x) => x.id === draft.categoryId); return c ? <CatBadge icon={c.icon} color={c.color} name={c.name} /> : null; })()}
            <span className="ml-auto flex items-center gap-2 text-[15px]"><Switch on={draft.isActive} onChange={(v) => upd({ isActive: v })} label={t(`${k}.isActive`)} />{t(`${k}.isActive`)}</span>
          </div>
          <div className="mt-2 grid grid-cols-3 overflow-hidden rounded-xl ring-1 ring-slate-200">
            <div className="p-2"><div className="text-[12.5px] text-slate-600">{t(`${k}.card.price`)}</div>
              {editing ? <input type="number" min={0} className="w-full text-[17px] font-bold outline-none" value={draft.price} onChange={(e) => upd({ price: Math.max(0, Number(e.target.value)) })} /> : <div className="text-[18px] font-bold whitespace-nowrap">{money(draft.price)}</div>}
            </div>
            <div className="border-l border-slate-200 p-2"><div className="text-[12.5px] text-slate-600">{t(`${k}.card.cost`)}</div><div className="text-[17px] font-semibold whitespace-nowrap">{money(Math.round(draftCost))}</div></div>
            <div className="border-l border-slate-200 bg-brand-500/8 p-2"><div className="text-[12.5px] text-slate-600">{t(`${k}.card.margin`)}</div><div className={`text-[18px] font-bold ${draftMargin < 30 ? "text-red-600" : "text-brand-600"}`}>{draftMargin}%</div></div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex rounded-xl bg-slate-50 p-1">
        {(["info", "recipe", "modifiers", "branches"] as const).map((x) => (
          <button key={x} onClick={() => setCardTab(x)} className={`flex-1 rounded-lg py-1.5 text-[14px] font-medium ${cardTab === x ? "bg-brand-600 text-white" : "text-slate-700"}`}>{t(`${k}.card.tabs.${x}`)}</button>
        ))}
      </div>

      {cardTab === "info" && (
        <div className="mt-3 grid grid-cols-[1fr_1fr] gap-3">
          <dl className="space-y-2 text-[14px]">
            {editing ? (
              <>
                <label className="block">{t(`${k}.card.code`)}<input className={inputCls} value={draft.code} onChange={(e) => upd({ code: e.target.value.toUpperCase() })} /></label>
                <label className="block">{t(`${k}.card.subtitle`)}<input className={inputCls} value={draft.subtitle ?? ""} onChange={(e) => upd({ subtitle: e.target.value || null })} /></label>
                <label className="block">{t(`${k}.card.unit`)}<input className={inputCls} value={draft.unit} onChange={(e) => upd({ unit: e.target.value })} /></label>
                <div className="grid grid-cols-2 gap-2">
                  <label>{t(`${k}.card.prep`)}<input type="number" min={0} className={inputCls} value={draft.prepMinutes ?? ""} onChange={(e) => upd({ prepMinutes: e.target.value ? Number(e.target.value) : null })} /></label>
                  <label>{t(`${k}.card.kcal`)}<input type="number" min={0} className={inputCls} value={draft.calories ?? ""} onChange={(e) => upd({ calories: e.target.value ? Number(e.target.value) : null })} /></label>
                </div>
                <label className="block">{t(`${k}.card.desc`)}<textarea rows={2} className="w-full rounded-xl border border-slate-200 p-2" value={draft.description ?? ""} onChange={(e) => upd({ description: e.target.value || null })} /></label>
              </>
            ) : (
              <>
                <InfoRow Icon={Hash} label={t(`${k}.card.code`)} value={draft.code} />
                <InfoRow Icon={Scale} label={t(`${k}.card.unit`)} value={draft.unit} />
                <InfoRow Icon={Clock} label={t(`${k}.card.prep`)} value={draft.prepMinutes != null ? t(`${k}.card.min`, { n: draft.prepMinutes }) : "—"} />
                <InfoRow Icon={Flame} label={t(`${k}.card.kcal`)} value={draft.calories != null ? t(`${k}.card.kcalV`, { n: draft.calories }) : "—"} />
                <div className="flex gap-2"><FileText className="h-4 w-4 shrink-0" /><div><div>{t(`${k}.card.desc`)}:</div><div className="text-slate-700">{draft.description ?? "—"}</div></div></div>
              </>
            )}
          </dl>
          <RecipeBox draft={draft} products={products} editing={false} onChange={() => undefined} t={t} />
        </div>
      )}
      {cardTab === "recipe" && <div className="mt-3"><RecipeBox draft={draft} products={products} editing refs={refs} onChange={(recipe) => upd({ recipe })} t={t} /></div>}
      {cardTab === "modifiers" && (
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          {refs?.modifiers.map((m) => (
            <label key={m.id} className="flex items-center gap-2 text-[14px]">
              <input type="checkbox" className="h-4.5 w-4.5 accent-brand-600" checked={draft.modifiers.includes(m.id)} onChange={(e) => upd({ modifiers: e.target.checked ? [...draft.modifiers, m.id] : draft.modifiers.filter((x) => x !== m.id) })} />
              {m.name} <span className="text-slate-500">({m.group}{m.price ? `, +${fmtNum(m.price)}` : ""})</span>
            </label>
          ))}
        </div>
      )}
      {cardTab === "branches" && (
        <div className="mt-3 space-y-1.5">
          {dash?.branches.map((b) => (
            <label key={b.id} className="flex items-center gap-2 text-[15px]">
              <input type="checkbox" className="h-4.5 w-4.5 accent-brand-600" checked={draft.branches.includes(b.id)} onChange={(e) => upd({ branches: e.target.checked ? [...draft.branches, b.id] : draft.branches.filter((x) => x !== b.id) })} />
              {b.name} <span className="text-slate-500">({b.city})</span>
            </label>
          ))}
        </div>
      )}

      <div className="mt-3 border-t border-slate-100 pt-3">
        <h3 className="mb-2 text-[16px] font-bold">{t(`${k}.card.extra`)}</h3>
        <div className="grid grid-cols-2 gap-1.5 text-[14px]">
          {(["delivery", "tempDisabled", "dineIn", "seasonal", "mobile", "available"] as const).map((key) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" className="h-4.5 w-4.5 accent-brand-600" checked={draft[key]} onChange={(e) => upd({ [key]: e.target.checked } as Partial<Draft>)} />
              {t(`${k}.card.${key}`)}
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        {draft.id && <button onClick={() => setConfirmDel(true)} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-50 font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-100"><Trash2 className="h-5 w-5" />{t(`${k}.card.delete`)}</button>}
        {draft.id && <GhostButton className="h-11 flex-1" onClick={copyDish}><Copy className="h-5 w-5" />{t(`${k}.card.copy`)}</GhostButton>}
        <PrimaryButton className="flex-1" onClick={saveDish}><Check className="h-5 w-5" />{t(`${k}.card.save`)}</PrimaryButton>
      </div>
    </Card>
  ) : <Card><p className="py-10 text-center text-slate-500">{t(`${k}.card.select`)}</p></Card>;

  const simpleTable = (head: ReactNode[], rows: ReactNode[][], onAdd: () => void, addLabel: string) => (
    <Card>
      <div className="mb-3 flex justify-end"><PrimaryButton onClick={onAdd}><Plus className="h-5 w-5" />{addLabel}</PrimaryButton></div>
      <table className="w-full"><thead className="bg-slate-50"><tr>{head.map((h, i) => <th key={i} className={th}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-slate-100 last:border-0">{r.map((c, j) => <td key={j} className={td}>{c}</td>)}</tr>)}</tbody></table>
    </Card>
  );
  const rowActions = (kind: "categories" | "modifiers" | "combos" | "promos", id: number, v: Record<string, unknown>) => (
    <div className="flex gap-1.5">
      <button onClick={() => setForm({ kind, id, v })} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50" aria-label={t("admin.common.edit")}><Pencil className="h-4 w-4" /></button>
      <button onClick={() => removeItem(kind, id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50" aria-label={t("admin.common.delete")}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
  const dishName = (id: number) => refs?.dishes.find((d) => d.id === id)?.name ?? "—";

  return (
    <>
      <Topbar icon={icon ?? <BookOpen />} title={title ? t(title) : t(`${k}.title`)} subtitle={t(`${k}.subtitle`)} />
      <div className="grid grid-cols-6 gap-3">
        {statCards.map((c) => (
          <div key={c.key} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-[0_2px_14px_rgba(15,40,25,0.06)] ring-1 ring-black/[0.04]">
            <IconTile tone={c.tone} size="lg"><c.Icon className="h-8 w-8" /></IconTile>
            <div className="min-w-0"><div className="truncate text-[13.5px] text-slate-700">{t(`${k}.stats.${c.key}`)}</div>
              <div className="text-[24px] font-bold whitespace-nowrap">{s ? s[c.key as keyof typeof s] : "—"} {t("admin.common.pcs")}{c.key === "active" && s && s.dishes > 0 && <span className="text-[15px] font-normal"> ({Math.round((s.active / s.dishes) * 100)}%)</span>}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 inline-flex flex-wrap gap-1 rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-black/5">
        {TABS.map((x) => <button key={x} onClick={() => setTab(x)} className={`rounded-xl px-5 py-2.5 text-[15.5px] font-medium ${tab === x ? "bg-brand-600 text-white" : "text-slate-800 hover:bg-slate-50"}`}>{t(`${k}.tabs.${x}`)}</button>)}
      </div>

      {tab === "dishes" && (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_540px] items-start gap-4">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative min-w-56 flex-1"><Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" /><input className={`${inputCls} pl-9`} placeholder={t(`${k}.search`)} value={q} onChange={(e) => setQ(e.target.value)} /></label>
              <Select className="w-48" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">{t(`${k}.allCats`)}</option>{data?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              <Select className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>{(["all", "active", "unavailable", "inactive"] as const).map((x) => <option key={x} value={x}>{t(`${k}.status`)}: {t(`${k}.statuses.${x}`)}</option>)}</Select>
              <div className="flex rounded-xl ring-1 ring-slate-200">
                <button onClick={() => setView("grid")} className={`rounded-l-xl p-2 ${view === "grid" ? "bg-brand-600 text-white" : ""}`} aria-label="grid"><LayoutGrid className="h-5 w-5" /></button>
                <button onClick={() => setView("table")} className={`rounded-r-xl p-2 ${view === "table" ? "bg-brand-600 text-white" : ""}`} aria-label="list"><List className="h-5 w-5" /></button>
              </div>
              <PrimaryButton className="h-10" onClick={() => { setDraft(emptyDraft(data?.categories[0]?.id ?? 0, dash?.branches.map((b) => b.id) ?? [])); setEditing(true); setCardTab("info"); }}><Plus className="h-5 w-5" />{t(`${k}.add`)}</PrimaryButton>
            </div>

            {view === "table" ? (
              <table className="mt-3 w-full">
                <thead className="bg-slate-50"><tr>{(["n", "image", "name", "category", "price", "cost", "margin", "status", "actions"] as const).map((c) => <th key={c} className={th}>{t(`${k}.cols.${c}`)}</th>)}</tr></thead>
                <tbody>
                  {shown.map((d, i) => (
                    <tr key={d.id} onClick={() => openDish(d.id)} className={`cursor-pointer border-b border-slate-100 ${draft?.id === d.id ? "bg-brand-500/5" : "hover:bg-slate-50"}`}>
                      <td className={td}>{(page - 1) * limit + i + 1}</td>
                      <td className="px-2 py-1.5"><DishImg src={d.image} /></td>
                      <td className={`${td} leading-tight font-semibold`}>{d.name}{d.subtitle && <div className="font-normal">{d.subtitle}</div>}</td>
                      <td className={td}><CatBadge icon={d.categoryIcon} color={d.categoryColor} name={d.category} /></td>
                      <td className={`${td} whitespace-nowrap`}>{money(d.price)}</td>
                      <td className={`${td} whitespace-nowrap`}>{money(d.cost)}</td>
                      <td className={`${td} font-semibold ${d.margin < 30 ? "text-red-600" : "text-brand-600"}`}>{d.margin}%</td>
                      <td className={td}>{statusPill(d)}</td>
                      <td className={td} onClick={(e) => e.stopPropagation()}>
                        <div className="relative flex gap-1.5">
                          <button onClick={() => showToast(t(`${k}.card.stats`))} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50" aria-label="stats"><BarChart3 className="h-4 w-4" /></button>
                          <button onClick={() => { openDish(d.id).then(() => setEditing(true)); }} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50" aria-label={t("admin.common.edit")}><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => setMenuFor(menuFor === d.id ? null : d.id)} className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-50" aria-label="more"><MoreHorizontal className="h-4 w-4" /></button>
                          {menuFor === d.id && (
                            <div className="absolute top-9 right-0 z-20 w-48 rounded-xl bg-white p-1 shadow-xl ring-1 ring-black/10">
                              <button onClick={() => quickToggle(d)} className="w-full rounded-lg px-3 py-2 text-left text-[14px] hover:bg-slate-50">{d.available ? t(`${k}.unavailable`) : t(`${k}.active`)}</button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {data && !dishes.length && <tr><td colSpan={9} className="py-10 text-center text-slate-500">{t(`${k}.empty`)}</td></tr>}
                </tbody>
              </table>
            ) : (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {shown.map((d) => (
                  <button key={d.id} onClick={() => openDish(d.id)} className={`rounded-xl p-2 text-left ring-1 ${draft?.id === d.id ? "ring-brand-600" : "ring-slate-200 hover:bg-slate-50"}`}>
                    <DishImg src={d.image} className="h-28 w-full" />
                    <div className="mt-1.5 font-semibold">{d.name}</div>
                    <div className="flex items-center justify-between text-[14px]"><span>{money(d.price)}</span>{statusPill(d)}</div>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-3 flex items-center gap-3">
              <span className="text-[15px]">{t(`${k}.total`)}: <b className="text-[18px]">{dishes.length} {t("admin.common.pcs")}</b></span>
              <Select className="ml-auto w-32" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{[10, 20, 50].map((n) => <option key={n} value={n}>{t("admin.logsPage.perPage", { n })}</option>)}</Select>
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg p-1.5 ring-1 ring-slate-200 disabled:opacity-40" aria-label="prev"><ChevronLeft className="h-5 w-5" /></button>
              {Array.from({ length: pages }, (_, i) => i + 1).slice(0, 6).map((n) => <button key={n} onClick={() => setPage(n)} className={`h-8 min-w-8 rounded-lg ring-1 ring-slate-200 ${n === page ? "bg-brand-600 text-white" : ""}`}>{n}</button>)}
              <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg p-1.5 ring-1 ring-slate-200 disabled:opacity-40" aria-label="next"><ChevronRight className="h-5 w-5" /></button>
            </div>
          </Card>
          {dishCard}
        </div>
      )}

      <div className="mt-4">
        {tab === "categories" && data && simpleTable(
          ["#", t(`${k}.cat.name`), t(`${k}.cat.dishes`), t(`${k}.cat.sort`), t(`${k}.cols.status`), ""],
          data.categories.map((c: Category, i) => [i + 1, <CatBadge key="b" icon={c.icon} color={c.color} name={c.name} />, c.dishes, c.sort, c.isActive ? <Pill key="p" tone="green">{t(`${k}.active`)}</Pill> : <Pill key="p" tone="slate">{t(`${k}.inactive`)}</Pill>,
            rowActions("categories", c.id, { name: c.name, icon: c.icon, color: c.color, sort: c.sort, isActive: c.isActive })]),
          () => setForm({ kind: "categories", id: null, v: { name: "", icon: "utensils", color: "orange", sort: (data.categories.length + 1), isActive: true } }), t(`${k}.cat.add`))}

        {tab === "recipes" && data && (
          <Card>
            <table className="w-full"><thead className="bg-slate-50"><tr><th className={th}>{t(`${k}.rec.dish`)}</th><th className={th}>{t(`${k}.rec.price`)}</th><th className={th}>{t(`${k}.rec.cost`)}</th><th className={th}>{t(`${k}.rec.margin`)}</th><th className={th} /></tr></thead>
              <tbody>{data.dishes.map((d) => (
                <tr key={d.id} className="border-b border-slate-100"><td className={`${td} font-medium`}>{d.name}</td><td className={td}>{money(d.price)}</td><td className={td}>{money(d.cost)}</td><td className={`${td} font-semibold ${d.margin < 30 ? "text-red-600" : "text-brand-600"}`}>{d.margin}%</td>
                  <td className={td}><GhostButton onClick={() => { setTab("dishes"); openDish(d.id).then(() => setCardTab("recipe")); }}><ChefHat className="h-4 w-4" />{t(`${k}.rec.edit`)}</GhostButton></td></tr>
              ))}</tbody></table>
          </Card>
        )}

        {tab === "combos" && refs && simpleTable(
          [t(`${k}.combo.name`), t(`${k}.combo.items`), t(`${k}.combo.price`), t(`${k}.combo.sum`), t(`${k}.combo.save`), ""],
          refs.combos.map((c) => {
            const sum = c.items.reduce((a, it) => a + it.qty * (refs.dishes.find((d) => d.id === it.dishId)?.price ?? 0), 0);
            return [<b key="n">{c.name}</b>, c.items.map((it) => `${dishName(it.dishId)} × ${it.qty}`).join(", "), money(c.price), money(sum), <span key="s" className="font-semibold text-brand-600">{money(Math.max(0, sum - c.price))}</span>, rowActions("combos", c.id, { name: c.name, price: c.price, items: c.items, isActive: c.isActive })];
          }),
          () => setForm({ kind: "combos", id: null, v: { name: "", price: 0, items: [{ dishId: refs.dishes[0]?.id, qty: 1 }], isActive: true } }), t(`${k}.combo.add`))}

        {tab === "promos" && refs && simpleTable(
          [t(`${k}.promo.title`), t(`${k}.promo.discount`), t(`${k}.promo.category`), t(`${k}.promo.period`), t(`${k}.cols.status`), ""],
          refs.promos.map((p) => [<b key="n">{p.title}</b>, `${p.discount}%`, data?.categories.find((c) => c.id === p.categoryId)?.name ?? t(`${k}.promo.all`), `${p.starts} — ${p.ends}`,
            !p.isActive ? <Pill key="s" tone="slate">{t(`${k}.inactive`)}</Pill> : p.ends < today ? <Pill key="s" tone="slate">{t(`${k}.promo.ended`)}</Pill> : p.starts > today ? <Pill key="s" tone="blue">{t(`${k}.promo.planned`)}</Pill> : <Pill key="s" tone="green" dot>{t(`${k}.promo.now`)}</Pill>,
            rowActions("promos", p.id, { title: p.title, discount: p.discount, categoryId: p.categoryId, starts: p.starts, ends: p.ends, isActive: p.isActive })]),
          () => setForm({ kind: "promos", id: null, v: { title: "", discount: 10, categoryId: null, starts: today, ends: today, isActive: true } }), t(`${k}.promo.add`))}

        {tab === "modifiers" && refs && simpleTable(
          [t(`${k}.mod.name`), t(`${k}.mod.group`), t(`${k}.mod.price`), t(`${k}.cols.status`), ""],
          refs.modifiers.map((m) => [<b key="n">{m.name}</b>, m.group, m.price ? `+${money(m.price)}` : "—", m.isActive ? <Pill key="s" tone="green">{t(`${k}.active`)}</Pill> : <Pill key="s" tone="slate">{t(`${k}.inactive`)}</Pill>, rowActions("modifiers", m.id, { name: m.name, group: m.group, price: m.price, isActive: m.isActive })]),
          () => setForm({ kind: "modifiers", id: null, v: { name: "", group: "", price: 0, isActive: true } }), t(`${k}.mod.add`))}

        {tab === "preview" && data && (
          <Card>
            <p className="mb-3 text-[14px] text-slate-600">{t(`${k}.preview.note`)}</p>
            {data.categories.filter((c) => c.isActive).map((c) => {
              const list = data.dishes.filter((d) => d.categoryId === c.id && d.isActive && d.available && !d.tempDisabled);
              if (!list.length) return null;
              return (
                <div key={c.id} className="mb-5">
                  <h3 className="mb-2"><CatBadge icon={c.icon} color={c.color} name={c.name} /></h3>
                  <div className="grid grid-cols-5 gap-3">
                    {list.map((d) => (
                      <div key={d.id} className="overflow-hidden rounded-xl ring-1 ring-slate-200">
                        <DishImg src={d.image} className="h-28 w-full !rounded-none" />
                        <div className="p-2"><div className="font-semibold">{d.name}</div><div className="text-[13px] text-slate-600">{d.subtitle}</div><div className="mt-1 font-bold text-brand-700">{money(d.price)}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </div>

      {confirmDel && draft && (
        <Modal title={t(`${k}.card.delete`)} onClose={() => setConfirmDel(false)} width="max-w-md">
          <p>{t(`${k}.card.deleteConfirm`, { name: draft.name })}</p>
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setConfirmDel(false)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button><button onClick={deleteDish} className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white">{t("admin.common.delete")}</button></div>
        </Modal>
      )}
      {form && (
        <Modal title={form.id ? t("admin.common.edit") : t(`${k}.${form.kind === "categories" ? "cat" : form.kind === "combos" ? "combo" : form.kind === "promos" ? "promo" : "mod"}.add`)} onClose={() => setForm(null)}>
          <FormFields form={form} setForm={setForm} categories={data?.categories ?? []} dishes={refs?.dishes ?? []} />
          <div className="mt-5 flex justify-end gap-2"><button onClick={() => setForm(null)} className="rounded-xl border border-slate-200 px-4 py-2">{t("admin.common.cancel")}</button><PrimaryButton onClick={saveForm}>{t("admin.common.save")}</PrimaryButton></div>
        </Modal>
      )}
    </>
  );
}

function InfoRow({ Icon, label, value }: { Icon: typeof Hash; label: string; value: ReactNode }) {
  return <div className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0" /><span className="flex-1">{label}:</span><span className="font-medium">{value}</span></div>;
}

function RecipeBox({ draft, products, editing, refs, onChange, t }: {
  draft: Draft; products: Map<number, { id: number; name: string; unit: string; cost: number }>; editing: boolean; refs?: CatalogRefs | null;
  onChange: (r: { productId: number; qty: number }[]) => void; t: TFunction;
}) {
  const k = "admin.catalogPage.card";
  const free = refs?.products.filter((p) => !draft.recipe.some((r) => r.productId === p.id)) ?? [];
  return (
    <div className="rounded-xl bg-brand-500/5 p-2.5 ring-1 ring-brand-500/10">
      <h4 className="mb-1.5 font-bold">{t(`${k}.recipeTitle`)}</h4>
      {!draft.recipe.length && <p className="text-[13px] text-slate-500">{t(`${k}.noRecipe`)}</p>}
      <ul className="space-y-1 text-[14px]">
        {draft.recipe.map((r) => {
          const p = products.get(r.productId);
          return (
            <li key={r.productId} className="flex items-center gap-2">
              <span className="flex-1">{p?.name}</span>
              {editing ? (
                <>
                  <input type="number" min={0.001} step={0.001} className="h-8 w-24 rounded-lg border border-slate-200 px-2 text-right" value={r.qty}
                    onChange={(e) => onChange(draft.recipe.map((x) => (x.productId === r.productId ? { ...x, qty: Math.max(0.001, Number(e.target.value)) } : x)))} />
                  <span className="w-8">{p?.unit}</span>
                  <span className="w-24 text-right text-slate-600">{fmtNum(r.qty * (p?.cost ?? 0))}</span>
                  <button onClick={() => onChange(draft.recipe.filter((x) => x.productId !== r.productId))} className="text-red-600" aria-label="remove"><X className="h-4 w-4" /></button>
                </>
              ) : <span className="font-medium">{qtyFmt(r.qty)} {p?.unit}</span>}
            </li>
          );
        })}
      </ul>
      {editing && free.length > 0 && (
        <select className="mt-2 h-9 w-full rounded-lg border border-dashed border-brand-600 bg-white px-2 text-[14px] text-brand-700" value=""
          onChange={(e) => e.target.value && onChange([...draft.recipe, { productId: Number(e.target.value), qty: 0.1 }])}>
          <option value="">+ {t(`${k}.addProduct`)}</option>
          {free.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit}, {fmtNum(p.cost)})</option>)}
        </select>
      )}
    </div>
  );
}

function FormFields({ form, setForm, categories, dishes }: {
  form: { kind: "categories" | "modifiers" | "combos" | "promos"; id: number | null; v: Record<string, unknown> };
  setForm: (f: typeof form | null) => void; categories: Category[]; dishes: { id: number; name: string }[];
}) {
  const { t } = useTranslation();
  const k = "admin.catalogPage";
  const v = form.v;
  const set = (patch: Record<string, unknown>) => setForm({ ...form, v: { ...v, ...patch } });
  const L = ({ label, children }: { label: string; children: ReactNode }) => <label className="block text-[14px]">{label}<div className="mt-1">{children}</div></label>;
  const active = <label className="flex items-center gap-2"><Switch on={!!v.isActive} onChange={(x) => set({ isActive: x })} label={t(`${k}.isActive`)} />{t(`${k}.isActive`)}</label>;
  if (form.kind === "categories") return (
    <div className="space-y-3">
      <L label={t(`${k}.cat.name`)}><input className={inputCls} value={String(v.name)} onChange={(e) => set({ name: e.target.value })} /></L>
      <div className="grid grid-cols-3 gap-2">
        <L label="Icon"><Select className="w-full" value={String(v.icon)} onChange={(e) => set({ icon: e.target.value })}>{Object.keys(CAT_ICONS).map((x) => <option key={x}>{x}</option>)}</Select></L>
        <L label={t(`${k}.cat.color`)}><Select className="w-full" value={String(v.color)} onChange={(e) => set({ color: e.target.value })}>{Object.keys(CAT_COLORS).map((x) => <option key={x}>{x}</option>)}</Select></L>
        <L label={t(`${k}.cat.sort`)}><input type="number" className={inputCls} value={Number(v.sort)} onChange={(e) => set({ sort: Number(e.target.value) })} /></L>
      </div>
      {active}
    </div>
  );
  if (form.kind === "modifiers") return (
    <div className="space-y-3">
      <L label={t(`${k}.mod.name`)}><input className={inputCls} value={String(v.name)} onChange={(e) => set({ name: e.target.value })} /></L>
      <L label={t(`${k}.mod.group`)}><input className={inputCls} value={String(v.group)} onChange={(e) => set({ group: e.target.value })} /></L>
      <L label={t(`${k}.mod.price`)}><input type="number" min={0} className={inputCls} value={Number(v.price)} onChange={(e) => set({ price: Number(e.target.value) })} /></L>
      {active}
    </div>
  );
  if (form.kind === "promos") return (
    <div className="space-y-3">
      <L label={t(`${k}.promo.title`)}><input className={inputCls} value={String(v.title)} onChange={(e) => set({ title: e.target.value })} /></L>
      <div className="grid grid-cols-2 gap-2">
        <L label={t(`${k}.promo.discount`)}><input type="number" min={1} max={90} className={inputCls} value={Number(v.discount)} onChange={(e) => set({ discount: Number(e.target.value) })} /></L>
        <L label={t(`${k}.promo.category`)}><Select className="w-full" value={v.categoryId == null ? "" : String(v.categoryId)} onChange={(e) => set({ categoryId: e.target.value ? Number(e.target.value) : null })}><option value="">{t(`${k}.promo.all`)}</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></L>
        <L label={t(`${k}.promo.starts`)}><input type="date" className={inputCls} value={String(v.starts)} onChange={(e) => set({ starts: e.target.value })} /></L>
        <L label={t(`${k}.promo.ends`)}><input type="date" className={inputCls} value={String(v.ends)} min={String(v.starts)} onChange={(e) => set({ ends: e.target.value })} /></L>
      </div>
      {active}
    </div>
  );
  const items = v.items as { dishId: number; qty: number }[];
  return (
    <div className="space-y-3">
      <L label={t(`${k}.combo.name`)}><input className={inputCls} value={String(v.name)} onChange={(e) => set({ name: e.target.value })} /></L>
      <L label={t(`${k}.combo.price`)}><input type="number" min={0} className={inputCls} value={Number(v.price)} onChange={(e) => set({ price: Number(e.target.value) })} /></L>
      <div className="text-[14px]">{t(`${k}.combo.items`)}</div>
      {items.map((it, i) => (
        <div key={i} className="flex gap-2">
          <Select className="flex-1" value={it.dishId} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, dishId: Number(e.target.value) } : x)) })}>{dishes.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>
          <input type="number" min={1} className={`${inputCls} w-20`} value={it.qty} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)) })} />
          <button onClick={() => items.length > 1 && set({ items: items.filter((_, j) => j !== i) })} className="text-red-600" aria-label="remove"><X className="h-5 w-5" /></button>
        </div>
      ))}
      <GhostButton onClick={() => set({ items: [...items, { dishId: dishes[0]?.id, qty: 1 }] })}><Plus className="h-4 w-4" />{t(`${k}.combo.dish`)}</GhostButton>
      {active}
    </div>
  );
}
