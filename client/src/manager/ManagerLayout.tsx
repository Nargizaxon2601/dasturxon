import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BarChart3, Bell, BookOpen, Boxes, CalendarClock, ClipboardList, FileBarChart, Headphones, ListChecks,
  ReceiptText, Tag, UserRound, Users, Wallet, Armchair, ShoppingCart, History, CreditCard, Receipt, Undo2, Percent, Calculator, Timer, Settings, ChevronDown, ChefHat, CookingPot, CheckCircle2, UtensilsCrossed, NotebookText, Clock3, PackageSearch, FileBarChart2, MessageSquare, Warehouse, PlusCircle, MinusCircle, ClipboardCheck, Truck, ArrowDownUp, Utensils, ReceiptText as Rt, BellRing, Bike, PlusCircle as PlusC, Star, Wallet as WalletI, CircleUser, Home, Percent as PercentI, Heart, MapPin, CreditCard as CardI, Gift, MessageSquareText, CircleHelp,
} from "lucide-react";
import { Ctx as AdminCtx, type AdminState } from "../admin/AdminContext";
import { LogoMark, Wordmark } from "../components/Logo";
import { managerApi, type ManagerDashboard } from "../lib/managerApi";
import type { Dashboard } from "../lib/api";
import { dayStr } from "./ui";
import { request } from "../lib/api";

export const MANAGER_MENU = [
  { key: "dashboard", path: "/manager", Icon: BarChart3 },
  { key: "summary", path: "/manager/summary", Icon: FileBarChart },
  { key: "orders", path: "/manager/orders", Icon: ClipboardList },
  { key: "tables", path: "/manager/tables", Icon: Armchair },
  { key: "menu", path: "/manager/menu", Icon: BookOpen },
  { key: "stock", path: "/manager/stock", Icon: Boxes },
  { key: "staff", path: "/manager/staff", Icon: Users },
  { key: "crm", path: "/manager/crm", Icon: UserRound },
  { key: "promos", path: "/manager/promos", Icon: Tag },
  { key: "finance", path: "/manager/finance", Icon: Wallet },
  { key: "reports", path: "/manager/reports", Icon: ReceiptText },
  { key: "schedule", path: "/manager/schedule", Icon: CalendarClock },
  { key: "tasks", path: "/manager/tasks", Icon: ListChecks },
  { key: "notifications", path: "/manager/notifications", Icon: Bell },
] as const;

export const CASHIER_MENU = [
  { key: "pos", path: "/cashier", Icon: ShoppingCart },
  { key: "history", path: "/cashier/history", Icon: History },
  { key: "tables", path: "/cashier/tables", Icon: Armchair },
  { key: "payments", path: "/cashier/payments", Icon: CreditCard },
  { key: "receipts", path: "/cashier/receipts", Icon: Receipt },
  { key: "refund", path: "/cashier/refund", Icon: Undo2 },
  { key: "promos", path: "/cashier/promos", Icon: Percent },
  { key: "customers", path: "/cashier/customers", Icon: Users },
  { key: "report", path: "/cashier/report", Icon: Calculator },
  { key: "shift", path: "/cashier/shift", Icon: Timer },
  { key: "settings", path: "/cashier/settings", Icon: Settings },
] as const;

export const KITCHEN_MENU = [
  { key: "dashboard", path: "/kitchen", Icon: ChefHat },
  { key: "orders", path: "/kitchen/orders", Icon: ClipboardList },
  { key: "preparing", path: "/kitchen/preparing", Icon: CookingPot },
  { key: "ready", path: "/kitchen/ready", Icon: CheckCircle2 },
  { key: "dishes", path: "/kitchen/dishes", Icon: UtensilsCrossed },
  { key: "recipes", path: "/kitchen/recipes", Icon: NotebookText },
  { key: "times", path: "/kitchen/times", Icon: Clock3 },
  { key: "supply", path: "/kitchen/supply", Icon: PackageSearch },
  { key: "report", path: "/kitchen/report", Icon: FileBarChart2 },
  { key: "messages", path: "/kitchen/messages", Icon: MessageSquare },
  { key: "settings", path: "/kitchen/settings", Icon: Settings },
] as const;

