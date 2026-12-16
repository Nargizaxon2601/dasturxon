import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BarChart3, Bell, BookOpen, Boxes, CalendarClock, ClipboardList, FileBarChart, Headphones, ListChecks,
  ReceiptText, Tag, UserRound, Users, Wallet, Armchair,
} from "lucide-react";
import { Ctx as AdminCtx, type AdminState } from "../admin/AdminContext";
import { LogoMark, Wordmark } from "../components/Logo";
import { managerApi, type ManagerDashboard } from "../lib/managerApi";
import type { Dashboard } from "../lib/api";
import { dayStr } from "./ui";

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

interface ManagerState { day: string; setDay: (d: string) => void; dash: ManagerDashboard | null; reload: () => Promise<void>; showToast: (m: string) => void }
const MCtx = createContext<ManagerState | null>(null);
export function useManager() {
  const c = useContext(MCtx);
  if (!c) throw new Error("useManager must be used inside ManagerLayout");
  return c;
}

function Sidebar({ dash }: { dash: ManagerDashboard | null }) {
  const { t } = useTranslation();
  return (
    <aside className="sticky top-0 flex h-[var(--vh)] w-[260px] shrink-0 flex-col bg-[linear-gradient(180deg,#0a4a2a_0%,#063d22_100%)] text-white">
      <div className="flex flex-col items-center px-4 pt-3 pb-3">
        <LogoMark className="h-14 w-16" />
        <Wordmark className="text-[26px] leading-none" />
        <p className="mt-1 text-[13px] text-white/90">{t("brand.tagline")}</p>
      </div>
      <nav className="mt-1 flex-1 space-y-0.5 overflow-y-auto px-3">
        {MANAGER_MENU.map(({ key, path, Icon }) => (
          <NavLink key={key} to={path} end={path === "/manager"}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-[6px] text-[15.5px] leading-tight transition ${isActive ? "bg-brand-500 font-semibold shadow-md" : "text-white/95 hover:bg-white/10"}`}>
            <Icon className="h-[21px] w-[21px] shrink-0" strokeWidth={1.8} />
            <span className="flex-1">{t(`manager.menu.${key}`)}</span>
            {key === "orders" && !!dash?.badges.orders && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">{dash.badges.orders}</span>}
            {key === "notifications" && !!dash?.badges.notifications && <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold">{dash.badges.notifications}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mx-3 mt-2 mb-3 flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
        <Headphones className="h-8 w-8 shrink-0" strokeWidth={1.6} />
        <div className="text-[15px] leading-tight">
          <div>{t("admin.support")}</div>
          <a href="tel:+998712000000" className="font-medium">+998 71 200 00 00</a>
        </div>
      </div>
      <p className="pb-4 text-center text-[13px] text-white/80">DASTURXON v1.0.0</p>
    </aside>
  );
}

/** Menejer paneli: admin komponentlaridan foydalanadi, lekin faqat o'z filiali bilan ishlaydi */
export default function ManagerLayout() {
  const [day, setDay] = useState(() => dayStr(new Date()));
  const [dash, setDash] = useState<ManagerDashboard | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const reload = useCallback(async () => { setDash(await managerApi.dashboard(day)); }, [day]);
  useEffect(() => { reload().catch(() => setDash(null)); }, [reload]);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((x) => (x === msg ? null : x)), 3000);
  }, []);

  // Admin komponentlari (Topbar, CatalogPage) uchun mos kontekst
  const adminValue = useMemo<AdminState>(() => ({
    branch: String(dash?.branch.id ?? ""), setBranch: () => {}, locked: true, reload, toast, showToast,
    data: dash ? ({ branches: [{ id: dash.branch.id, name: dash.branch.name, city: "" }], unreadNotifications: dash.badges.notifications, support: { phone: "+998 71 200 00 00" }, version: "1.0.0" } as unknown as Dashboard) : null,
  }), [dash, reload, toast, showToast]);

  return (
    <MCtx.Provider value={{ day, setDay, dash, reload, showToast }}>
      <AdminCtx.Provider value={adminValue}>
        <div className="flex min-h-[var(--vh)] bg-[#f3f6f4]">
          <Sidebar dash={dash} />
          <main className="min-w-0 flex-1 px-5 pt-3 pb-4"><Outlet /></main>
        </div>
        {toast && <div role="status" className="fixed right-6 bottom-6 z-[100] rounded-xl bg-slate-900 px-5 py-3 text-white shadow-xl">{toast}</div>}
      </AdminCtx.Provider>
    </MCtx.Provider>
  );
}

