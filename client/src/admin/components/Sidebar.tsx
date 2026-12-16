import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Building2, Crown, DatabaseBackup, FileText, Headphones, Home, Lock, Plug, Settings,
  ShieldCheck, BookOpen, Users, BadgeCheck,
} from "lucide-react";
import { LogoMark, Wordmark } from "../../components/Logo";
import { useAdmin } from "../AdminContext";

export const ADMIN_MENU = [
  { key: "dashboard", path: "/admin", Icon: Home },
  { key: "branches", path: "/admin/branches", Icon: Building2 },
  { key: "users", path: "/admin/users", Icon: Users },
  { key: "roles", path: "/admin/roles", Icon: ShieldCheck },
  { key: "settings", path: "/admin/settings", Icon: Settings },
  { key: "catalog", path: "/admin/catalog", Icon: BookOpen },
  { key: "integrations", path: "/admin/integrations", Icon: Plug },
  { key: "security", path: "/admin/security", Icon: Lock },
  { key: "backup", path: "/admin/backup", Icon: DatabaseBackup },
  { key: "log", path: "/admin/log", Icon: FileText },
  { key: "license", path: "/admin/license", Icon: BadgeCheck },
] as const;

export function Sidebar() {
  const { t } = useTranslation();
  const { data } = useAdmin();

  return (
    <aside className="sticky top-0 flex h-[var(--vh)] w-[260px] shrink-0 flex-col bg-[linear-gradient(180deg,#0a4a2a_0%,#063d22_100%)] text-white">
      <div className="flex flex-col items-center px-4 pt-3 pb-3">
        <LogoMark className="h-14 w-16" />
        <Wordmark className="text-[26px] leading-none" />
        <p className="mt-1 text-[13px] text-white/90">{t("brand.tagline")}</p>
      </div>
      <div className="mx-4 border-y border-white/15 py-3 text-center text-[17px] font-semibold">
        <Crown className="mr-1.5 inline h-5 w-5 -translate-y-0.5 fill-accent-500 text-accent-500" />
        <span className="text-accent-500">{t("roles.admin")}</span> {t("admin.panelOf")}
      </div>

      <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto px-3">
        {ADMIN_MENU.map(({ key, path, Icon }) => (
          <NavLink
            key={key}
            to={path}
            end={path === "/admin"}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[16px] transition ${
                isActive ? "bg-brand-500 font-semibold shadow-md" : "text-white/95 hover:bg-white/10"
              }`
            }
          >
            <Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={1.8} />
            <span className="flex-1">{t(`admin.menu.${key}`)}</span>
            {key === "branches" && data && (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-500 px-1.5 text-xs font-bold">
                {data.stats.branches}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mx-3 mb-3 flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 px-4 py-3">
        <Headphones className="h-8 w-8 shrink-0" strokeWidth={1.6} />
        <div className="text-[15px] leading-tight">
          <div>{t("admin.support")}</div>
          <a href={`tel:${data?.support.phone.replace(/\s/g, "") ?? ""}`} className="font-medium">
            {data?.support.phone}
          </a>
        </div>
      </div>
      <p className="pb-4 text-center text-[13px] text-white/80">DASTURXON v{data?.version ?? "1.0.0"}</p>
    </aside>
  );
}

export { Crown };