export const STORE_MENU = [
  { key: "dashboard", path: "/store", Icon: Warehouse },
  { key: "stock", path: "/store/stock", Icon: Boxes },
  { key: "in", path: "/store/in", Icon: PlusCircle },
  { key: "out", path: "/store/out", Icon: MinusCircle },
  { key: "inventory", path: "/store/inventory", Icon: ClipboardCheck },
  { key: "suppliers", path: "/store/suppliers", Icon: Truck },
  { key: "orders", path: "/store/orders", Icon: ShoppingCart },
  { key: "history", path: "/store/history", Icon: ArrowDownUp },
  { key: "report", path: "/store/report", Icon: FileBarChart2 },
  { key: "alerts", path: "/store/alerts", Icon: Bell },
  { key: "settings", path: "/store/settings", Icon: Settings },
] as const;

export const WAITER_MENU = [
  { key: "dashboard", path: "/waiter", Icon: Users },
  { key: "tables", path: "/waiter/tables", Icon: Armchair },
  { key: "orders", path: "/waiter/orders", Icon: ClipboardList },
  { key: "mytable", path: "/waiter/mytable", Icon: Utensils },
  { key: "menu", path: "/waiter/menu", Icon: BookOpen },
  { key: "history", path: "/waiter/history", Icon: History },
  { key: "bill", path: "/waiter/bill", Icon: Rt },
  { key: "calls", path: "/waiter/calls", Icon: BellRing },
  { key: "messages", path: "/waiter/messages", Icon: MessageSquare },
  { key: "settings", path: "/waiter/settings", Icon: Settings },
] as const;

export const COURIER_MENU = [
  { key: "dashboard", path: "/courier", Icon: Bike },
  { key: "mine", path: "/courier/mine", Icon: ClipboardList },
  { key: "fresh", path: "/courier/fresh", Icon: PlusC },
  { key: "history", path: "/courier/history", Icon: History },
  { key: "earnings", path: "/courier/earnings", Icon: WalletI },
  { key: "reviews", path: "/courier/reviews", Icon: Star },
  { key: "messages", path: "/courier/messages", Icon: MessageSquare },
  { key: "settings", path: "/courier/settings", Icon: CircleUser },
] as const;

export const CUSTOMER_MENU = [
  { key: "dashboard", path: "/client", Icon: Users },
  { key: "home", path: "/client/home", Icon: Home },
  { key: "menu", path: "/client/menu", Icon: UtensilsCrossed },
  { key: "promos", path: "/client/promos", Icon: PercentI },
  { key: "orders", path: "/client/orders", Icon: ClipboardList },
  { key: "favorites", path: "/client/favorites", Icon: Heart },
  { key: "addresses", path: "/client/addresses", Icon: MapPin },
  { key: "payments", path: "/client/payments", Icon: CardI },
  { key: "bonus", path: "/client/bonus", Icon: Gift },
  { key: "feedback", path: "/client/feedback", Icon: MessageSquareText },
  { key: "faq", path: "/client/faq", Icon: CircleHelp },
] as const;

interface ManagerState { day: string; setDay: (d: string) => void; dash: ManagerDashboard | null; reload: () => Promise<void>; showToast: (m: string) => void }
const MCtx = createContext<ManagerState | null>(null);
export function useManager() {
  const c = useContext(MCtx);
  if (!c) throw new Error("useManager must be used inside ManagerLayout");
  return c;
}

