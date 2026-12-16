import { useTranslation } from "react-i18next";
import { LogOut } from "lucide-react";
import { useAuth } from "../lib/auth";

/** Vaqtinchalik sahifa: kirish ishlaganini ko'rsatadi. Rol panellari keyingi bosqichlarda. */
export default function HomePage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex min-h-[var(--vh)] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg ring-1 ring-black/5">
        <p className="text-slate-500">{t("home.welcome")},</p>
        <h1 className="mt-1 text-3xl font-bold">{user.fullName}</h1>
        <p className="mt-3">
          {t("home.role")}: <b className="text-brand-700">{t(`roles.${user.role}`)}</b>
        </p>
        <p className="mt-4 text-sm text-slate-500">{t("home.next")}</p>
        <button
          onClick={logout}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-700 px-6 py-3 font-semibold text-white hover:bg-brand-600"
        >
          <LogOut className="h-5 w-5" /> {t("home.logout")}
        </button>
      </div>
    </div>
  );
}
