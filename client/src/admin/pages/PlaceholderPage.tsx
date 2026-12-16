import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Topbar } from "../components/Topbar";
import { ADMIN_MENU } from "../components/Sidebar";
import { Card } from "../components/Card";

/** Rasmi hali kelmagan bo'limlar uchun vaqtinchalik sahifa */
export default function PlaceholderPage() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const item = ADMIN_MENU.find((m) => m.path === pathname);
  const title = item ? t(`admin.menu.${item.key}`) : "";
  return (
    <>
      <Topbar back title={title} subtitle={t("admin.soon")} />
      <Card className="flex h-64 items-center justify-center text-slate-500">{t("admin.soon")}</Card>
    </>
  );
}