function Sidebar({ dash, cashier, kitchen, store, waiter, courier, customer, badge, badge2 }: { dash: ManagerDashboard | null; cashier?: boolean; kitchen?: boolean; store?: boolean; waiter?: boolean; courier?: boolean; customer?: boolean; badge?: number; badge2?: number }) {
  const { t } = useTranslation();
  const menu: readonly { key: string; path: string; Icon: typeof ChefHat }[] = customer ? CUSTOMER_MENU : courier ? COURIER_MENU : waiter ? WAITER_MENU : store ? STORE_MENU : kitchen ? KITCHEN_MENU : cashier ? CASHIER_MENU : MANAGER_MENU;
  const ns = customer ? "customer" : courier ? "courier" : waiter ? "waiter" : store ? "store" : kitchen ? "kitchen" : cashier ? "cashier" : "manager";
  return (
    <aside className="sticky top-0 flex h-[var(--vh)] w-[260px] shrink-0 flex-col bg-[linear-gradient(180deg,#0a4a2a_0%,#063d22_100%)] text-white">
      <div className="flex flex-col items-center px-4 pt-3 pb-3">
        <LogoMark className="h-14 w-16" />
        <Wordmark className="text-[26px] leading-none" />
        <p className="mt-1 text-[13px] text-white/90">{t("brand.tagline")}</p>
      </div>
      {cashier && <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-[16px] font-semibold"><Calculator className="h-5 w-5" /><span className="flex-1">{t("cashier.panel")}</span><ChevronDown className="h-4 w-4" /></div>}
      <nav className="mt-1 flex-1 space-y-0.5 overflow-y-auto px-3">
        {menu.map(({ key, path, Icon }) => (
          <NavLink key={key} to={path} end={path === "/manager" || path === "/cashier" || path === "/kitchen" || path === "/store" || path === "/waiter" || path === "/courier" || path === "/client"}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-[6px] text-[15.5px] leading-tight transition ${isActive ? "bg-brand-500 font-semibold shadow-md" : "text-white/95 hover:bg-white/10"}`}>
            <Icon className="h-[21px] w-[21px] shrink-0" strokeWidth={1.8} />
            <span className="flex-1">{t(`${ns}.menu.${key}`)}</span>
            {store && key === "alerts" && !!badge && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{badge}</span>}
            {customer && key === "promos" && <span className="flex h-6 min-w-7 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold">%</span>}
            {customer && key === "bonus" && !!badge && <span className="flex h-6 items-center justify-center rounded-full bg-accent-500 px-2 text-xs font-bold">{badge.toLocaleString("ru-RU")}</span>}
            {courier && key === "mine" && !!badge && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{badge}</span>}
            {courier && key === "fresh" && !!badge2 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{badge2}</span>}
            {waiter && key === "calls" && !!badge2 && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{badge2}</span>}
            {(kitchen || waiter) && key === "orders" && !!badge && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{badge}</span>}
            {!kitchen && !store && !waiter && key === "orders" && !!dash?.badges.orders && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{dash.badges.orders}</span>}
            {!kitchen && !store && !waiter && key === "notifications" && !!dash?.badges.notifications && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold">{dash.badges.notifications}</span>}
          </NavLink>
        ))}
      </nav>
      {customer ? (
        <button onClick={() => { void navigator.clipboard?.writeText(`${location.origin}${import.meta.env.BASE_URL}?ref=dasturxon`); }} className="mx-3 mt-2 mb-3 flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-3 py-3 text-left">
          <Gift className="h-9 w-9 shrink-0 text-accent-500" strokeWidth={1.6} />
          <span className="flex-1 text-[14px] leading-snug [&_b]:text-accent-500" dangerouslySetInnerHTML={{ __html: t("customer.invite") }} />
          <ChevronDown className="h-5 w-5 -rotate-90" />
        </button>
      ) : (
      <div className="mx-3 mt-2 mb-3 flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
        <Headphones className="h-8 w-8 shrink-0" strokeWidth={1.6} />
        <div className="text-[15px] leading-tight">
          <div>{t("admin.support")}</div>
          <a href="tel:+998712000000" className="font-medium">+998 71 200 00 00</a>
        </div>
      </div>
      )}
      <p className="pb-4 text-center text-[13px] text-white/80">DASTURXON v1.0.0</p>
    </aside>
  );
}

/** Menejer paneli: admin komponentlaridan foydalanadi, lekin faqat o'z filiali bilan ishlaydi */
export default function ManagerLayout({ cashier, kitchen, store, waiter, courier, customer }: { cashier?: boolean; kitchen?: boolean; store?: boolean; waiter?: boolean; courier?: boolean; customer?: boolean } = {}) {
  const [cb, setCb] = useState<{ id: number; name: string } | null>(null);
  const [badge, setBadge] = useState(0);
  const [badge2, setBadge2] = useState(0);
  useEffect(() => {
    if (cashier) request<{ branch: { id: number; name: string } }>("/cashier/dashboard").then((r) => setCb(r.branch)).catch(() => {});
    if (kitchen) request<{ branch: { id: number; name: string }; cards: { total: number; ready: number } }>("/kitchen/dashboard").then((r) => { setCb(r.branch); setBadge(r.cards.total - r.cards.ready); }).catch(() => {});
    if (store) request<{ branch: { id: number; name: string }; alerts: unknown[] }>("/store/dashboard").then((r) => { setCb(r.branch); setBadge(r.alerts.length); }).catch(() => {});
    if (waiter) request<{ branch: { id: number; name: string }; cards: { active: number; calls: number } }>("/waiter/dashboard").then((r) => { setCb(r.branch); setBadge(r.cards.active); setBadge2(r.cards.calls); }).catch(() => {});
    if (courier) request<{ branch: { id: number; name: string }; mine: unknown[]; fresh: unknown[] }>("/courier/dashboard").then((r) => { setCb(r.branch); setBadge(r.mine.length); setBadge2(r.fresh.length); }).catch(() => {});
    if (customer) request<{ bonus: number }>("/customer/home").then((r) => { setCb({ id: 0, name: "" }); setBadge(r.bonus); }).catch(() => {});
  }, [cashier, kitchen, store, waiter, courier, customer]);
  const [day, setDay] = useState(() => dayStr(new Date()));
  const [dash, setDash] = useState<ManagerDashboard | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const reload = useCallback(async () => { if (!cashier && !kitchen && !store && !waiter && !courier && !customer) setDash(await managerApi.dashboard(day)); }, [day, cashier, kitchen, store, waiter, courier, customer]);
  useEffect(() => { reload().catch(() => setDash(null)); }, [reload]);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((x) => (x === msg ? null : x)), 3000);
  }, []);

  // Admin komponentlari (Topbar, CatalogPage) uchun mos kontekst
  const adminValue = useMemo<AdminState>(() => ({
    branch: String(dash?.branch.id ?? cb?.id ?? ""), setBranch: () => {}, locked: true, reload, toast, showToast,
    data: (cashier || kitchen || store || waiter || courier || customer) && cb ? ({ branches: [{ id: cb.id, name: cb.name, city: "" }], unreadNotifications: 1, support: { phone: "+998 71 200 00 00" }, version: "1.0.0" } as unknown as Dashboard) : dash ? ({ branches: [{ id: dash.branch.id, name: dash.branch.name, city: "" }], unreadNotifications: dash.badges.notifications, support: { phone: "+998 71 200 00 00" }, version: "1.0.0" } as unknown as Dashboard) : null,
  }), [dash, reload, toast, showToast, cashier, cb]);

  return (
    <MCtx.Provider value={{ day, setDay, dash, reload, showToast }}>
      <AdminCtx.Provider value={adminValue}>
        <div className="flex min-h-[var(--vh)] bg-[#f3f6f4]">
          <Sidebar dash={dash} cashier={cashier} kitchen={kitchen} store={store} waiter={waiter} courier={courier} customer={customer} badge={badge} badge2={badge2} />
          <main className="min-w-0 flex-1 px-5 pt-3 pb-4"><Outlet /></main>
        </div>
        {toast && <div role="status" className="fixed right-6 bottom-6 z-[100] rounded-xl bg-slate-900 px-5 py-3 text-white shadow-xl">{toast}</div>}
      </AdminCtx.Provider>
    </MCtx.Provider>
  );
}

