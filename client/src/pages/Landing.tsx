import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight, ArrowRight, Bike, Box, Calculator, ChefHat, CircleCheck, ConciergeBell, Crown, Database, Globe, Lock, ShieldCheck, ShoppingCart, BarChart3, Users, UtensilsCrossed, Check } from "lucide-react";
import { LogoMark, Wordmark } from "../components/Logo";
import { useAuth } from "../lib/auth";

const BASE = import.meta.env.BASE_URL;
const L = (f: string) => `${BASE}landing/${f}`;

/** Saytning kirish sahifasi: mijozlar (parolsiz) va xodimlar (login/parol) uchun */
export default function Landing() {
  const { t, i18n } = useTranslation();
  const nav = useNavigate();
  const { user, guest } = useAuth();
  const [busy, setBusy] = useState(false);
  const toMenu = async () => {
    if (user?.role === "customer") return nav("/client");
    setBusy(true);
    try { await guest(); nav("/client"); } finally { setBusy(false); }
  };
  const staff = [
    [Crown, "admin", "text-amber-500"], [BarChart3, "manager", "text-brand-600"], [Calculator, "cashier", "text-brand-700"], [ConciergeBell, "waiter", "text-amber-500"],
    [ChefHat, "kitchen", "text-red-500"], [Box, "storekeeper", "text-amber-600"], [Bike, "courier", "text-brand-600"],
  ] as const;
  return (
    <div className="relative min-h-[var(--vh)] overflow-hidden bg-[#f3f6f4]">
      <div className="absolute inset-x-0 top-0 h-[36%] bg-[linear-gradient(180deg,#0d5530,#126b3b)]" />
      <div className="absolute inset-x-0 top-[36%] bottom-0 bg-[linear-gradient(180deg,#e9f2ec,#f6f8f6)]" />
      <img src={L("left.jpg")} alt="" className="absolute top-0 left-0 h-full w-[15%] object-cover [mask-image:linear-gradient(90deg,#000_55%,transparent)]" />
      <img src={L("right.jpg")} alt="" className="absolute top-0 right-0 h-full w-[12%] object-cover object-bottom [mask-image:linear-gradient(270deg,#000_55%,transparent)]" />

      <label className="absolute top-5 right-8 z-20 flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-[15px] font-medium shadow">
        <Globe className="h-5 w-5 text-brand-700" />
        <select value={i18n.resolvedLanguage} onChange={(e) => i18n.changeLanguage(e.target.value)} className="bg-transparent outline-none"><option value="uz">O‘zbekcha</option><option value="ru">Русский</option><option value="en">English</option></select>
      </label>

      <div className="relative z-10 mx-auto flex max-w-[1180px] flex-col items-center px-6 pt-4 pb-6">
        <LogoMark className="h-16 w-20" />
        <Wordmark className="text-[42px] leading-none text-white" />
        <p className="mt-1 text-[18px] text-white">{t("land.tagline")}</p>
        <h1 className="text-[32px] font-extrabold text-white">{t("land.welcome")}</h1>
        <p className="text-[19px] text-white/90">{t("land.pick")}</p>

        <div className="mt-4 grid w-full max-w-[1060px] grid-cols-2 gap-5">
          <div className="flex h-[250px] overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-black/5">
            <img src={L("food.jpg")} alt="" className="h-full w-[40%] object-cover" />
            <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white"><UtensilsCrossed className="h-7 w-7" /></span>
              <h2 className="mt-2 text-[28px] font-extrabold">{t("land.customers")}</h2>
              <p className="text-[16px] leading-snug text-slate-700">{t("land.customersText")}</p>
              <span className="mt-2 flex items-center gap-1.5 rounded-full bg-brand-500/12 px-4 py-1 text-[15px] font-semibold text-brand-800"><Check className="h-4 w-4" />{t("land.noPassword")}</span>
              <button disabled={busy} onClick={toMenu} className="mt-3 flex h-11 w-[250px] items-center justify-center gap-2 rounded-xl bg-brand-700 text-[17px] font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{t("land.toMenu")}<ArrowRight className="h-5 w-5" /></button>
            </div>
          </div>
          <div className="flex h-[250px] overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-black/5">
            <div className="flex flex-1 flex-col items-center justify-center px-4 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white"><ShieldCheck className="h-7 w-7" /></span>
              <h2 className="mt-2 text-[28px] font-extrabold">{t("land.staff")}</h2>
              <p className="text-[16px] leading-snug text-slate-700">{t("land.staffText")}</p>
              <span className="mt-2 flex items-center gap-1.5 rounded-full bg-slate-100 px-4 py-1 text-[15px] font-semibold"><Lock className="h-4 w-4" />{t("land.loginPass")}</span>
              <button onClick={() => nav("/login")} className="mt-3 flex h-11 w-[250px] items-center justify-center gap-2 rounded-xl text-[17px] font-semibold text-brand-800 ring-2 ring-brand-700 hover:bg-brand-50">{t("land.signIn")}<ArrowRight className="h-5 w-5" /></button>
            </div>
            <img src={L("laptop.jpg")} alt="" className="h-full w-[42%] object-cover" />
          </div>
        </div>

        <div className="mt-4 grid w-full max-w-[1140px] grid-cols-[0.8fr_1.2fr] gap-5">
          <div className="rounded-2xl bg-white/90 px-6 py-4 shadow ring-1 ring-black/5">
            <h3 className="mb-2 flex items-center gap-2 text-[19px] font-bold"><Users className="h-6 w-6 text-brand-700" />{t("land.features")}</h3>
            <ul className="space-y-1.5 text-[15px]">{(t("land.featureList", { returnObjects: true }) as string[]).map((f) => <li key={f} className="flex items-center gap-2"><CircleCheck className="h-5 w-5 shrink-0 fill-brand-600 text-white" />{f}</li>)}</ul>
          </div>
          <div className="rounded-2xl bg-white/90 px-6 py-4 shadow ring-1 ring-black/5">
            <h3 className="mb-2 flex items-center gap-2 text-[19px] font-bold"><Users className="h-6 w-6 text-brand-700" />{t("land.staffList")}</h3>
            <div className="grid grid-cols-4 gap-2">{staff.map(([I, r, c]) => (
              <div key={r} className="flex items-center gap-2 rounded-xl bg-white px-2 py-1.5 shadow-sm ring-1 ring-black/5"><I className={`h-7 w-7 shrink-0 ${c}`} /><div className="min-w-0 leading-tight"><b className="block truncate text-[13.5px]">{t(`land.roles.${r}.n`)}</b><span className="text-[11.5px] text-slate-600">{t(`land.roles.${r}.d`)}</span></div></div>
            ))}</div>
          </div>
        </div>

        <div className="mt-4 w-full max-w-[1060px] rounded-2xl bg-white/90 px-6 py-3 text-center shadow ring-1 ring-brand-500/30">
          <h3 className="flex items-center justify-center gap-2 text-[20px] font-bold"><Database className="h-6 w-6 text-brand-700" />{t("land.platform")}</h3>
          <p className="text-[14.5px] text-slate-700">{t("land.platformText")}</p>
          <div className="mt-2 flex items-center justify-center gap-4">
            {[[ShoppingCart, "flow1"], [Database, "flow2"], [Users, "flow3"]].map(([I, key], n) => { const Ic = I as typeof Users; return (
              <div key={key as string} className="flex items-center gap-4">{n > 0 && <ArrowLeftRight className="h-6 w-6 text-brand-700" />}<div className="flex w-[230px] items-center gap-3 rounded-xl bg-brand-500/8 px-4 py-2 ring-1 ring-brand-500/20"><Ic className="h-8 w-8 text-brand-700" /><span className="text-left text-[14.5px] leading-tight font-semibold whitespace-pre-line">{t(`land.${key as string}`)}</span></div></div>
            ); })}
          </div>
        </div>
      </div>
    </div>
  );
}
