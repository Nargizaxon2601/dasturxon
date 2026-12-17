import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  BarChart3, Bike, Box, Calculator, ChefHat, ConciergeBell, Eye, EyeOff, LogIn,
  Lock, Package, QrCode, ShieldCheck, Truck, User as UserIcon, Users, UsersRound,
  Utensils, Check,
} from "lucide-react";
import { LanguageSwitcher } from "../components/LanguageSwitcher";
import { LogoMark, Wordmark } from "../components/Logo";
import { useAuth } from "../lib/auth";
import { ApiError, type Role } from "../lib/api";
import food from "../assets/food.jpg";

const features = [
  { key: "orders", Icon: Utensils },
  { key: "stock", Icon: Box },
  { key: "stats", Icon: BarChart3 },
  { key: "staff", Icon: Users },
  { key: "delivery", Icon: Truck },
  { key: "crm", Icon: UsersRound },
] as const;

/** Rol kartochkalari: bosilganda shu rolning demo logini formaga yoziladi. */
const roles: { role: Role; login: string; Icon: typeof ShieldCheck; color: string }[] = [
  { role: "admin", login: "admin", Icon: ShieldCheck, color: "text-brand-600" },
  { role: "manager", login: "menejer", Icon: BarChart3, color: "text-brand-600" },
  { role: "cashier", login: "kassir", Icon: Calculator, color: "text-brand-600" },
  { role: "waiter", login: "ofitsiant", Icon: ConciergeBell, color: "text-brand-600" },
  { role: "kitchen", login: "oshxona", Icon: ChefHat, color: "text-accent-500" },
  { role: "storekeeper", login: "omborchi", Icon: Package, color: "text-brand-600" },
  { role: "courier", login: "kuryer", Icon: Bike, color: "text-accent-500" },
  { role: "customer", login: "mijoz", Icon: Users, color: "text-accent-500" },
];

export default function LoginPage() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ login: "", password: "", remember: true });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(() => (new URLSearchParams(location.search).has("expired") ? "expired" : null));
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setInfo(null);
    if (!form.login.trim() || !form.password) {
      setError("required");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await login(form.login.trim(), form.password, form.remember);
      navigate("/", { replace: true });
    } catch (err) {
      const map: Record<string, string> = { INVALID_CREDENTIALS: "invalid", ACCOUNT_BLOCKED: "blocked", ACCOUNT_INACTIVE: "inactive", IP_NOT_ALLOWED: "ip" };
      setError(err instanceof ApiError ? map[err.code] ?? (err.status === 401 ? "invalid" : "network") : "network");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative min-h-[var(--vh)] overflow-hidden bg-[#f4f6f5]">
      {/* ===== Chap panel: brend va imkoniyatlar ===== */}
      <aside className="absolute inset-y-0 left-0 hidden w-[58%] overflow-hidden bg-brand-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,#0f5c32_0%,#063d22_55%,#032a17_100%)]" />
        <img
          src={food}
          alt=""
          className="absolute bottom-0 left-0 h-[40%] w-[92%] object-cover object-[center_60%] [mask-image:linear-gradient(to_bottom,transparent,black_30%)]"
        />
        <div className="relative z-10 flex w-[76%] flex-col px-[5%] pt-[5vh]">
          <div className="flex flex-col items-center self-center pr-[12%] text-center">
            <LogoMark className="h-24 w-28 xl:h-28 xl:w-32" />
            <Wordmark className="mt-1 text-4xl xl:text-5xl" />
            <p className="mt-2 text-lg font-medium text-white/95 xl:text-xl">{t("brand.tagline")}</p>
          </div>

          <h1 className="mt-[6vh] text-4xl leading-[1.15] font-extrabold text-white xl:text-[2.9rem]">
            {t("hero.line1")}
            <br />
            {t("hero.line2")}
            <br />
            <span className="text-accent-500">{t("hero.line3")}</span>
          </h1>

          <ul className="mt-7 grid max-w-[640px] grid-cols-6 gap-3">
            {features.map(({ key, Icon }) => (
              <li key={key} className="flex flex-col items-center text-center">
                <span className="flex h-14 w-16 items-center justify-center rounded-xl border border-white/30 bg-white/5 backdrop-blur-sm">
                  <Icon className="h-7 w-7 text-white" strokeWidth={2} />
                </span>
                <span className="mt-1.5 max-w-[92px] text-[13px] leading-tight font-medium text-white">
                  {t(`features.${key}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ===== O'ng panel: kirish formasi ===== */}
      <main className="relative ml-auto flex min-h-[var(--vh)] w-full flex-col lg:w-[56%]">
        {/* egri chiziqli ajratgich */}
        <svg
          className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
          viewBox="0 0 1000 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M150,0 H250 C150,300 120,650 40,1000 H0 C70,650 90,300 150,0Z" fill="#1f8a4c" />
          <path d="M215,0 H1000 V1000 H25 C100,650 130,300 215,0Z" fill="#f4f6f5" />
        </svg>

        <div className="relative z-10 flex justify-end p-6 lg:p-10">
          <LanguageSwitcher />
        </div>

        <div className="relative z-10 flex flex-1 flex-col items-center px-6 lg:pl-[24%] lg:pr-[8%]">
          {/* kichik ekranlar uchun logotip */}
          <div className="mb-6 flex flex-col items-center rounded-2xl bg-brand-800 px-8 py-5 lg:hidden">
            <LogoMark className="h-16 w-20" />
            <Wordmark className="text-3xl" />
          </div>

          <form onSubmit={onSubmit} className="w-full max-w-[610px]" noValidate>
            <button type="button" onClick={() => navigate("/")} className="mb-3 text-[15px] font-medium text-brand-700 hover:underline">← Bosh sahifa</button>
            <h2 className="text-center text-4xl font-extrabold tracking-tight xl:text-[2.75rem]">
              {t("login.title")}
            </h2>
            <p className="mt-3 text-center text-lg text-slate-700 xl:text-xl">{t("login.subtitle")}</p>

            <label className="mt-10 flex items-center gap-4 rounded-xl border border-slate-300 bg-white px-6 py-4 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
              <UserIcon className="h-6 w-6 shrink-0 text-slate-800" />
              <input
                type="text"
                autoComplete="username"
                value={form.login}
                onChange={(e) => setForm({ ...form, login: e.target.value })}
                placeholder={t("login.loginPlaceholder")}
                className="w-full bg-transparent text-lg outline-none placeholder:text-slate-500"
              />
            </label>

            <label className="mt-5 flex items-center gap-4 rounded-xl border border-slate-300 bg-white px-6 py-4 focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/15">
              <Lock className="h-6 w-6 shrink-0 text-slate-800" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={t("login.passwordPlaceholder")}
                className="w-full bg-transparent text-lg outline-none placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                className="text-slate-600 hover:text-slate-900"
              >
                {showPassword ? <Eye className="h-6 w-6" /> : <EyeOff className="h-6 w-6" />}
              </button>
            </label>

            <div className="mt-5 flex items-center justify-between">
              <label className="flex cursor-pointer items-center gap-3 text-lg select-none">
                <input
                  type="checkbox"
                  checked={form.remember}
                  onChange={(e) => setForm({ ...form, remember: e.target.checked })}
                  className="peer sr-only"
                />
                <span className="flex h-7 w-7 items-center justify-center rounded-md border-2 border-brand-600 bg-white peer-checked:bg-brand-600 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-500/30">
                  {form.remember && <Check className="h-5 w-5 text-white" strokeWidth={3} />}
                </span>
                {t("login.remember")}
              </label>
              <button
                type="button"
                onClick={() => { setError(null); setInfo(t("login.forgotInfo")); }}
                className="text-lg font-medium text-brand-700 hover:underline"
              >
                {t("login.forgot")}
              </button>
            </div>

            {(error || info) && (
              <p
                role="alert"
                className={`mt-4 rounded-lg px-4 py-2.5 text-[15px] ${
                  error ? "bg-red-50 text-red-700 ring-1 ring-red-200" : "bg-brand-500/10 text-brand-800 ring-1 ring-brand-500/20"
                }`}
              >
                {error ? t(`login.errors.${error}`) : info}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-xl bg-brand-700 py-4 text-xl font-semibold text-white shadow-lg shadow-brand-900/20 transition hover:bg-brand-600 disabled:opacity-70"
            >
              <LogIn className="h-7 w-7" />
              {submitting ? t("login.submitting") : t("login.submit")}
            </button>

            <div className="my-5 flex items-center gap-5 text-lg text-slate-600">
              <span className="h-px flex-1 bg-slate-300" />
              {t("login.or")}
              <span className="h-px flex-1 bg-slate-300" />
            </div>

            <button
              type="button"
              onClick={() => { setError(null); setInfo(t("login.qrInfo")); }}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-slate-200/80 py-4 text-xl font-medium text-slate-900 transition hover:bg-slate-300/70"
            >
              <QrCode className="h-7 w-7" />
              {t("login.qr")}
            </button>
          </form>

          <section className="mt-auto w-full pt-10 pb-8 lg:-ml-[25%] lg:w-[127%]">
            <h3 className="text-center text-xl font-semibold">{t("login.rolesTitle")}</h3>
            <ul className="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-8">
              {roles.map(({ role, login: demo, Icon, color }) => (
                <li key={role}>
                  <button
                    type="button"
                    title={t("login.roleHint")}
                    onClick={() => { setForm({ ...form, login: demo, password: "demo123" }); setError(null); setInfo(null); }}
                    className={`flex w-full flex-col items-center gap-2 rounded-xl bg-white px-1 py-4 shadow-[0_4px_16px_rgba(0,0,0,0.06)] ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-md ${
                      form.login === demo ? "ring-2 ring-brand-500" : ""
                    }`}
                  >
                    <Icon className={`h-9 w-9 ${color}`} strokeWidth={1.8} />
                    <span className="w-full px-0.5 text-[13.5px] font-medium tracking-tight">{t(`roles.${role}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
